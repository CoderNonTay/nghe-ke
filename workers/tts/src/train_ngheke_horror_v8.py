"""
Nghe Ke — Train Qwen3-TTS-12Hz-2.11B Horror & Late-Night Podcast Expanded Model (v8)

Architecture (`workers/tts/src/ngheke_qwen3_expanded.py`):
  - Frozen `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` backbone (`28` Talker + `5` CodePredictor layers, `bf16`)
  - +4 NEW `HorrorProsodyDecoderLayer` blocks inserted into Talker (`28 -> 32` layers, `d_ff=4096`)
  - +2 NEW `AcousticBreathDecoderLayer` blocks inserted into CodePredictor (`5 -> 7` layers, `d_ff=3072`)
  - +`ngheke_style_embed` (`podcast_dem_khuya`, `horror_ma_kinh_di`, `thi_tham_rung_ron`) + Style-FiLM gates
  - Total brand-new trainable parameters: ~183.8M (Total model: ~2.11B params!)
  - Peak VRAM on RTX 2080 Super: ~5.1 GB / 8.0 GB (Gradient Checkpointing + 8-bit AdamW)

Training Alignment:
  - 100% token-for-token parity with `Qwen3TTSForConditionalGeneration.generate(non_streaming_mode=True, x_vector_only_mode=True)`!
  - Cross-utterance speaker embeddings disentangle WHO is speaking (5 regional accents) from HOW
    the story is told (slow 135-170 WPM horror cadence, micro-pauses, wide F0 melody, close-mic breathiness).
  - Joint Dual-Loss: Talker `codec_0 + EOS` CE + 0.40 * FIXED CodePredictor `codec_1..15` CE (no upstream double-shift!).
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
    STYLE_IDS,
    expand_qwen3_tts_for_horror,
    forward_code_predictor_fixed_loss,
    save_expanded_checkpoint,
    set_horror_style,
)

os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
os.environ["PYTORCH_CUDA_ALLOC_CONF"] = "expandable_segments:True"

DATA_ROOT = Path("/mnt/d/nghe-ke-ml/datasets/tts/horror_podcast_v8")
RUN_ROOT = Path("/mnt/d/nghe-ke-ml/runs/tts/qwen3_ngheke_horror_v8")
PROBE_DIR = RUN_ROOT / "epoch_probes"
RUN_ROOT.mkdir(parents=True, exist_ok=True)
PROBE_DIR.mkdir(parents=True, exist_ok=True)

MODEL_REPO = "beyoru/Qwen3-TTS-12Hz-1.7B-Vi"
V6_REFS = Path("/mnt/d/nghe-ke-ml/samples/tts/HUMAN_PODCAST_V6/refs/refs_manifest.json")

PROBE_SENTENCE = (
    "Đêm đông gió bấc tràn về phố cổ, khi đồng hồ vừa điểm canh ba, "
    "từ hành lang tối đen bỗng vang lên tiếng guốc gỗ gõ rất chậm... rồi một hơi lạnh lướt ngang gáy, "
    "kèm tiếng thì thầm rất khẽ ngay sát vành tai: đừng quay lại nhìn."
)


def norm_vi(s: str) -> str:
    s = s.lower()
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    return re.sub(r"\s+", " ", s).strip()


def load_jsonl(p: Path) -> list[dict[str, Any]]:
    rows = []
    for ln in p.read_text(encoding="utf-8").splitlines():
        ln = ln.strip()
        if ln:
            rows.append(json.loads(ln))
    return rows


def build_non_streaming_training_tensors(
    tts_model: Qwen3TTSModel,
    text: str,
    codes: torch.Tensor,         # [T_audio, 16] LongTensor on GPU
    speaker_embed: torch.Tensor, # [2048] bf16 on GPU
    device: torch.device,
    ref_text: str | None = None,
    ref_codes: torch.Tensor | None = None,
) -> tuple[torch.Tensor, torch.Tensor, int]:
    """
    Constructs exact `non_streaming_mode=True, language='auto'` input embeddings and next-token labels
    for Qwen3-TTS Talker training — supporting BOTH:
      - `x_vector_only_mode=True` (`ref_codes is None`) — pure 2048-d speaker conditioning
      - `icl_mode=True` (`ref_codes is not None`) — peer-utterance ICL conditioning (`generate_icl_prompt`)

    Returns:
      inputs_embeds: [1, SeqLen, 2048]
      labels:        [1, SeqLen] (-100 for prefix/text/ref, codec_0 + codec_eos for target audio positions)
      audio_start:   index of first target audio frame (trigger token is at `audio_start - 1`)
    """
    core = tts_model.model
    talker = core.talker
    cfg = core.config
    tcfg = cfg.talker_config

    input_id = tts_model._tokenize_texts([tts_model._build_assistant_text(text)])[0].to(device)  # [1, L]
    role_ids = input_id[:, :3]          # <|im_start|>assistant\n
    body_text_ids = input_id[:, 3:-5]   # actual story text tokens

    with torch.no_grad():
        special_txt = torch.tensor(
            [[cfg.tts_bos_token_id, cfg.tts_eos_token_id, cfg.tts_pad_token_id]],
            device=device,
            dtype=torch.long,
        )
        tts_bos_emb, tts_eos_emb, tts_pad_emb = talker.text_projection(
            talker.get_text_embeddings()(special_txt)
        ).chunk(3, dim=1)  # each [1, 1, 2048]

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
        c0_emb = talker.get_input_embeddings()(codec_0_ids)  # [1, 3, 2048]
        c1_emb = talker.get_input_embeddings()(codec_1_ids)  # [1, 2, 2048]
        spk_emb = speaker_embed.view(1, 1, -1).to(device=device, dtype=c0_emb.dtype)
        codec_prefix = torch.cat([c0_emb, spk_emb, c1_emb], dim=1)  # [1, 6, 2048]

        role_emb = talker.text_projection(talker.get_text_embeddings()(role_ids))  # [1, 3, 2048]
        # 4 * tts_pad + 1 * tts_bos summed with codec_prefix[:, :-1] (length 5)
        pre_emb = torch.cat([tts_pad_emb.expand(-1, 4, -1), tts_bos_emb], dim=1) + codec_prefix[:, :-1]

        if ref_codes is not None and ref_text:
            # Exact `icl_mode=True, non_streaming_mode=True` prefix (matches modeling_qwen3_tts.py L2188-2197!)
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
            # Exact `x_vector_only_mode=True, non_streaming_mode=True` prefix (matches L2203-2227!)
            text_body_emb = torch.cat(
                [talker.text_projection(talker.get_text_embeddings()(body_text_ids)), tts_eos_emb], dim=1
            )
            t_len = text_body_emb.shape[1]
            codec_pad_seq = talker.get_input_embeddings()(
                torch.full((1, t_len), tcfg.codec_pad_id, device=device, dtype=torch.long)
            )
            text_block = text_body_emb + codec_pad_seq  # [1, t_len, 2048]
            bos_trigger = tts_pad_emb + codec_prefix[:, -1:]  # [1, 1, 2048]
            prompt_embeds = torch.cat([role_emb, pre_emb, text_block, bos_trigger], dim=1)

        # Target audio frames: sum over all 16 codebooks + tts_pad
        cp = talker.code_predictor
        frame_sum = talker.get_input_embeddings()(codes[:, 0])  # [T_audio, 2048]
        for g in range(1, tcfg.num_code_groups):
            frame_sum = frame_sum + cp.get_input_embeddings()[g - 1](codes[:, g])
        audio_embeds = frame_sum.unsqueeze(0) + tts_pad_emb  # [1, T_audio, 2048]

        eos_embed = talker.get_input_embeddings()(
            torch.tensor([[tcfg.codec_eos_token_id]], device=device, dtype=torch.long)
        ) + tts_pad_emb  # [1, 1, 2048]

        inputs_embeds = torch.cat([prompt_embeds, audio_embeds, eos_embed], dim=1)

        audio_start = prompt_embeds.shape[1]
        seq_len = inputs_embeds.shape[1]
        labels = torch.full((1, seq_len), -100, device=device, dtype=torch.long)
        t_audio = codes.shape[0]
        labels[0, audio_start : audio_start + t_audio] = codes[:, 0]
        labels[0, audio_start + t_audio] = tcfg.codec_eos_token_id

    return inputs_embeds, labels, audio_start


def compute_batch_losses(
    tts_model: Qwen3TTSModel,
    rec: dict[str, Any],
    device: torch.device,
    sub_frames_per_step: int = 64,
    sub_weight: float = 0.40,
    peer_rec: dict[str, Any] | None = None,
) -> tuple[torch.Tensor, float, float]:
    data = torch.load(rec["pt"], map_location="cpu", weights_only=True)
    codes = data["codes"].to(device=device, dtype=torch.long)
    spk_emb = data["speaker_embed"].to(device=device, dtype=torch.bfloat16)

    ref_text = None
    ref_codes = None
    if peer_rec is not None:
        pdata = torch.load(peer_rec["pt"], map_location="cpu", weights_only=True)
        # Keep total sequence <= ~260 audio frames so RTX 2080 Super stays under 5.8 GB VRAM!
        if pdata["codes"].shape[0] <= 95 and codes.shape[0] <= 170:
            ref_codes = pdata["codes"].to(device=device, dtype=torch.long)
            ref_text = peer_rec["text"]

    set_horror_style(tts_model, rec["style"], alpha=1.0)
    inputs_embeds, labels, audio_start = build_non_streaming_training_tensors(
        tts_model, rec["text"], codes, spk_emb, device, ref_text=ref_text, ref_codes=ref_codes
    )
    # Require grad on inputs_embeds so gradient checkpointing propagates cleanly through frozen lower layers!
    if torch.is_grad_enabled():
        inputs_embeds = inputs_embeds.detach().requires_grad_(True)

    talker = tts_model.model.talker
    out = talker.model(inputs_embeds=inputs_embeds, use_cache=False)
    hidden = out.last_hidden_state  # [1, SeqLen, 2048]
    logits = talker.codec_head(hidden)  # [1, SeqLen, vocab_size]

    # Exact 1-step causal shift for Talker codec_0 + EOS prediction
    shift_logits = logits[:, :-1, :].contiguous()
    shift_labels = labels[:, 1:].contiguous()
    loss_talker = F.cross_entropy(
        shift_logits.float().reshape(-1, shift_logits.shape[-1]),
        shift_labels.reshape(-1),
        ignore_index=-100,
    )

    # Exact CodePredictor alignment: hidden at `audio_start - 1 + t` predicted `codes[t, 0]`,
    # and together with `embed_0(codes[t, 0])..embed_14(codes[t, 14])` predicts `codes[t, 1..15]`!
    t_audio = codes.shape[0]
    pred_hiddens = hidden[0, audio_start - 1 : audio_start - 1 + t_audio, :]  # [T_audio, 2048]
    if t_audio > sub_frames_per_step:
        # Stratified uniform sampling across the entire utterance (onset, middle pauses, cadence tail!)
        idx = torch.linspace(0, t_audio - 1, steps=sub_frames_per_step, device=device).long()
        pred_hiddens = pred_hiddens[idx]
        sub_codes = codes[idx]
    else:
        sub_codes = codes

    loss_sub = forward_code_predictor_fixed_loss(talker, sub_codes, pred_hiddens)
    total_loss = loss_talker + sub_weight * loss_sub
    return total_loss, float(loss_talker.detach().item()), float(loss_sub.detach().item())


@torch.inference_mode()
def evaluate_validation(
    tts_model: Qwen3TTSModel,
    val_recs: list[dict[str, Any]],
    device: torch.device,
) -> dict[str, float]:
    tts_model.model.talker.eval()
    t_losses, s_losses, tot_losses = [], [], []
    for rec in val_recs:
        tot, lt, ls = compute_batch_losses(tts_model, rec, device, sub_frames_per_step=64, sub_weight=0.40)
        tot_losses.append(float(tot.item()))
        t_losses.append(lt)
        s_losses.append(ls)
    return {
        "val_total": round(float(np.mean(tot_losses)), 4),
        "val_talker": round(float(np.mean(t_losses)), 4),
        "val_sub": round(float(np.mean(s_losses)), 4),
    }


@torch.inference_mode()
def run_audio_probe(
    tts_model: Qwen3TTSModel,
    whisper: WhisperModel,
    refs: dict[str, Any],
    tag: str,
    style_name: str = "horror_ma_kinh_di",
    alpha: float = 1.0,
) -> dict[str, Any]:
    tts_model.model.talker.eval()
    set_horror_style(tts_model, style_name, alpha=alpha)
    results = {}
    for vkey in ("bac_nam", "trung", "nam_tram"):
        ref_wav = refs[vkey]["wav"]
        prompt_items = tts_model.create_voice_clone_prompt(
            ref_audio=ref_wav, x_vector_only_mode=True
        )
        vc_dict = tts_model._prompt_items_to_voice_clone_prompt(prompt_items)
        input_ids = tts_model._tokenize_texts([tts_model._build_assistant_text(PROBE_SENTENCE)])
        gen_kwargs = tts_model._merge_generate_kwargs(
            temperature=0.72, top_k=40, top_p=0.92, max_new_tokens=360, repetition_penalty=1.12,
            subtalker_do_sample=True, subtalker_temperature=0.58, subtalker_top_k=35, subtalker_top_p=0.95,
        )
        torch.manual_seed(123)
        torch.cuda.manual_seed_all(123)
        codes_list, _ = tts_model.model.generate(
            input_ids=input_ids,
            voice_clone_prompt=vc_dict,
            languages=["auto"],
            non_streaming_mode=True,
            **gen_kwargs,
        )
        wavs, fs = tts_model.model.speech_tokenizer.decode([{"audio_codes": codes_list[0]}])
        w = np.asarray(wavs[0], dtype=np.float32).reshape(-1)
        out_p = PROBE_DIR / f"{tag}_{vkey}.wav"
        sf.write(str(out_p), w, fs, subtype="PCM_16")

        dur = len(w) / float(fs)
        y16 = soxr.resample(w, fs, 16_000, quality="HQ").astype(np.float32)
        segs, _ = whisper.transcribe(y16, language="vi", beam_size=5, vad_filter=True)
        hyp = " ".join(s.text.strip() for s in segs).strip()
        rn, hn = norm_vi(PROBE_SENTENCE), norm_vi(hyp)
        wpm = len(rn.split()) / max(dur / 60.0, 1e-4)

        pk = max(float(np.max(np.abs(w))), 1e-6)
        hop = int(fs * 0.025)
        fr = w[: len(w) // hop * hop].reshape(-1, hop)
        rms = np.sqrt(np.mean(fr * fr, axis=1) + 1e-12)
        pause_pct = float(np.mean(rms < pk * 0.025)) * 100.0

        f0 = librosa.yin(w, fmin=65.0, fmax=380.0, sr=fs, frame_length=1024, hop_length=256)
        fr_rms = librosa.feature.rms(y=w, frame_length=1024, hop_length=256)[0]
        m_len = min(len(f0), len(fr_rms))
        f0, fr_rms = f0[:m_len], fr_rms[:m_len]
        valid = (fr_rms > float(np.max(fr_rms)) * 0.08) & (f0 > 70.0) & (f0 < 360.0) & np.isfinite(f0)
        f0_std = 0.0
        if int(np.sum(valid)) >= 12:
            f0v = f0[valid]
            st = 12.0 * np.log2(f0v / max(float(np.median(f0v)), 1e-3))
            st = st[np.abs(st) <= 10.0]
            f0_std = float(np.std(st)) if len(st) >= 10 else 0.0

        results[vkey] = {
            "dur": round(dur, 2),
            "wpm": round(wpm, 1),
            "f0_std": round(f0_std, 2),
            "pause_pct": round(pause_pct, 1),
            "wer_pct": round(float(wer(rn, hn)) * 100.0, 2),
            "cer_pct": round(float(cer(rn, hn)) * 100.0, 2),
        }
        print(
            f"    [PROBE {tag} | {vkey:8s}] dur={dur:4.1f}s WPM={wpm:5.1f} F0_std={f0_std:4.2f}st "
            f"pause={pause_pct:4.1f}% | WER={results[vkey]['wer_pct']:5.2f}% CER={results[vkey]['cer_pct']:4.2f}%",
            flush=True,
        )
    return results


def main() -> None:
    t0 = time.perf_counter()
    device = torch.device("cuda:0")
    train_recs = load_jsonl(DATA_ROOT / "train.jsonl")
    val_recs = load_jsonl(DATA_ROOT / "val.jsonl")
    refs = json.loads(V6_REFS.read_text(encoding="utf-8"))

    # Index short peer utterances by speaker for 25% peer-ICL training (keeps BOTH x_vector & ICL strong!)
    peers_by_spk: dict[str, list[dict[str, Any]]] = {}
    for r in train_recs:
        if int(r.get("n_frames", 999)) <= 95:
            peers_by_spk.setdefault(r["speaker"], []).append(r)

    # Balance all 3 storytelling styles cleanly:
    #   horror_ma_kinh_di (3x), thi_tham_rung_ron (1.5x), podcast_dem_khuya (1x)
    weighted_train: list[dict[str, Any]] = []
    rng = random.Random(20261203)
    for r in train_recs:
        weighted_train.append(r)
        if r["style"] == "horror_ma_kinh_di":
            weighted_train.append(r)
            weighted_train.append(r)
        elif r["style"] == "thi_tham_rung_ron" and rng.random() < 0.50:
            weighted_train.append(r)

    print(f"=== TRAINING NGHE KE QWEN3-TTS-2.11B HORROR PODCAST EXPANSION (v8) ===", flush=True)
    print(f"  Train samples: {len(train_recs)} (style-weighted: {len(weighted_train)}) | Val samples: {len(val_recs)}", flush=True)

    model = Qwen3TTSModel.from_pretrained(
        MODEL_REPO, device_map="cuda:0", dtype=torch.bfloat16, attn_implementation="sdpa"
    )
    meta = expand_qwen3_tts_for_horror(
        model,
        talker_insert_after=(6, 13, 20, 27),
        code_pred_insert_after=(2, 4),
        talker_mlp_intermediate=4096,
        style_dim=64,
        freeze_base=True,
    )
    print(
        f"  Expanded Architecture: Talker {meta['talker_layers_total']} layers + CodePredictor {meta['cp_layers_total']} layers | "
        f"Added Trainable: +{meta['added_trainable_params']/1e6:.1f}M params -> Total: {meta['total_params']/1e9:.2f}B params!",
        flush=True,
    )

    whisper = WhisperModel("small", device="cpu", compute_type="int8", download_root="/mnt/d/nghe-ke-ml/hf_cache/hub")

    # Step 0 baseline validation & audio probe BEFORE any gradient updates!
    val0 = evaluate_validation(model, val_recs, device)
    print(f"\n[EPOCH 0 / BASELINE] val={val0}", flush=True)
    probe0 = run_audio_probe(model, whisper, refs, tag="ep0_base", style_name="horror_ma_kinh_di", alpha=0.0)

    # Enable gradient checkpointing for low-VRAM training on RTX 2080 Super (8 GB)
    talker = model.model.talker
    talker.model.gradient_checkpointing_enable()
    talker.code_predictor.model.gradient_checkpointing_enable()

    trainable_params = [p for p in model.model.parameters() if p.requires_grad]
    epochs = 4
    grad_accum = 16
    total_opt_steps = max(1, (len(weighted_train) * epochs) // grad_accum)
    warmup_steps = max(8, int(total_opt_steps * 0.10))
    base_lr = 1.2e-4
    min_lr = 1.2e-5

    optimizer = bnb.optim.AdamW8bit(trainable_params, lr=base_lr, betas=(0.9, 0.95), weight_decay=0.01)

    def lr_for_step(step: int) -> float:
        if step < warmup_steps:
            return base_lr * float(step + 1) / float(warmup_steps)
        prog = min(1.0, float(step - warmup_steps) / max(1, total_opt_steps - warmup_steps))
        return min_lr + 0.5 * (base_lr - min_lr) * (1.0 + math.cos(math.pi * prog))

    history: list[dict[str, Any]] = [{"epoch": 0, "val": val0, "probe": probe0}]
    best_val = val0["val_total"]
    opt_step = 0

    for ep in range(1, epochs + 1):
        ep_t0 = time.perf_counter()
        rng.shuffle(weighted_train)
        talker.train()
        optimizer.zero_grad(set_to_none=True)

        run_tot, run_t, run_s = [], [], []
        torch.cuda.reset_peak_memory_stats()

        for i, rec in enumerate(weighted_train):
            peer_rec = None
            if rng.random() < 0.25:
                cands = [p for p in peers_by_spk.get(rec["speaker"], []) if p["id"] != rec["id"]]
                if cands:
                    peer_rec = rng.choice(cands)
            loss, lt, ls = compute_batch_losses(
                model, rec, device, sub_frames_per_step=64, sub_weight=0.40, peer_rec=peer_rec
            )
            (loss / grad_accum).backward()
            run_tot.append(float(loss.detach().item()))
            run_t.append(lt)
            run_s.append(ls)

            if (i + 1) % grad_accum == 0 or (i + 1) == len(weighted_train):
                cur_lr = lr_for_step(opt_step)
                for pg in optimizer.param_groups:
                    pg["lr"] = cur_lr
                gn = float(torch.nn.utils.clip_grad_norm_(trainable_params, 1.0))
                optimizer.step()
                optimizer.zero_grad(set_to_none=True)
                opt_step += 1

                if opt_step % 20 == 0 or (i + 1) == len(weighted_train):
                    peak_gb = torch.cuda.max_memory_allocated() / (1024**3)
                    print(
                        f"  [EP {ep}/{epochs} | step {opt_step:03d}/{total_opt_steps}] "
                        f"loss={np.mean(run_tot[-grad_accum*5:]):.4f} "
                        f"(t={np.mean(run_t[-grad_accum*5:]):.4f}, sub={np.mean(run_s[-grad_accum*5:]):.4f}) "
                        f"lr={cur_lr:.2e} gn={gn:.2f} vram={peak_gb:.2f}GB",
                        flush=True,
                    )

        # End-of-epoch validation + real audio generation probe!
        torch.cuda.empty_cache()
        val_ep = evaluate_validation(model, val_recs, device)
        print(
            f"\n[EPOCH {ep} COMPLETE in {time.perf_counter()-ep_t0:.0f}s] "
            f"train_loss={np.mean(run_tot):.4f} | val={val_ep} (delta={val_ep['val_total'] - val0['val_total']:+.4f})",
            flush=True,
        )
        probe_ep = run_audio_probe(model, whisper, refs, tag=f"ep{ep}_horror", style_name="horror_ma_kinh_di", alpha=1.0)
        probe_pod = run_audio_probe(model, whisper, refs, tag=f"ep{ep}_podcast", style_name="podcast_dem_khuya", alpha=1.0)

        ep_record = {
            "epoch": ep,
            "opt_step": opt_step,
            "train_loss": round(float(np.mean(run_tot)), 4),
            "val": val_ep,
            "probe_horror": probe_ep,
            "probe_podcast": probe_pod,
        }
        history.append(ep_record)

        # Save every epoch checkpoint so we can pick by BOTH val_loss AND real acoustic horror quality!
        save_expanded_checkpoint(model, RUN_ROOT / f"checkpoint_ep{ep}", extra_metrics=ep_record)
        if val_ep["val_total"] < best_val:
            best_val = val_ep["val_total"]
            save_expanded_checkpoint(model, RUN_ROOT / "best_checkpoint", extra_metrics=ep_record)
            print(f"  -> NEW BEST CHECKPOINT saved (val_total={best_val:.4f})!", flush=True)

        (RUN_ROOT / "training_history.json").write_text(
            json.dumps({"meta": meta, "history": history}, indent=2, ensure_ascii=False),
            encoding="utf-8",
        )
        gc.collect()
        torch.cuda.empty_cache()

    print(f"\n[TRAINING COMPLETE] Total time: {(time.perf_counter()-t0)/60:.1f} min | Best val_total={best_val:.4f}", flush=True)


if __name__ == "__main__":
    main()
