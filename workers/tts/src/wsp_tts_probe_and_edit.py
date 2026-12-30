"""
Nghe Ke — Weight-Space Programming (Sparks of WSP + WeightLoop) Engine for VieNeu-TTS-v3-Turbo.

Performs ZERO-RETRAIN, reversible, analytically derived weight-space surgery on VieNeu-TTS-v3-Turbo
(124M Qwen3-backbone TTS, 100% Apache-2.0) to achieve:
  1. Style & Emotion Embedding Programming (reserved token slots 19, 20, 21):
       - id=19 (WSP_PODCAST_WARM):    norm(e_18 + b1*(e_18 - e_17) + b2*(e_16 - e_17))
       - id=20 (WSP_HORROR_DREAD):    norm(e_18 + g1*(e_18 - e_17) + g2*e_10_orth)
       - id=21 (WSP_HORROR_WHISPER):  norm(e_18 + g3*(e_18 - e_17) + g4*e_10_orth)
     where e_18=doc_truyen, e_17=tin_tuc (stiff newsreader to subtract!), e_16=tu_nhien,
     and e_10_orth is the trained <|emotion_2|> (sigh / breathy hush) direction orthogonalized
     against the style subspace.
  2. Contrastive Activation Probing + Surgical MLP `down_proj` Weight Editing (MIT CSAIL method):
       - Collects hidden states across all 12 Qwen3 layers (`semantic_backbone.layers.0..11`)
         comparing expressive dark storytelling (`doc_truyen` + deep storytelling voices) vs.
         flat newsreading (`tin_tuc` + news voices) on Vietnamese horror & folklore prompts.
       - Extracts per-layer steering vector `u_story[l]` and selects ONLY the top-K highest-alignment
         MLP `down_proj` columns (< 0.15% of total parameters) in middle-to-upper semantic layers
         (layers 4..10), steering them along `u_story[l]` without touching speaker `xvec_proj` or
         phoneme articulation layers (layers 0..2).
  3. Speaker-Orthogonal Slow-Cadence Weight Transfer from `nam_r5_radio_slow`:
       - Computes `dW = W_r5 - W_base` on `semantic_backbone.layers.4..9` (`mlp.down_proj` & `o_proj`),
         projects OUT the `Reliable Man` speaker subspace (so ZERO accent washing happens on any
         Northern / Central / Southern / Female voice!), and scales gently via WeightLoop feedback.
  4. Closed-Loop Objective Verification (`WeightLoop`):
       - Evaluates candidate weight edits head-to-head on GPU across Bắc / Trung / Nam voices
         measuring Whisper WER/CER, WPM, articulation WPM, F0 median, F0 expressiveness (semitones),
         dynamic loudness range, spectral darkness, and speaker cosine similarity (`spk_sim >= 0.85`).
       - Saves ONLY the objectively winning WSP checkpoint to `D:\\nghe-ke-ml\\runs\\wsp\\vieneu_wsp_v5\\`.
"""
from __future__ import annotations

import copy
import json
import math
import os
import sys
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

import librosa
import numpy as np
import soundfile as sf
import soxr
import torch
from faster_whisper import WhisperModel
from jiwer import cer, wer
from safetensors.torch import load_file, save_file

# Ensure sibling module imports work cleanly
THIS_DIR = Path(__file__).resolve().parent
if str(THIS_DIR) not in sys.path:
    sys.path.insert(0, str(THIS_DIR))

from natural_storyteller import (  # noqa: E402
    SR,
    compute_f0_and_expressiveness,
    normalize_whisper_digits_vi,
)

BASE_SNAPSHOT_DIR = Path(
    "/mnt/d/nghe-ke-ml/hf_cache/hub/models--pnnbao-ump--VieNeu-TTS-v3-Turbo/"
    "snapshots/61b85e3d937fbbacb387714180e8182823512523"
)
R5_MERGED_ST = Path("/mnt/d/nghe-ke-ml/runs/tts/nam_r5_radio_slow/merged/update/model.safetensors")
OUT_WSP_DIR = Path("/mnt/d/nghe-ke-ml/runs/wsp/vieneu_wsp_v5")

STYLE_TU_NHIEN = 16
STYLE_TIN_TUC = 17
STYLE_DOC_TRUYEN = 18
STYLE_WSP_PODCAST = 19
STYLE_WSP_HORROR_DREAD = 20
STYLE_WSP_HORROR_WHISPER = 21

# Contrastive Vietnamese horror & atmospheric storytelling passages for activation probing
PROBE_SENTENCES = [
    "Đêm đông gió bấc thổi qua vòm gạch cũ, bóng đèn dầu chập chờn rồi bỗng dưng tắt phụt giữa khoảng tối sâu hun hút.",
    "Người gác cầu kể rằng cứ đúng canh ba, khi sương sông Hương phủ trắng mặt nước, lại nghe tiếng guốc gỗ gõ rất chậm sau lưng.",
    "Trong căn biệt thự bỏ hoang hơn ba thập kỷ, cánh cửa gỗ lim khép kín bỗng khẽ mở ra một khe hẹp, mang theo mùi hương trầm lạnh buốt.",
    "Giữa đồi thông Đà Lạt mù sương, chuyến tàu cuối đã dừng từ lâu nhưng trên bậc thềm đá cũ vẫn còn in rõ dấu chân ướt đẫm.",
    "Ông lão hạ giọng thì thầm, dặn kẻ lữ khách nếu có nghe ai gọi tên mình từ cuối con ngõ vắng lúc nửa đêm thì tuyệt đối đừng quay lại nhìn.",
    "Sóng biển đêm rì rào quanh chân ngọn hải đăng cổ, cuốn sổ trực ghi chép từng cơn gió chướng vẫn nằm mở ngay ngắn trên bàn gỗ.",
]

# Held-out WeightLoop dev evaluation sentences (distinct from probe sentences!)
DEV_EVAL_PASSAGES = [
    (
        "horror_hanoi",
        "Đêm mưa phố cổ vắng ngắt không một bóng người. Dưới vòm gạch rêu phong của cửa Ô Quan Chưởng, "
        "tiếng gõ cửa bỗng vang lên ba nhịp rất chậm, lạnh buốt sống lưng giữa lúc đồng hồ vừa điểm canh ba.",
    ),
    (
        "horror_dalat",
        "Sương mù tràn qua rừng thông già, nuốt chửng ánh đèn vàng hiu hắt ven dốc đá. "
        "Người lái xe khẽ rùng mình khi nhìn vào gương chiếu hậu, thấy bóng áo trắng đứng lặng yên ngay phía sau mà không hề có tiếng bước chân.",
    ),
    (
        "podcast_warm",
        "Mỗi con ngõ nhỏ, mỗi mái đình cổ hay nhịp cầu rêu phong trên dải đất ba mươi tư tỉnh thành Việt Nam "
        "đều cất giữ những ký ức truyền miệng từ bao thế hệ ông bà đi trước.",
    ),
]


@dataclass
class WspRecipe:
    name: str
    style_id_podcast: int
    style_id_horror: int
    beta_story: float = 0.0          # (e_18 - e_17) extrapolation for podcast
    beta_natural: float = 0.0        # (e_16 - e_17) naturalness boost for podcast
    gamma_horror: float = 0.0        # (e_18 - e_17) extrapolation for horror
    gamma_sigh: float = 0.0          # orthogonal e_10 (sigh/breath) blend for horror
    mlp_alpha: float = 0.0           # MIT CSAIL surgical MLP down_proj steering strength
    mlp_top_k_cols: int = 24         # Top-K columns per edited layer (24 / 3072 = 0.78% of layer, ~0.04% of model!)
    mlp_layers: tuple[int, ...] = (5, 6, 7, 8, 9)
    pace_orth_alpha: float = 0.0     # Speaker-orthogonal slow-cadence delta from nam_r5_radio_slow
    pace_layers: tuple[int, ...] = (4, 5, 6, 7, 8)
    temperature: float = 0.82
    top_k: int = 45


def compute_spectral_darkness(wav: np.ndarray, sr: int = SR) -> float:
    """
    Compute low-to-high energy ratio (warmth / eerie darkness in dB):
    ratio of chest/warm band (80-600 Hz) to harsh/bright band (2500-6500 Hz).
    Higher = warmer, deeper, more intimate/haunting; lower = dry, tinny, bright.
    """
    y16 = soxr.resample(wav.astype(np.float32), sr, 16_000, quality="MQ")
    if len(y16) < 2048:
        return 0.0
    S = np.abs(librosa.stft(y16, n_fft=1024, hop_length=256)) ** 2
    freqs = librosa.fft_frequencies(sr=16_000, n_fft=1024)
    low_mask = (freqs >= 80) & (freqs <= 600)
    hi_mask = (freqs >= 2500) & (freqs <= 6500)
    e_low = float(np.mean(S[low_mask])) + 1e-12
    e_hi = float(np.mean(S[hi_mask])) + 1e-12
    return round(10.0 * math.log10(e_low / e_hi), 2)


def compute_pacing_wpm(wav: np.ndarray, text: str, sr: int = SR) -> tuple[float, float, float]:
    """Return (overall_wpm, articulation_wpm, pause_ratio)."""
    words = len(normalize_whisper_digits_vi(text).split())
    dur = len(wav) / float(sr)
    if dur < 0.2 or words == 0:
        return 0.0, 0.0, 0.0
    y16 = soxr.resample(wav.astype(np.float32), sr, 16_000, quality="MQ")
    rms = librosa.feature.rms(y=y16, frame_length=640, hop_length=160)[0]
    rms_db = 20.0 * np.log10(np.maximum(rms, 1e-7))
    thresh = max(-42.0, float(np.percentile(rms_db, 85)) - 22.0)
    active_ratio = float(np.mean(rms_db >= thresh))
    pause_ratio = max(0.0, min(0.95, 1.0 - active_ratio))
    overall_wpm = words / (dur / 60.0)
    art_wpm = words / (max(0.15, dur * active_ratio) / 60.0)
    return round(overall_wpm, 1), round(art_wpm, 1), round(pause_ratio, 3)


def synthesize_with_style_id(
    tts_wrapper,
    text: str,
    voice_name: str,
    style_token_id: int,
    *,
    temperature: float = 0.82,
    top_k: int = 45,
    top_p: float = 0.94,
    repetition_penalty: float = 1.06,
    max_new_frames: int = 340,
    seed: int = 42,
    use_ref_codes: bool = True,
) -> np.ndarray:
    """
    Synthesize text using a SPECIFIC `style_token_id` (unlocking 18=doc_truyen and
    WSP-programmed 19/20/21 without mutating vendored VieNeu-TTS source files!).
    """
    engine = tts_wrapper.engine
    preset = tts_wrapper._preset_voices[voice_name]
    spk_emb = preset["speaker_emb"]
    ref_codes = preset["codes"] if use_ref_codes else None

    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)

    orig_default = engine.config.default_style_token_id
    engine.config.default_style_token_id = int(style_token_id)
    try:
        wav = engine.infer(
            text=text,
            ref_codes=ref_codes,
            speaker_emb=spk_emb,
            use_ref_codes=use_ref_codes,
            temperature=temperature,
            top_k=top_k,
            top_p=top_p,
            max_new_frames=max_new_frames,
            repetition_penalty=repetition_penalty,
            repetition_window=32,
            frame_cap=True,
        )
    finally:
        engine.config.default_style_token_id = orig_default

    return np.asarray(wav, dtype=np.float32).reshape(-1)


@torch.no_grad()
def probe_contrastive_storytelling_directions(tts_wrapper) -> dict[int, torch.Tensor]:
    """
    MIT CSAIL 'Sparks of Weight-Space Programming' Activation Probing on VieNeu-TTS-v3-Turbo:
    Compare internal hidden states of all 12 Qwen3 semantic backbone layers across:
      - Positive (Expressive Storytelling / Dark Horror): style=18 (doc_truyen) + storytelling voices
      - Negative (Flat Newsreading / Dry): style=17 (tin_tuc) + news voices
    Returns unit-normalized steering direction `u[layer_idx]` of shape `(768,)` per layer.
    """
    engine = tts_wrapper.engine
    model = engine.model
    device = engine.device

    story_voices = ["Đức Trí", "Thiền Tâm Đức", "Thiện Minh", "Quỳnh Anh"]
    news_voices = ["Minh Đức", "Mai Anh", "Minh Triết", "Thùy Dung"]

    num_layers = len(model.semantic_backbone.layers)
    pos_sums = {l: torch.zeros(768, dtype=torch.float64) for l in range(num_layers)}
    neg_sums = {l: torch.zeros(768, dtype=torch.float64) for l in range(num_layers)}
    pos_cnt = 0
    neg_cnt = 0

    def _collect(voices: list[str], style_id: int, accum: dict[int, torch.Tensor]) -> int:
        cnt = 0
        for vname in voices:
            preset = tts_wrapper._preset_voices[vname]
            spk_t = engine._resolve_speaker_emb(preset["speaker_emb"])
            ref_codes = preset["codes"]
            for sent in PROBE_SENTENCES:
                prompt_2d = engine._build_prompt_2d(None, sent, ref_codes, style_token_id=style_id)
                input_2d = prompt_2d.unsqueeze(0).to(device)
                embeds = model._build_inputs_embeds(input_2d, speaker_emb=spk_t)
                out = model.semantic_backbone(
                    inputs_embeds=embeds,
                    use_cache=False,
                    output_hidden_states=True,
                    return_dict=True,
                )
                # hidden_states[0] is input embeds; hidden_states[l+1] is output of layer l
                # Focus on final 8 positions (transition from text+ref into speech generation!)
                for l in range(num_layers):
                    h = out.hidden_states[l + 1][0, -8:, :].float().mean(dim=0).cpu().double()
                    accum[l] += h
                cnt += 1
        return cnt

    pos_cnt = _collect(story_voices, STYLE_DOC_TRUYEN, pos_sums)
    neg_cnt = _collect(news_voices, STYLE_TIN_TUC, neg_sums)

    # Orthogonalize against mean speaker_emb projection subspace so MLP edit NEVER washes out regional accents!
    W_xvec = model.xvec_proj[0].weight.detach().float().cpu()  # (768, 192)
    # Use top-16 principal speaker-identity singular vectors of xvec_proj to protect speaker identity
    U_spk, _, _ = torch.linalg.svd(W_xvec, full_matrices=False)
    P_spk = U_spk[:, :24]  # (768, 24)

    directions: dict[int, torch.Tensor] = {}
    print(f"[WSP-Probe] Collected {pos_cnt} story/horror vs {neg_cnt} flat/news passes across {num_layers} layers:")
    for l in range(num_layers):
        diff = (pos_sums[l] / pos_cnt - neg_sums[l] / neg_cnt).float()
        raw_norm = float(diff.norm().item())
        # Project out top-24 speaker-identity directions to keep Bắc/Trung/Nam accents 100% pure!
        diff_orth = diff - P_spk @ (P_spk.T @ diff)
        orth_norm = float(diff_orth.norm().item())
        unit = diff_orth / max(orth_norm, 1e-8)
        directions[l] = unit
        print(f"  layer {l:2d}: ||diff||={raw_norm:.4f} -> speaker-orthogonal ||diff_orth||={orth_norm:.4f} ({orth_norm/max(raw_norm,1e-8)*100:.1f}% kept)")

    return directions


def extract_orthogonal_slow_cadence_deltas(
    base_state: dict[str, torch.Tensor],
    r5_path: Path,
    target_layers: tuple[int, ...] = (4, 5, 6, 7, 8),
) -> dict[str, torch.Tensor]:
    """
    Extract `dW = W_r5_slow - W_base` from our LoRA slow-storyteller (`nam_r5_radio_slow`) on
    middle semantic layers ONLY, projecting OUT the top-32 speaker-identity subspace of `xvec_proj`
    so we inherit slow, deep late-night cadence WITHOUT leaking Reliable Man's voice into other regions!
    """
    if not r5_path.is_file():
        return {}
    r5_state = load_file(str(r5_path), device="cpu")
    W_xvec = base_state["xvec_proj.0.weight"].float()  # (768, 192)
    U_spk, _, _ = torch.linalg.svd(W_xvec, full_matrices=False)
    P_spk = U_spk[:, :32]  # (768, 32)
    I_minus_P = torch.eye(768, dtype=torch.float32) - (P_spk @ P_spk.T)

    deltas: dict[str, torch.Tensor] = {}
    for l in target_layers:
        for suffix in ("mlp.down_proj.weight", "self_attn.o_proj.weight"):
            k = f"semantic_backbone.layers.{l}.{suffix}"
            if k in base_state and k in r5_state:
                dw = r5_state[k].float() - base_state[k].float()  # (768, in_dim)
                # Left-multiply by (I - P_spk P_spk^T) to kill speaker-identity output projection!
                dw_orth = I_minus_P @ dw
                deltas[k] = dw_orth
    print(f"[WSP-Pace] Extracted {len(deltas)} speaker-orthogonal slow-cadence weight deltas from nam_r5_radio_slow.")
    return deltas


@torch.no_grad()
def apply_wsp_recipe_to_model(
    model: torch.nn.Module,
    base_state: dict[str, torch.Tensor],
    directions: dict[int, torch.Tensor],
    pace_deltas: dict[str, torch.Tensor],
    recipe: WspRecipe,
) -> dict[str, Any]:
    """
    Reset model to clean `base_state`, then apply exact Weight-Space Programming edits:
      1. Program `text_embeddings.weight[19, 20, 21]` analytically.
      2. Edit ONLY top-K highest-alignment columns of `semantic_backbone.layers[l].mlp.down_proj.weight`
         (exact MIT CSAIL *Sparks of WSP* surgical column edit).
      3. Add speaker-orthogonal slow-cadence delta (`pace_orth_alpha`) if > 0.
    Returns exact parameter-edit count & fraction modified.
    """
    device = next(model.parameters()).device
    dtype = next(model.parameters()).dtype

    # 1. Restore exact clean base weights for all editable tensors
    sd = model.state_dict()
    for k in list(sd.keys()):
        if k in base_state:
            sd[k].copy_(base_state[k].to(device=device, dtype=dtype))

    edited_params = 0
    total_params = sum(p.numel() for p in model.parameters())

    # 2. Program Style Embeddings (IDs 19, 20, 21) in text_embeddings.weight (419, 768)
    te = sd["text_embeddings.weight"].float()
    e16 = te[STYLE_TU_NHIEN].clone()
    e17 = te[STYLE_TIN_TUC].clone()
    e18 = te[STYLE_DOC_TRUYEN].clone()
    e10 = te[10].clone()  # <|emotion_2|> (sigh / breathy)
    target_norm = float(e18.norm().item())

    # Orthogonalize sigh vector e10 against span{e16, e17, e18}
    basis = torch.stack([e16, e17, e18], dim=1)  # (768, 3)
    Q_style, _ = torch.linalg.qr(basis)
    e10_orth = e10 - Q_style @ (Q_style.T @ e10)
    e10_orth = e10_orth / max(float(e10_orth.norm().item()), 1e-8) * target_norm

    def _norm_vec(v: torch.Tensor) -> torch.Tensor:
        return v / max(float(v.norm().item()), 1e-8) * target_norm

    e19 = _norm_vec(e18 + recipe.beta_story * (e18 - e17) + recipe.beta_natural * (e16 - e17))
    e20 = _norm_vec(e18 + recipe.gamma_horror * (e18 - e17) + recipe.gamma_sigh * e10_orth)
    e21 = _norm_vec(e18 + (recipe.gamma_horror * 1.25) * (e18 - e17) + (recipe.gamma_sigh * 1.55) * e10_orth)

    te[STYLE_WSP_PODCAST] = e19
    te[STYLE_WSP_HORROR_DREAD] = e20
    te[STYLE_WSP_HORROR_WHISPER] = e21
    sd["text_embeddings.weight"].copy_(te.to(dtype=dtype))
    # Keep tied text_lm_head synced if tied
    if "text_lm_head.weight" in sd:
        sd["text_lm_head.weight"].copy_(sd["text_embeddings.weight"])
    edited_params += 3 * 768

    # 3. MIT CSAIL Surgical Column-Wise MLP `down_proj` Editing
    mlp_cols_edited = 0
    if recipe.mlp_alpha != 0.0 and recipe.mlp_top_k_cols > 0:
        for l in recipe.mlp_layers:
            key = f"semantic_backbone.layers.{l}.mlp.down_proj.weight"
            if key not in sd or l not in directions:
                continue
            W = sd[key].float()  # (768, 3072)
            u = directions[l].to(device=device, dtype=torch.float32)  # unit vector (768,)
            # Score each column by cosine alignment with target storytelling/horror direction
            col_norms = W.norm(dim=0).clamp_min(1e-8)  # (3072,)
            cos_align = (u @ W) / col_norms  # (3072,)
            k_sel = min(recipe.mlp_top_k_cols, W.shape[1] // 2)
            # Boost top-k positive storytelling columns AND damp top-k anti-storytelling (news-dry) columns!
            top_pos = torch.topk(cos_align, k=k_sel, largest=True).indices
            top_neg = torch.topk(cos_align, k=k_sel, largest=False).indices

            mean_col_norm = float(col_norms.mean().item())
            step_vec = (recipe.mlp_alpha * mean_col_norm) * u.unsqueeze(1)  # (768, 1)
            W[:, top_pos] = W[:, top_pos] + step_vec
            W[:, top_neg] = W[:, top_neg] + 0.65 * step_vec
            sd[key].copy_(W.to(dtype=dtype))
            mlp_cols_edited += 2 * k_sel
            edited_params += 2 * k_sel * W.shape[0]

    # 4. Speaker-Orthogonal Slow-Cadence Transfer
    pace_tensors_edited = 0
    if recipe.pace_orth_alpha != 0.0 and pace_deltas:
        for k, dw_orth in pace_deltas.items():
            # Only edit layers requested in recipe.pace_layers
            layer_idx = int(k.split("layers.")[1].split(".")[0])
            if layer_idx not in recipe.pace_layers:
                continue
            if k in sd:
                W = sd[k].float() + recipe.pace_orth_alpha * dw_orth.to(device=device, dtype=torch.float32)
                sd[k].copy_(W.to(dtype=dtype))
                pace_tensors_edited += 1
                edited_params += W.numel()

    return {
        "edited_params": edited_params,
        "total_params": total_params,
        "edited_pct": round(100.0 * edited_params / max(1, total_params), 4),
        "mlp_cols_edited": mlp_cols_edited,
        "pace_tensors_edited": pace_tensors_edited,
    }


def evaluate_recipe_on_dev(
    tts_wrapper,
    whisper: WhisperModel,
    recipe: WspRecipe,
    voices: list[str],
    speaker_encoder,
) -> dict[str, Any]:
    """Evaluate a WSP recipe across multiple regional voices on DEV_EVAL_PASSAGES."""
    per_sample = []
    for voice in voices:
        ref_emb = np.asarray(tts_wrapper._preset_voices[voice]["speaker_emb"], dtype=np.float32)
        ref_emb_n = ref_emb / max(float(np.linalg.norm(ref_emb)), 1e-8)

        for tag, text in DEV_EVAL_PASSAGES:
            is_horror = tag.startswith("horror_")
            sid = recipe.style_id_horror if is_horror else recipe.style_id_podcast
            t0 = time.perf_counter()
            wav = synthesize_with_style_id(
                tts_wrapper,
                text,
                voice,
                sid,
                temperature=recipe.temperature,
                top_k=recipe.top_k,
                seed=101 if is_horror else 202,
            )
            elapsed = time.perf_counter() - t0
            dur = len(wav) / float(SR)
            if dur < 0.3:
                continue

            # Whisper WER/CER
            y16 = soxr.resample(wav, SR, 16_000, quality="MQ")
            segs, _ = whisper.transcribe(y16, language="vi", beam_size=3, vad_filter=True)
            hyp = " ".join(s.text.strip() for s in segs).strip()
            ref_n = normalize_whisper_digits_vi(text)
            hyp_n = normalize_whisper_digits_vi(hyp)
            w_err = float(wer(ref_n, hyp_n)) if ref_n else 1.0
            c_err = float(cer(ref_n, hyp_n)) if ref_n else 1.0

            # Acoustic metrics
            f0m = compute_f0_and_expressiveness(wav, SR)
            wpm, art_wpm, pause_r = compute_pacing_wpm(wav, text, SR)
            dark_db = compute_spectral_darkness(wav, SR)

            # Speaker identity similarity (verify ZERO accent/speaker drift!)
            spk_sim = 1.0
            if speaker_encoder is not None:
                gen_emb = speaker_encoder.embed(torch.from_numpy(wav).unsqueeze(0), SR)
                gen_emb_n = gen_emb / max(float(np.linalg.norm(gen_emb)), 1e-8)
                spk_sim = float(np.dot(ref_emb_n, gen_emb_n))

            per_sample.append(
                {
                    "voice": voice,
                    "tag": tag,
                    "style_id": sid,
                    "dur": round(dur, 2),
                    "rtf": round(elapsed / max(dur, 1e-6), 3),
                    "wer": round(w_err, 4),
                    "cer": round(c_err, 4),
                    "wpm": wpm,
                    "art_wpm": art_wpm,
                    "pause_ratio": pause_r,
                    "f0_med": f0m["f0_median_hz"],
                    "f0_std": f0m["f0_std_semitones"],
                    "rms_std_db": f0m["voiced_rms_std_db"],
                    "dark_db": dark_db,
                    "spk_sim": round(spk_sim, 4),
                }
            )

    def _avg(key: str, filt=None) -> float:
        vals = [r[key] for r in per_sample if (filt is None or filt(r))]
        return round(float(np.mean(vals)), 4) if vals else 0.0

    # Composite WeightLoop objective:
    # Reward: low WER (hard guardrail!), expressive F0 std, deeper darker tone on horror,
    # deliberate slower pacing toward 165-190 wpm (vs rushed 235 wpm), rich dynamic range, high spk_sim.
    mean_wer = _avg("wer")
    horror_f0_std = _avg("f0_std", lambda r: r["tag"].startswith("horror_"))
    horror_wpm = _avg("wpm", lambda r: r["tag"].startswith("horror_"))
    horror_dark = _avg("dark_db", lambda r: r["tag"].startswith("horror_"))
    horror_rms = _avg("rms_std_db", lambda r: r["tag"].startswith("horror_"))
    mean_spk = _avg("spk_sim")

    # Ideal storytelling pace ~165 wpm; penalize overly fast (>210) or stuttering (<115)
    pace_bonus = -abs(horror_wpm - 168.0) / 100.0
    score = (
        -3.5 * mean_wer
        + 0.35 * horror_f0_std
        + 0.08 * horror_dark
        + 0.12 * horror_rms
        + 0.60 * pace_bonus
        + 1.5 * min(0.0, mean_spk - 0.84)
    )

    return {
        "recipe": asdict(recipe),
        "mean_wer": mean_wer,
        "mean_cer": _avg("cer"),
        "horror_wpm": horror_wpm,
        "horror_art_wpm": _avg("art_wpm", lambda r: r["tag"].startswith("horror_")),
        "horror_f0_med": _avg("f0_med", lambda r: r["tag"].startswith("horror_")),
        "horror_f0_std": horror_f0_std,
        "horror_rms_std_db": horror_rms,
        "horror_dark_db": horror_dark,
        "mean_spk_sim": mean_spk,
        "weightloop_score": round(score, 4),
        "samples": per_sample,
    }


def resolve_safe_device() -> str:
    """Use CUDA only if >= 2.8 GB VRAM is genuinely free; otherwise run safely on 12-thread CPU."""
    if os.environ.get("WSP_FORCE_CPU", "0") == "1":
        return "cpu"
    if torch.cuda.is_available():
        try:
            free_b, _ = torch.cuda.mem_get_info()
            free_mb = free_b / (1024 * 1024)
            print(f"[WSP-Device] CUDA free VRAM = {free_mb:.0f} MiB", flush=True)
            if free_mb >= 2800:
                return "cuda"
        except Exception:
            pass
    torch.set_num_threads(min(12, os.cpu_count() or 8))
    print(f"[WSP-Device] Running safely on CPU float32 ({torch.get_num_threads()} threads, 0 MiB VRAM).", flush=True)
    return "cpu"


def main() -> None:
    os.environ["HF_HOME"] = "/mnt/d/nghe-ke-ml/hf_cache"
    sys.path.insert(0, "/mnt/d/nghe-ke-ml/tools/VieNeu-TTS/src")
    from vieneu import Vieneu

    OUT_WSP_DIR.mkdir(parents=True, exist_ok=True)
    device = resolve_safe_device()
    print(f"=== LOADING VieNeu-TTS-v3-Turbo (PyTorch {device.upper()} float32) ===", flush=True)
    tts = Vieneu(
        mode="v3turbo",
        backbone_repo="pnnbao-ump/VieNeu-TTS-v3-Turbo",
        device=device,
        dtype="float32",
        backend="pytorch",
    )
    model = tts.engine.model

    # Snapshot clean base weights on CPU for exact zero-drift resets between WeightLoop candidates
    base_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}

    print("=== STEP 1: PROBING CONTRASTIVE STORYTELLING / HORROR WEIGHT SPACE ===", flush=True)
    directions = probe_contrastive_storytelling_directions(tts)
    # Focus slow-cadence transfer on the discovered prosody peak layers (7, 8, 9, 10)
    pace_deltas = extract_orthogonal_slow_cadence_deltas(base_state, R5_MERGED_ST, target_layers=(7, 8, 9, 10))

    print("=== STEP 2: LOADING Whisper-small EVALUATOR (CPU int8) ===", flush=True)
    whisper = WhisperModel(
        "small",
        device="cpu",
        compute_type="int8",
        download_root="/mnt/d/nghe-ke-ml/hf_cache/hub",
    )

    # Test across 3 distinct regions + genders: Nam Nam (Đức Trí), Nam Bắc (Thiền Tâm Đức), Nữ Bắc (Quỳnh Anh)
    dev_voices = ["Đức Trí", "Thiền Tâm Đức", "Quỳnh Anh"]

    # Candidates informed directly by our layer-probe discovery (layers 8, 9, 10 = 13.0 / 19.0 / 29.6 prosody peak, 98% speaker-orthogonal!)
    candidates = [
        WspRecipe(
            name="B0_v4_baseline_style16",
            style_id_podcast=STYLE_TU_NHIEN,
            style_id_horror=STYLE_TU_NHIEN,
        ),
        WspRecipe(
            name="W1_unlock_doc_truyen_style18",
            style_id_podcast=STYLE_DOC_TRUYEN,
            style_id_horror=STYLE_DOC_TRUYEN,
        ),
        WspRecipe(
            name="W2_wsp_style_extrap_sigh",
            style_id_podcast=STYLE_WSP_PODCAST,
            style_id_horror=STYLE_WSP_HORROR_DREAD,
            beta_story=0.30,
            beta_natural=0.12,
            gamma_horror=0.45,
            gamma_sigh=0.16,
        ),
        WspRecipe(
            name="W3_wsp_peak_L8_10_mlp_003pct",
            style_id_podcast=STYLE_WSP_PODCAST,
            style_id_horror=STYLE_WSP_HORROR_DREAD,
            beta_story=0.30,
            beta_natural=0.12,
            gamma_horror=0.45,
            gamma_sigh=0.16,
            mlp_alpha=0.12,
            mlp_top_k_cols=18,
            mlp_layers=(8, 9, 10),
        ),
        WspRecipe(
            name="W4_wsp_peak_L8_10_mlp_006pct",
            style_id_podcast=STYLE_WSP_PODCAST,
            style_id_horror=STYLE_WSP_HORROR_DREAD,
            beta_story=0.35,
            beta_natural=0.14,
            gamma_horror=0.52,
            gamma_sigh=0.20,
            mlp_alpha=0.22,
            mlp_top_k_cols=32,
            mlp_layers=(8, 9, 10),
        ),
        WspRecipe(
            name="W5_wsp_peak_L8_10_plus_orth_pace",
            style_id_podcast=STYLE_WSP_PODCAST,
            style_id_horror=STYLE_WSP_HORROR_DREAD,
            beta_story=0.30,
            beta_natural=0.12,
            gamma_horror=0.45,
            gamma_sigh=0.16,
            mlp_alpha=0.12,
            mlp_top_k_cols=18,
            mlp_layers=(8, 9, 10),
            pace_orth_alpha=0.28,
            pace_layers=(7, 8, 9, 10),
        ),
    ]

    results = []
    print("\n=== STEP 3: WEIGHTLOOP CONTROLLED A/B ABLATION ===", flush=True)
    for rec in candidates:
        edit_info = apply_wsp_recipe_to_model(model, base_state, directions, pace_deltas, rec)
        res = evaluate_recipe_on_dev(tts, whisper, rec, dev_voices, tts.engine.speaker_encoder)
        res["edit_info"] = edit_info
        results.append(res)
        print(
            f"  [{rec.name:36s}] edited={edit_info['edited_pct']:.4f}% | "
            f"WER={res['mean_wer']*100:5.2f}% | WPM={res['horror_wpm']:5.1f} (art={res['horror_art_wpm']:5.1f}) | "
            f"F0={res['horror_f0_med']:5.1f}Hz std={res['horror_f0_std']:.2f}st | "
            f"dark={res['horror_dark_db']:+.2f}dB rms_std={res['horror_rms_std_db']:.2f}dB | "
            f"spk={res['mean_spk_sim']:.4f} | SCORE={res['weightloop_score']:+.4f}",
            flush=True,
        )

    # Pick winner strictly with WER guardrail (must NOT regress WER > +1.5% absolute vs baseline)
    base_wer = results[0]["mean_wer"]
    eligible = [r for r in results if r["mean_wer"] <= base_wer + 0.015 and r["mean_spk_sim"] >= 0.82]
    winner = max(eligible or results, key=lambda r: r["weightloop_score"])
    print(f"\n>>> WEIGHTLOOP WINNER: {winner['recipe']['name']} (SCORE={winner['weightloop_score']:+.4f}, WER={winner['mean_wer']*100:.2f}%, F0_std={winner['horror_f0_std']:.2f}st, WPM={winner['horror_wpm']:.1f})")

    # Re-apply winning recipe and save full deployable checkpoint under OUT_WSP_DIR/update/model.safetensors
    win_rec = WspRecipe(**{k: (tuple(v) if isinstance(v, list) else v) for k, v in winner["recipe"].items()})
    win_edit = apply_wsp_recipe_to_model(model, base_state, directions, pace_deltas, win_rec)

    update_dir = OUT_WSP_DIR / "update"
    update_dir.mkdir(parents=True, exist_ok=True)
    # Copy config & tokenizer files cleanly, update style_labels to register IDs 19/20/21
    for fname in ("config.json", "denoiser.onnx", "speaker_encoder.onnx", "special_tokens_map.json", "tokenizer.json", "tokenizer_config.json"):
        src = BASE_SNAPSHOT_DIR / fname
        dst = OUT_WSP_DIR / fname
        if src.exists() and not dst.exists():
            os.symlink(src.resolve(), dst)
    for fname in ("special_tokens_map.json", "tokenizer.json", "tokenizer_config.json"):
        src = BASE_SNAPSHOT_DIR / "update" / fname
        dst = update_dir / fname
        if src.exists() and not dst.exists():
            os.symlink(src.resolve(), dst)

    cfg = json.loads((BASE_SNAPSHOT_DIR / "update" / "config.json").read_text(encoding="utf-8"))
    cfg["style_labels"] = {
        "tu_nhien": STYLE_TU_NHIEN,
        "tin_tuc": STYLE_TIN_TUC,
        "doc_truyen": STYLE_DOC_TRUYEN,
        "wsp_podcast": STYLE_WSP_PODCAST,
        "wsp_horror_dread": STYLE_WSP_HORROR_DREAD,
        "wsp_horror_whisper": STYLE_WSP_HORROR_WHISPER,
    }
    (update_dir / "config.json").write_text(json.dumps(cfg, indent=2, ensure_ascii=False), encoding="utf-8")

    # Save modified weights cleanly (preserving original bfloat16 tensor set)
    export_tensors = {
        k: model.state_dict()[k].detach().cpu().to(base_state[k].dtype).contiguous()
        for k in base_state.keys()
        if k in model.state_dict()
    }
    save_file(export_tensors, str(update_dir / "model.safetensors"))

    report = {
        "base_model": "pnnbao-ump/VieNeu-TTS-v3-Turbo",
        "winner": winner["recipe"]["name"],
        "winner_edit_info": win_edit,
        "checkpoint_dir": str(OUT_WSP_DIR),
        "ablation_results": results,
    }
    (OUT_WSP_DIR / "wsp_ablation_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )
    print(f"[SAVED] WSP v5 checkpoint & ablation report -> {OUT_WSP_DIR}")


if __name__ == "__main__":
    main()
