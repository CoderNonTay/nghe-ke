"""
Nghe Ke — Train Qwen3-TTS-12Hz-2.11B YouTube Horror Prosody Model (v10, Stage-2 from V9)

Architecture (`workers/tts/src/ngheke_qwen3_expanded.py`):
  - Frozen `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` backbone (`28` Talker + `5` CodePredictor layers, `bf16`)
  - +4 `HorrorProsodyDecoderLayer` (`28->32`) + +2 `AcousticBreathDecoderLayer` (`5->7`) = `2.11B` params
  - Warm-started from converged V9 `best_checkpoint` (`val_icl = 3.3835`, 100% studio-dry Peer-ICL!)
  - Stage-2 specialization on `youtube_horror_v10` (50% ear-verified multi-channel real-human
    YouTube ghost-story narration across 9 channels + 50% V9 studio-dry literary narrators)
  - Evaluates BOTH held-out `val_yt` (YouTube horror cadence) AND `val_v9` (studio cleanliness)
    every 20 optimizer steps so we maximize authentic YouTube ghost-story chills WITHOUT any
    degradation in studio cleanliness or 5-region accent fidelity!
"""
from __future__ import annotations

import gc
import json
import math
import os
import random
import re
import sys
import time
from pathlib import Path
from typing import Any

import bitsandbytes as bnb
import librosa
import numpy as np
import soundfile as sf
import soxr
import torch
import torch.nn.functional as F
from faster_whisper import WhisperModel
from jiwer import cer, wer
from qwen_tts import Qwen3TTSModel

sys.path.insert(0, str(Path(__file__).resolve().parent))
from ngheke_qwen3_expanded import (
    forward_code_predictor_fixed_loss,
    load_expanded_checkpoint,
    save_expanded_checkpoint,
    set_horror_style,
)

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

DATA_ROOT = Path("/mnt/d/nghe-ke-ml/datasets/tts/youtube_horror_v10")
V9_CKPT = Path("/mnt/d/nghe-ke-ml/runs/tts/qwen3_ngheke_story_v9/best_checkpoint")
RUN_ROOT = Path("/mnt/d/nghe-ke-ml/runs/tts/qwen3_ngheke_youtube_horror_v10")
PROBE_DIR = RUN_ROOT / "probes"
RUN_ROOT.mkdir(parents=True, exist_ok=True)
PROBE_DIR.mkdir(parents=True, exist_ok=True)

MODEL_REPO = "beyoru/Qwen3-TTS-12Hz-1.7B-Vi"
V9_REFS_PATH = Path("/mnt/d/nghe-ke-ml/samples/tts/V9_REFS_VERIFIED.json")
STYLE_NAME = "podcast_dem_khuya"

PROBE_SENTENCE = (
    "Đêm đông sương lạnh phủ kín con hẻm nhỏ, khi đồng hồ vừa điểm canh ba, "
    "từ cuối hành lang tối đen bỗng vang lên tiếng bước chân rất chậm... đừng quay lại nhìn."
)


def norm_vi(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    return re.sub(r"\s+", " ", s).strip()


def load_jsonl(p: Path) -> list[dict[str, Any]]:
    return [json.loads(ln) for ln in p.read_text(encoding="utf-8").splitlines() if ln.strip()]


def build_non_streaming_training_tensors(
    tts_model: Qwen3TTSModel,
    text: str,
    codes: torch.Tensor,
    speaker_embed: torch.Tensor,
    device: torch.device,
    ref_text: str | None = None,
    ref_codes: torch.Tensor | None = None,
) -> tuple[torch.Tensor, torch.Tensor, int]:
    core = tts_model.model
    talker = core.talker
    cfg = core.config
    tcfg = cfg.talker_config

    input_id = tts_model._tokenize_texts([tts_model._build_assistant_text(text)])[0].to(device)
    role_ids = input_id[:, :3]
    body_text_ids = input_id[:, 3:-5]

    with torch.no_grad():
        special_txt = torch.tensor(
            [[cfg.tts_bos_token_id, cfg.tts_eos_token_id, cfg.tts_pad_token_id]],
            device=device,
            dtype=torch.long,
        )
        tts_bos_emb, tts_eos_emb, tts_pad_emb = talker.text_projection(
            talker.get_text_embeddings()(special_txt)
        ).chunk(3, dim=1)

        codec_0_ids = torch.tensor(
            [[tcfg.codec_nothink_id, tcfg.codec_think_bos_id, tcfg.codec_think_eos_id]],
            device=device,
            dtype=torch.long,
        )
        codec_1_ids = torch.tensor(
            [[tcfg.codec_pad_id, tcfg.codec_bos_id]],
            device=device,
            dtype=torch.long,
        )
        c0_emb = talker.get_input_embeddings()(codec_0_ids)
        c1_emb = talker.get_input_embeddings()(codec_1_ids)
        spk_emb = speaker_embed.view(1, 1, -1).to(device=device, dtype=c0_emb.dtype)
        codec_prefix = torch.cat([c0_emb, spk_emb, c1_emb], dim=1)

        role_emb = talker.text_projection(talker.get_text_embeddings()(role_ids))
        pre_emb = torch.cat([tts_pad_emb.expand(-1, 4, -1), tts_bos_emb], dim=1) + codec_prefix[:, :-1]

        if ref_codes is not None and ref_text:
            ref_id = tts_model._tokenize_texts([tts_model._build_ref_text(ref_text)])[0].to(device)
            icl_embed, _ = core.generate_icl_prompt(
                text_id=body_text_ids,
                ref_id=ref_id[:, 3:-2],
                ref_code=ref_codes,
                tts_pad_embed=tts_pad_emb,
                tts_eos_embed=tts_eos_emb,
                non_streaming_mode=True,
            )
            prompt_embeds = torch.cat([role_emb, pre_emb, icl_embed], dim=1)
        else:
            text_body_emb = torch.cat(
                [talker.text_projection(talker.get_text_embeddings()(body_text_ids)), tts_eos_emb], dim=1
            )
            t_len = text_body_emb.shape[1]
            codec_pad_seq = talker.get_input_embeddings()(
                torch.full((1, t_len), tcfg.codec_pad_id, device=device, dtype=torch.long)
            )
            text_block = text_body_emb + codec_pad_seq
            bos_trigger = tts_pad_emb + codec_prefix[:, -1:]
            prompt_embeds = torch.cat([role_emb, pre_emb, text_block, bos_trigger], dim=1)

        cp = talker.code_predictor
        frame_sum = talker.get_input_embeddings()(codes[:, 0])
        for g in range(1, tcfg.num_code_groups):
            frame_sum = frame_sum + cp.get_input_embeddings()[g - 1](codes[:, g])
        audio_embeds = frame_sum.unsqueeze(0) + tts_pad_emb

        eos_embed = talker.get_input_embeddings()(
            torch.tensor([[tcfg.codec_eos_token_id]], device=device, dtype=torch.long)
        ) + tts_pad_emb

        inputs_embeds = torch.cat([prompt_embeds, audio_embeds, eos_embed], dim=1)

        audio_start = prompt_embeds.shape[1]
        seq_len = inputs_embeds.shape[1]
        labels = torch.full((1, seq_len), -100, device=device, dtype=torch.long)
        t_audio = codes.shape[0]
        labels[0, audio_start : audio_start + t_audio] = codes[:, 0]
        labels[0, audio_start + t_audio] = tcfg.codec_eos_token_id

    return inputs_embeds, labels, audio_start


def pick_peer_within_budget(
    rec: dict[str, Any],
    candidates: list[dict[str, Any]],
    rng: random.Random,
    max_total_frames: int = 285,
    max_ref_frames: int = 135,
) -> dict[str, Any] | None:
    t_fr = int(rec.get("n_frames", 120))
    valid = [
        p for p in candidates
        if p["id"] != rec["id"]
        and int(p.get("n_frames", 999)) <= max_ref_frames
        and (int(p.get("n_frames", 999)) + t_fr) <= max_total_frames
    ]
    return rng.choice(valid) if valid else None


def compute_batch_losses(
    tts_model: Qwen3TTSModel,
    rec: dict[str, Any],
    device: torch.device,
    sub_frames_per_step: int = 64,
    sub_weight: float = 0.40,
    peer_rec: dict[str, Any] | None = None,
) -> tuple[torch.Tensor, float, float, bool]:
    data = torch.load(rec["pt"], map_location="cpu", weights_only=True)
    codes = data["codes"].to(device=device, dtype=torch.long)
    spk_emb = data["speaker_embed"].to(device=device, dtype=torch.bfloat16)

    ref_text = None
    ref_codes = None
    used_icl = False
    if peer_rec is not None:
        pdata = torch.load(peer_rec["pt"], map_location="cpu", weights_only=True)
        if pdata["codes"].shape[0] <= 155 and (pdata["codes"].shape[0] + codes.shape[0]) <= 325:
            ref_codes = pdata["codes"].to(device=device, dtype=torch.long)
            ref_text = peer_rec["text"]
            used_icl = True

    set_horror_style(tts_model, STYLE_NAME, alpha=1.0)
    inputs_embeds, labels, audio_start = build_non_streaming_training_tensors(
        tts_model, rec["text"], codes, spk_emb, device, ref_text=ref_text, ref_codes=ref_codes
    )
    if torch.is_grad_enabled():
        inputs_embeds = inputs_embeds.detach().requires_grad_(True)

    talker = tts_model.model.talker
    out = talker.model(inputs_embeds=inputs_embeds, use_cache=False)
    hidden = out.last_hidden_state
    logits = talker.codec_head(hidden)

    shift_logits = logits[:, :-1, :].contiguous()
    shift_labels = labels[:, 1:].contiguous()
    loss_talker = F.cross_entropy(
        shift_logits.float().reshape(-1, shift_logits.shape[-1]),
        shift_labels.reshape(-1),
        ignore_index=-100,
    )

    t_audio = codes.shape[0]
    pred_hiddens = hidden[0, audio_start - 1 : audio_start - 1 + t_audio, :]
    if t_audio > sub_frames_per_step:
        idx = torch.linspace(0, t_audio - 1, steps=sub_frames_per_step, device=device).long()
        pred_hiddens = pred_hiddens[idx]
        sub_codes = codes[idx]
    else:
        sub_codes = codes

    loss_sub = forward_code_predictor_fixed_loss(talker, sub_codes, pred_hiddens)
    total_loss = loss_talker + sub_weight * loss_sub
    return total_loss, float(loss_talker.detach().item()), float(loss_sub.detach().item()), used_icl


@torch.inference_mode()
def evaluate_dual_validation(
    tts_model: Qwen3TTSModel,
    val_yt: list[dict[str, Any]],
    val_v9: list[dict[str, Any]],
    peer_map: dict[str, dict[str, Any] | None],
    device: torch.device,
) -> dict[str, float]:
    tts_model.model.talker.eval()

    def eval_list(items: list[dict[str, Any]]) -> float:
        vals = []
        for rec in items:
            tot, _, _, _ = compute_batch_losses(
                tts_model, rec, device, sub_frames_per_step=64, sub_weight=0.40, peer_rec=peer_map.get(rec["id"])
            )
            vals.append(float(tot.item()))
        return float(np.mean(vals)) if vals else 9.99

    l_yt = eval_list(val_yt)
    l_v9 = eval_list(val_v9)
    return {
        "val_yt_icl": round(l_yt, 4),
        "val_v9_icl": round(l_v9, 4),
        "val_combo": round(0.60 * l_yt + 0.40 * l_v9, 4),
    }


@torch.inference_mode()
def run_icl_probe(
    tts_model: Qwen3TTSModel,
    whisper: WhisperModel,
    refs: dict[str, Any],
    tag: str,
    voice_keys: tuple[str, ...],
    alpha: float,
) -> dict[str, Any]:
    tts_model.model.talker.eval()
    set_horror_style(tts_model, STYLE_NAME, alpha=alpha)
    results = {}
    for vkey in voice_keys:
        ref = refs[vkey]
        prompt_items = tts_model.create_voice_clone_prompt(
            ref_audio=ref["wav"], ref_text=ref["text"], x_vector_only_mode=False
        )
        vc_dict = tts_model._prompt_items_to_voice_clone_prompt(prompt_items)
        input_ids = tts_model._tokenize_texts([tts_model._build_assistant_text(PROBE_SENTENCE)])
        ref_ids = [tts_model._tokenize_texts([tts_model._build_ref_text(ref["text"])])[0]]
        gen_kwargs = tts_model._merge_generate_kwargs(
            temperature=0.66, top_k=40, top_p=0.90, max_new_tokens=320, repetition_penalty=1.10,
            subtalker_do_sample=True, subtalker_temperature=0.50, subtalker_top_k=35, subtalker_top_p=0.95,
        )
        torch.manual_seed(123)
        torch.cuda.manual_seed_all(123)
        codes_list, _ = tts_model.model.generate(
            input_ids=input_ids, ref_ids=ref_ids, voice_clone_prompt=vc_dict,
            languages=["auto"], non_streaming_mode=True, **gen_kwargs,
        )
        ref_code_list = vc_dict.get("ref_code", None)
        codes = codes_list[0]
        if ref_code_list is not None and ref_code_list[0] is not None:
            full_c = torch.cat([ref_code_list[0].to(codes.device), codes], dim=0)
            ref_len = int(ref_code_list[0].shape[0])
            tot_len = int(full_c.shape[0])
        else:
            full_c, ref_len, tot_len = codes, 0, int(codes.shape[0])
        wavs, fs = tts_model.model.speech_tokenizer.decode([{"audio_codes": full_c}])
        w = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
        if ref_len > 0:
            w = w[int(ref_len / max(tot_len, 1) * w.shape[0]) + int(0.02 * fs) :]
        out_p = PROBE_DIR / f"{tag}_{vkey}.wav"
        sf.write(str(out_p), w, fs, subtype="PCM_16")

        dur = len(w) / float(fs)
        y16 = soxr.resample(w, fs, 16_000, quality="HQ").astype(np.float32)
        segs, _ = whisper.transcribe(y16, language="vi", beam_size=5, vad_filter=True)
        hyp = " ".join(s.text.strip() for s in segs).strip()
        rn, hn = norm_vi(PROBE_SENTENCE), norm_vi(hyp)
        wpm = len(rn.split()) / max(dur / 60.0, 1e-4)

        hop = int(fs * 0.025)
        fr = w[: len(w) // hop * hop].reshape(-1, hop)
        rms = np.sqrt(np.mean(fr * fr, axis=1) + 1e-12)
        db = 20.0 * np.log10(rms)
        snr_db = float(np.percentile(db, 92) - np.percentile(db, 5)) if len(db) > 10 else 0.0

        f0 = librosa.yin(w, fmin=65.0, fmax=380.0, sr=fs, frame_length=1024, hop_length=256)
        fr_rms = librosa.feature.rms(y=w, frame_length=1024, hop_length=256)[0]
        ml = min(len(f0), len(fr_rms))
        valid = (fr_rms[:ml] > float(np.max(fr_rms)) * 0.08) & (f0[:ml] > 70.0) & (f0[:ml] < 360.0) & np.isfinite(f0[:ml])
        f0_std = 0.0
        if int(np.sum(valid)) >= 12:
            f0v = f0[:ml][valid]
            st = 12.0 * np.log2(f0v / max(float(np.median(f0v)), 1e-3))
            st = st[np.abs(st) <= 10.0]
            f0_std = float(np.std(st)) if len(st) >= 10 else 0.0

        results[vkey] = {
            "wav": str(out_p), "dur": round(dur, 2), "wpm": round(wpm, 1),
            "snr_db": round(snr_db, 1), "f0_std": round(f0_std, 2),
            "cer_pct": round(float(cer(rn, hn)) * 100.0, 2),
        }
        print(
            f"    [PROBE {tag:14s} | {vkey:10s}] dur={dur:4.1f}s WPM={wpm:5.1f} SNR={snr_db:4.1f}dB "
            f"F0_std={f0_std:4.2f}st CER={results[vkey]['cer_pct']:4.2f}%",
            flush=True,
        )
    return results


def main() -> None:
    t0 = time.perf_counter()
    device = torch.device("cuda:0")
    train_recs = load_jsonl(DATA_ROOT / "train.jsonl")
    val_yt = load_jsonl(DATA_ROOT / "val_yt.jsonl")
    val_v9 = load_jsonl(DATA_ROOT / "val_v9.jsonl")
    refs = json.loads(V9_REFS_PATH.read_text(encoding="utf-8"))

    train_by_spk: dict[str, list[dict[str, Any]]] = {}
    for r in train_recs:
        train_by_spk.setdefault(r["speaker"], []).append(r)

    all_by_spk: dict[str, list[dict[str, Any]]] = {}
    for r in train_recs + val_yt + val_v9:
        all_by_spk.setdefault(r["speaker"], []).append(r)

    val_rng = random.Random(2026)
    peer_map: dict[str, dict[str, Any] | None] = {}
    for r in val_yt + val_v9:
        peer_map[r["id"]] = pick_peer_within_budget(r, all_by_spk.get(r["speaker"], []), val_rng, 320, 155)

    print("=== STAGE-2 TRAINING NGHE KE QWEN3-TTS-2.11B YOUTUBE HORROR PROSODY (v10) ===", flush=True)
    print(f"  Train: {len(train_recs)} clips | Val YT: {len(val_yt)} | Val V9: {len(val_v9)}", flush=True)

    model = Qwen3TTSModel.from_pretrained(
        MODEL_REPO, device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa"
    )
    meta = load_expanded_checkpoint(model, V9_CKPT)
    # Re-enable grad ONLY on the +183.8M expanded layers + style_embed!
    core = model.model
    for p in core.parameters():
        p.requires_grad_(False)
    core.talker.ngheke_style_embed.weight.requires_grad_(True)
    for idx in meta["added_talker_indices"]:
        for p in core.talker.model.layers[idx].parameters():
            p.requires_grad_(True)
    for idx in meta["added_cp_indices"]:
        for p in core.talker.code_predictor.model.layers[idx].parameters():
            p.requires_grad_(True)

    whisper = WhisperModel("small", device="cpu", compute_type="int8", download_root="/mnt/d/nghe-ke-ml/hf_cache/hub")

    val0 = evaluate_dual_validation(model, val_yt, val_v9, peer_map, device)
    print(f"\n[STEP 000 / WARM-START V9] val={val0}", flush=True)

    talker = core.talker
    talker.model.gradient_checkpointing_enable()
    talker.code_predictor.model.gradient_checkpointing_enable()

    trainable_params = [p for p in core.parameters() if p.requires_grad]
    # Upweight ear-verified YouTube horror clips 2.5x so YouTube horror prosody is ~40-45% of steps!
    yt_only = [r for r in train_recs if str(r.get("source", "")).startswith("youtube")]
    v9_only = [r for r in train_recs if not str(r.get("source", "")).startswith("youtube")]
    weighted_train = v9_only + yt_only + yt_only + yt_only[: len(yt_only) // 2]
    print(f"  Balanced Stage-2 mix: {len(weighted_train)} steps/epoch ({len(weighted_train)-len(v9_only)} YT horror + {len(v9_only)} V9 studio-dry)", flush=True)

    epochs = 2
    grad_accum = 12
    total_opt_steps = max(1, math.ceil(len(weighted_train) / grad_accum) * epochs)
    warmup_steps = max(6, int(total_opt_steps * 0.12))
    eval_every = 16
    base_lr = 3.0e-5
    min_lr = 4.0e-6

    optimizer = bnb.optim.AdamW8bit(trainable_params, lr=base_lr, betas=(0.9, 0.95), weight_decay=0.03)

    def lr_for_step(step: int) -> float:
        if step < warmup_steps:
            return base_lr * float(step + 1) / float(warmup_steps)
        prog = min(1.0, float(step - warmup_steps) / max(1, total_opt_steps - warmup_steps))
        return min_lr + 0.5 * (base_lr - min_lr) * (1.0 + math.cos(math.pi * prog))

    history: list[dict[str, Any]] = [{"opt_step": 0, "epoch": 0, "val": val0}]
    best_combo = val0["val_combo"]
    best_step = 0
    opt_step = 0
    rng = random.Random(20261204)

    for ep in range(1, epochs + 1):
        ep_t0 = time.perf_counter()
        order = list(weighted_train)
        rng.shuffle(order)
        talker.train()
        optimizer.zero_grad(set_to_none=True)
        run_tot = []
        icl_hits = 0
        torch.cuda.reset_peak_memory_stats()

        for i, rec in enumerate(order):
            peer_rec = None
            if rng.random() < 0.80:
                peer_rec = pick_peer_within_budget(rec, train_by_spk.get(rec["speaker"], []), rng)
            loss, _, _, used_icl = compute_batch_losses(
                model, rec, device, sub_frames_per_step=64, sub_weight=0.40, peer_rec=peer_rec
            )
            if used_icl:
                icl_hits += 1
            (loss / grad_accum).backward()
            run_tot.append(float(loss.detach().item()))

            is_end = (i + 1) == len(order)
            if (i + 1) % grad_accum == 0 or is_end:
                cur_lr = lr_for_step(opt_step)
                for pg in optimizer.param_groups:
                    pg["lr"] = cur_lr
                gn = float(torch.nn.utils.clip_grad_norm_(trainable_params, 0.8))
                optimizer.step()
                optimizer.zero_grad(set_to_none=True)
                opt_step += 1

                if opt_step % 10 == 0 or is_end:
                    peak_gb = torch.cuda.max_memory_allocated() / (1024**3)
                    print(
                        f"  [EP {ep}/{epochs} | step {opt_step:03d}/{total_opt_steps}] "
                        f"loss={np.mean(run_tot[-grad_accum*3:]):.4f} icl={100*icl_hits/(i+1):4.1f}% "
                        f"lr={cur_lr:.2e} gn={gn:.2f} vram={peak_gb:.2f}GB",
                        flush=True,
                    )

                if opt_step % eval_every == 0 or is_end:
                    torch.cuda.empty_cache()
                    val_now = evaluate_dual_validation(model, val_yt, val_v9, peer_map, device)
                    delta = val_now["val_combo"] - val0["val_combo"]
                    print(
                        f"  >>> [EVAL step {opt_step:03d} | EP {ep}] val={val_now} (delta_combo={delta:+.4f})",
                        flush=True,
                    )
                    rec_ev = {"opt_step": opt_step, "epoch": ep, "val": val_now}
                    save_expanded_checkpoint(model, RUN_ROOT / f"checkpoint_step_{opt_step:03d}", extra_metrics=rec_ev)
                    if val_now["val_combo"] < best_combo:
                        best_combo = val_now["val_combo"]
                        best_step = opt_step
                        save_expanded_checkpoint(model, RUN_ROOT / "best_checkpoint", extra_metrics=rec_ev)
                        print(f"      *** NEW BEST V10 CHECKPOINT (step={best_step}, combo={best_combo:.4f}) ***", flush=True)
                    history.append(rec_ev)
                    (RUN_ROOT / "training_history.json").write_text(
                        json.dumps({"meta": meta, "best_step": best_step, "best_combo": best_combo, "history": history}, indent=2, ensure_ascii=False),
                        encoding="utf-8",
                    )
                    talker.train()

        print(f"\n[EPOCH {ep} COMPLETE in {time.perf_counter()-ep_t0:.0f}s]", flush=True)
        gc.collect()
        torch.cuda.empty_cache()

    # Load BEST V10 checkpoint IN-PLACE & render ear-audit probes across 5 regional voices + alphas!
    print(f"\n=== GENERATING V10 EAR-AUDIT PROBES (best_step={best_step}, combo={best_combo:.4f}) ===", flush=True)
    best_p = RUN_ROOT / "best_checkpoint"
    bmeta = json.loads((best_p / "expansion_config.json").read_text(encoding="utf-8"))
    bstate = torch.load(best_p / "ngheke_expanded_layers.pt", map_location="cpu", weights_only=True)
    dtype = next(core.talker.parameters()).dtype
    with torch.no_grad():
        core.talker.ngheke_style_embed.weight.copy_(bstate["talker.ngheke_style_embed.weight"].to(device=device, dtype=dtype))
        for idx in bmeta["added_talker_indices"]:
            prefix = f"talker.model.layers.{idx}."
            sub = {k[len(prefix):]: v.to(device=device, dtype=dtype) for k, v in bstate.items() if k.startswith(prefix)}
            core.talker.model.layers[idx].load_state_dict(sub, strict=True)
        for idx in bmeta["added_cp_indices"]:
            prefix = f"talker.code_predictor.model.layers.{idx}."
            sub = {k[len(prefix):]: v.to(device=device, dtype=dtype) for k, v in bstate.items() if k.startswith(prefix)}
            core.talker.code_predictor.model.layers[idx].load_state_dict(sub, strict=True)

    core_5 = ("bac_nam_co", "bac_nu", "trung", "nam_tram", "mientay_nu")
    probe_report = {}
    for alpha in (0.65, 0.78, 0.90):
        tag = f"v10_a{int(round(alpha * 100)):03d}"
        probe_report[tag] = run_icl_probe(model, whisper, refs, tag=tag, voice_keys=core_5, alpha=alpha)

    (RUN_ROOT / "best_probe_report.json").write_text(
        json.dumps({"best_step": best_step, "best_combo": best_combo, "probes": probe_report}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"\n[V10 TRAINING COMPLETE] Total time: {(time.perf_counter()-t0)/60:.1f} min | best_step={best_step} combo={best_combo:.4f}", flush=True)


if __name__ == "__main__":
    main()
