"""
Nghe Ke — Turing SM 7.5 Safe LoRA Trainer for VieNeu-TTS v3 Turbo (48 kHz Podcast Storytelling).

Improves on upstream `finetune/train_lora.py` for RTX 2080 Super Max-Q 8 GB VRAM:
  1. Automatic precision detection: uses `fp16` + `torch.amp.GradScaler` on SM < 8.0 (Turing) and `bf16` on SM >= 8.0.
  2. Saves the BEST checkpoint strictly by lowest held-out `eval_loss` (zero overfitting on storytelling cadence!).
  3. Automatically merges the BEST checkpoint (not the possibly overfit final step) and enrolls the narrator
     speaker embedding into `voices_v3_turbo.json` so the merged folder is immediately ready for `Vieneu(mode="v3turbo")`.
"""
from __future__ import annotations

import argparse
import json
import math
import shutil
import sys
import time
from pathlib import Path

import numpy as np
import soundfile as sf
import torch
from torch.utils.data import DataLoader
from transformers import get_scheduler

VIENEU_ROOT = Path("/mnt/d/nghe-ke-ml/tools/VieNeu-TTS")
sys.path.insert(0, str(VIENEU_ROOT / "src"))
sys.path.insert(0, str(VIENEU_ROOT / "finetune"))

from vieneu_lora import V3TurboLoraDataset, attach_lora, compute_loss, load_rows, save_adapter
from vieneu_lora.lora import export_merged, merge_lora_into, trainable_parameters

def resolve_path(p) -> Path:
    return Path(p).expanduser().resolve()


def parse_args():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--data", required=True, help="Curated train.parquet from harvest_and_curate.py")
    ap.add_argument("--ref-audio", required=True, help="Clean 5-8s reference WAV of the same narrator for voice enrollment")
    ap.add_argument("--voice-name", required=True, help="Voice display name in voices_v3_turbo.json")
    ap.add_argument("--voice-desc", required=True, help="Voice description (e.g. 'Nam · Podcast kể chuyện trầm ấm')")
    ap.add_argument("--gender", default="male", choices=["male", "female"])
    ap.add_argument("--run", required=True, help="Run name")
    ap.add_argument("--output-dir", default="/mnt/d/nghe-ke-ml/runs/tts")
    ap.add_argument("--base", default="pnnbao-ump/VieNeu-TTS-v3-Turbo")
    ap.add_argument("--subfolder", default="update")
    ap.add_argument("--r", type=int, default=16)
    ap.add_argument("--alpha", type=int, default=32)
    ap.add_argument("--dropout", type=float, default=0.05)
    ap.add_argument("--target", default="backbone", help="'backbone' or 'all' (backbone + acoustic decoder)")
    ap.add_argument("--unfreeze", default="", help="comma-separated sub-modules to unfreeze, e.g. xvec_proj")
    ap.add_argument("--max-length", type=int, default=1024)
    ap.add_argument("--eval-ratio", type=float, default=0.08)
    ap.add_argument("--batch-size", type=int, default=2)
    ap.add_argument("--grad-accum", type=int, default=8)
    ap.add_argument("--lr", type=float, default=2e-4)
    ap.add_argument("--weight-decay", type=float, default=0.01)
    ap.add_argument("--epochs", type=float, default=5.0)
    ap.add_argument("--max-steps", type=int, default=0)
    ap.add_argument("--warmup-ratio", type=float, default=0.06)
    ap.add_argument("--max-grad-norm", type=float, default=1.0)
    ap.add_argument("--text-loss-weight", type=float, default=1.0)
    ap.add_argument("--audio-loss-weight", type=float, default=8.0)
    ap.add_argument("--grad-checkpoint", action="store_true")
    ap.add_argument("--eval-every", type=int, default=25)
    ap.add_argument("--patience", type=int, default=4, help="Early stop after N evals without improvement")
    ap.add_argument("--seed", type=int, default=42)
    return ap.parse_args()


@torch.no_grad()
def evaluate(model, loader, device, amp_dtype, use_amp: bool, args):
    model.eval()
    tot, n, acc, text_tot, audio_tot = 0.0, 0, 0.0, 0.0, 0.0
    for batch in loader:
        batch = {k: v.to(device) for k, v in batch.items()}
        with torch.autocast("cuda", dtype=amp_dtype, enabled=use_amp):
            loss, m = compute_loss(model, batch, args.text_loss_weight, args.audio_loss_weight)
        tot += loss.item()
        text_tot += m["text_loss"]
        audio_tot += m["audio_loss"]
        acc += m["acc_cb0"]
        n += 1
    model.train()
    d = max(n, 1)
    return tot / d, acc / d, text_tot / d, audio_tot / d


def enroll_voice_in_merged(merged_dir: Path, ref_audio: Path, name: str, description: str, gender: str, base_repo: str):
    """Writes voices_v3_turbo.json matching official make_voice.py schema (`speaker_emb` + `codes: null`)."""
    from vieneu import Vieneu

    tts = Vieneu(mode="v3turbo", backend="onnx", precision="fp32", backbone_repo=base_repo)
    spk, _ = tts.encode_reference(str(ref_audio), denoise=False)
    spk = np.asarray(spk).reshape(-1)

    voices_path = merged_dir / "voices_v3_turbo.json"
    data = json.loads(voices_path.read_text(encoding="utf-8")) if voices_path.is_file() else {"presets": {}}
    data["default_voice"] = name
    data.setdefault("presets", {})[name] = {
        "description": description,
        "gender": gender,
        "speaker_emb": [round(float(x), 6) for x in spk],
        "codes": None,
    }
    voices_path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[tts-train] Enrolled voice '{name}' in {voices_path}", flush=True)


def main() -> None:
    args = parse_args()
    rng = np.random.default_rng(args.seed)
    torch.manual_seed(args.seed)
    if not torch.cuda.is_available():
        raise SystemExit("CUDA GPU is required for VieNeu-TTS LoRA training.")

    device = torch.device("cuda")
    major, minor = torch.cuda.get_device_capability(0)
    use_bf16 = major >= 8
    amp_dtype = torch.bfloat16 if use_bf16 else torch.float16
    use_scaler = not use_bf16
    print(f"[tts-train] GPU={torch.cuda.get_device_name(0)} SM {major}.{minor} -> amp_dtype={amp_dtype}, GradScaler={use_scaler}")

    out_dir = resolve_path(Path(args.output_dir) / args.run)
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "train_args.json").write_text(json.dumps(vars(args), indent=2), encoding="utf-8")

    # Load base VieNeu-TTS v3 Turbo model via official hub_load_v3_turbo
    from transformers import AutoTokenizer
    from vieneu._v3_turbo_engine.hub_load_v3_turbo import load_v3_turbo_checkpoint

    print(f"[tts-train] Loading {args.base}/{args.subfolder} ...", flush=True)
    tokenizer = AutoTokenizer.from_pretrained(args.base, subfolder=args.subfolder or "", trust_remote_code=True)
    base_model = load_v3_turbo_checkpoint(args.base, subfolder=args.subfolder or None, device=device, dtype=torch.float32)
    base_model.config.use_cache = False
    for p in base_model.parameters():
        p.requires_grad_(False)
    if args.grad_checkpoint:
        base_model.semantic_backbone.gradient_checkpointing_enable()

    unfreeze = [u.strip() for u in args.unfreeze.split(",") if u.strip()]
    peft_model = attach_lora(
        base_model,
        r=args.r,
        alpha=args.alpha,
        dropout=args.dropout,
        target=args.target,
        unfreeze=unfreeze,
    )
    model = base_model
    n_train = sum(p.numel() for p in trainable_parameters(model))
    n_all = sum(p.numel() for p in model.parameters())
    print(f"[tts-train] trainable params: {n_train/1e6:.2f}M / {n_all/1e6:.1f}M ({100*n_train/n_all:.2f}%) target={args.target} unfreeze={unfreeze}", flush=True)

    rows = load_rows(resolve_path(args.data))
    rng.shuffle(rows)
    n_eval = max(8, int(len(rows) * args.eval_ratio)) if len(rows) >= 40 else max(1, len(rows) // 10)
    eval_rows, train_rows = rows[:n_eval], rows[n_eval:]

    train_ds = V3TurboLoraDataset(train_rows, tokenizer, model.config, max_length=args.max_length)
    eval_ds = V3TurboLoraDataset(eval_rows, tokenizer, model.config, max_length=args.max_length)
    train_loader = DataLoader(
        train_ds,
        batch_size=args.batch_size,
        shuffle=True,
        drop_last=False,
        num_workers=2,
        collate_fn=train_ds.collate,
        pin_memory=True,
    )
    eval_loader = DataLoader(
        eval_ds,
        batch_size=args.batch_size,
        shuffle=False,
        collate_fn=eval_ds.collate,
    )
    steps_per_epoch = max(1, math.ceil(len(train_loader) / args.grad_accum))
    total_steps = args.max_steps or math.ceil(args.epochs * steps_per_epoch)
    print(
        f"[tts-train] train={len(train_ds)} clips | eval={len(eval_ds)} clips | "
        f"{steps_per_epoch} steps/epoch | {total_steps} total steps | eff_batch={args.batch_size * args.grad_accum}"
    )

    optim = torch.optim.AdamW(
        list(trainable_parameters(model)),
        lr=args.lr,
        weight_decay=args.weight_decay,
        betas=(0.9, 0.95),
    )
    sched = get_scheduler(
        "cosine",
        optim,
        num_warmup_steps=max(2, math.ceil(total_steps * args.warmup_ratio)),
        num_training_steps=total_steps,
    )
    scaler = torch.amp.GradScaler("cuda", enabled=use_scaler)

    l0, a0, t0_loss, au0_loss = evaluate(model, eval_loader, device, amp_dtype, True, args)
    print(f"[eval] step 0  loss={l0:.4f}  text={t0_loss:.3f}  audio={au0_loss:.3f}  acc_cb0={a0:.3f}")

    best_eval_loss = l0
    best_eval_acc = a0
    best_step = 0
    bad_evals = 0
    best_adapter_dir = out_dir / "best-adapter"
    save_adapter(peft_model, best_adapter_dir, tokenizer)

    model.train()
    step, micro, t_start, done = 0, 0, time.perf_counter(), False
    run_loss, run_m = 0.0, {"text_loss": 0.0, "audio_loss": 0.0, "acc_cb0": 0.0}
    log_path = out_dir / "train_log.jsonl"
    log_fp = log_path.open("a", encoding="utf-8")
    log_fp.write(json.dumps({"step": 0, "eval_loss": round(l0, 4), "eval_acc_cb0": round(a0, 4)}) + "\n")
    log_fp.flush()

    while not done:
        for batch in train_loader:
            batch = {k: v.to(device, non_blocking=True) for k, v in batch.items()}
            with torch.autocast("cuda", dtype=amp_dtype, enabled=True):
                loss, m = compute_loss(model, batch, args.text_loss_weight, args.audio_loss_weight)
            scaled = loss / args.grad_accum
            scaler.scale(scaled).backward()
            run_loss += loss.item() / args.grad_accum
            for k in run_m:
                run_m[k] += m[k] / args.grad_accum
            micro += 1
            if micro % args.grad_accum != 0:
                continue

            scaler.unscale_(optim)
            if args.max_grad_norm > 0:
                torch.nn.utils.clip_grad_norm_(list(trainable_parameters(model)), args.max_grad_norm)
            scaler.step(optim)
            scaler.update()
            sched.step()
            optim.zero_grad(set_to_none=True)
            step += 1

            if step % 10 == 0 or step == 1:
                denom = 1 if step == 1 else 10
                rec = {
                    "step": step,
                    "loss": round(run_loss / denom, 4),
                    "text_loss": round(run_m["text_loss"] / denom, 4),
                    "audio_loss": round(run_m["audio_loss"] / denom, 4),
                    "acc_cb0": round(run_m["acc_cb0"] / denom, 4),
                    "lr": sched.get_last_lr()[0],
                    "elapsed_s": round(time.perf_counter() - t_start),
                }
                print(
                    f"step {step}/{total_steps}  loss={rec['loss']:.4f}  text={rec['text_loss']:.3f}  "
                    f"audio={rec['audio_loss']:.3f}  acc_cb0={rec['acc_cb0']:.3f}  lr={rec['lr']:.2e}  {rec['elapsed_s']}s"
                )
                log_fp.write(json.dumps(rec) + "\n")
                log_fp.flush()
                run_loss, run_m = 0.0, {k: 0.0 for k in run_m}

            if step % args.eval_every == 0 or step == total_steps:
                le, ae, te, aue = evaluate(model, eval_loader, device, amp_dtype, True, args)
                improved = le < best_eval_loss - 1e-4
                tag = "NEW BEST!" if improved else f"no-improve ({bad_evals+1}/{args.patience})"
                print(f"[eval] step {step}  loss={le:.4f}  text={te:.3f}  audio={aue:.3f}  acc_cb0={ae:.3f}  [{tag}]")
                log_fp.write(json.dumps({"step": step, "eval_loss": round(le, 4), "eval_acc_cb0": round(ae, 4)}) + "\n")
                log_fp.flush()
                if improved:
                    best_eval_loss = le
                    best_eval_acc = ae
                    best_step = step
                    bad_evals = 0
                    if best_adapter_dir.exists():
                        shutil.rmtree(best_adapter_dir)
                    save_adapter(peft_model, best_adapter_dir, tokenizer)
                else:
                    bad_evals += 1
                    if bad_evals >= args.patience:
                        print(f"[tts-train] Early stopping at step {step} (best step={best_step}, eval_loss={best_eval_loss:.4f})")
                        done = True
                        break

            if step >= total_steps:
                done = True
                break

    log_fp.close()
    save_adapter(peft_model, out_dir / "last-adapter", tokenizer)

    # Reload BEST adapter cleanly and export merged model + enrolled voice!
    print(f"[tts-train] Merging BEST adapter (step {best_step}, eval_loss={best_eval_loss:.4f}, acc_cb0={best_eval_acc:.3f})...")
    del peft_model, base_model, optim
    torch.cuda.empty_cache()

    from vieneu_lora.lora import load_adapter

    fresh_base = load_v3_turbo_checkpoint(args.base, subfolder=args.subfolder or None, device=device, dtype=torch.float32)
    best_peft = load_adapter(fresh_base, best_adapter_dir)
    merged = merge_lora_into(best_peft)
    merged_dir = out_dir / "merged"
    if merged_dir.exists():
        shutil.rmtree(merged_dir)
    export_merged(merged, tokenizer, args.base, merged_dir, subfolder=args.subfolder)
    enroll_voice_in_merged(merged_dir, Path(args.ref_audio), args.voice_name, args.voice_desc, args.gender, args.base)

    summary = {
        "run": args.run,
        "voice_name": args.voice_name,
        "train_clips": len(train_ds),
        "eval_clips": len(eval_ds),
        "init_eval_loss": round(l0, 4),
        "init_eval_acc_cb0": round(a0, 4),
        "best_step": best_step,
        "best_eval_loss": round(best_eval_loss, 4),
        "best_eval_acc_cb0": round(best_eval_acc, 4),
        "loss_delta": round(l0 - best_eval_loss, 4),
        "elapsed_sec": round(time.perf_counter() - t_start, 1),
        "merged_dir": str(merged_dir),
    }
    (out_dir / "run_summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print("[tts-train] DONE:", json.dumps(summary, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
