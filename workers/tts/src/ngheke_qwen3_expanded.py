"""
Nghe Ke — Qwen3-TTS-12Hz-1.9B Horror & Late-Night Podcast Architectural Expansion (v8)

Architecturally expands `beyoru/Qwen3-TTS-12Hz-1.7B-Vi` WITHOUT degrading Vietnamese tones or
5-region zero-shot speaker cloning:
  1. Talker Depth Expansion (LLaMA-Pro Identity-Preserving Block Expansion):
     Inserts +4 brand-new `HorrorProsodyDecoderLayer` blocks into `talker.model.layers`
     (`28 -> 32` layers, re-indexed `0..31` for native `DynamicCache` compatibility), each with
     full 16-head RoPE Self-Attention + SwiGLU MLP + Style-FiLM Conditioning Gate, with
     `o_proj` and `down_proj` ZERO-INITIALIZED so Step 0 is mathematically identical to base!
  2. CodePredictor Depth Expansion (Acoustic Texture / Breathiness / Whisper):
     Inserts +2 brand-new `AcousticBreathDecoderLayer` blocks into `code_predictor.model.layers`
     (`5 -> 7` layers, re-indexed `0..6`), with `o_proj` and `down_proj` ZERO-INITIALIZED +
     Style-FiLM Conditioning Gate, trained directly on `codec_1..15` (fixing upstream double-shift!).
  3. Continuous Style Conditioning (`style_id` + tunable `style_alpha`):
     - `style_id=0`: neutral / base
     - `style_id=1`: `podcast_dem_khuya` (slow warm atmospheric late-night Vietnamese podcast)
     - `style_id=2`: `horror_ma_kinh_di` (spine-chilling slow ghost-story / horror cadence)
     - `style_id=3`: `thi_tham_rung_ron` (hushed intimate whispered suspense)
     Setting `style_alpha=0.0` recovers exact base model for instant scientific A/B comparison!
"""
from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any, Optional

import torch
import torch.nn as nn
import torch.nn.functional as F
from qwen_tts.core.models.modeling_qwen3_tts import (
    Qwen3TTSDecoderLayer,
    Qwen3TTSTalkerDecoderLayer,
)

STYLE_IDS: dict[str, int] = {
    "neutral": 0,
    "podcast_dem_khuya": 1,
    "horror_ma_kinh_di": 2,
    "thi_tham_rung_ron": 3,
}


class StyleStateHolder:
    """Shared lightweight context holding the active style embedding and inference scale."""

    def __init__(self, style_embed_module: nn.Embedding) -> None:
        self.style_embed_module = style_embed_module
        self.active_style_id: int = STYLE_IDS["horror_ma_kinh_di"]
        self.style_alpha: float = 1.0

    def get_style_vector(self, device: torch.device, dtype: torch.dtype) -> torch.Tensor:
        idx = torch.tensor([self.active_style_id], device=device, dtype=torch.long)
        return self.style_embed_module(idx).to(dtype=dtype)  # [1, style_dim]


class HorrorProsodyDecoderLayer(Qwen3TTSTalkerDecoderLayer):
    """
    Brand-new Talker Transformer layer inserted into `talker.model.layers` (28 -> 32 layers).
    Zero-initialized output projections (`o_proj`, `down_proj`) guarantee exact Step-0 identity
    with the frozen pretrained Vietnamese Qwen3-TTS backbone while providing full self-attention
    + SwiGLU capacity to learn slow horror/podcast pacing, dramatic micro-pauses, and pitch arcs.
    """

    def __init__(
        self,
        config: Any,
        layer_idx: int,
        style_holder: StyleStateHolder,
        style_dim: int = 64,
        intermediate_size_override: Optional[int] = None,
    ) -> None:
        layer_cfg = copy.deepcopy(config)
        if intermediate_size_override is not None:
            layer_cfg.intermediate_size = intermediate_size_override
        super().__init__(layer_cfg, layer_idx)
        self.style_holder = style_holder
        self.style_film = nn.Linear(style_dim, config.hidden_size * 2, bias=True)
        self.is_ngheke_added_layer = True

    @torch.no_grad()
    def init_identity_from(self, predecessor: Qwen3TTSTalkerDecoderLayer) -> None:
        # Copy layernorms & attention Q/K/V from predecessor for rich initial features
        self.input_layernorm.load_state_dict(predecessor.input_layernorm.state_dict())
        self.post_attention_layernorm.load_state_dict(predecessor.post_attention_layernorm.state_dict())
        self.self_attn.q_proj.load_state_dict(predecessor.self_attn.q_proj.state_dict())
        self.self_attn.k_proj.load_state_dict(predecessor.self_attn.k_proj.state_dict())
        self.self_attn.v_proj.load_state_dict(predecessor.self_attn.v_proj.state_dict())
        if hasattr(self.self_attn, "q_norm") and hasattr(predecessor.self_attn, "q_norm"):
            self.self_attn.q_norm.load_state_dict(predecessor.self_attn.q_norm.state_dict())
            self.self_attn.k_norm.load_state_dict(predecessor.self_attn.k_norm.state_dict())

        # If MLP intermediate size matches predecessor, copy gate_proj/up_proj; else keep scaled init
        if self.mlp.gate_proj.weight.shape == predecessor.mlp.gate_proj.weight.shape:
            self.mlp.gate_proj.load_state_dict(predecessor.mlp.gate_proj.state_dict())
            self.mlp.up_proj.load_state_dict(predecessor.mlp.up_proj.state_dict())
        else:
            # Slice top principal rows from predecessor for structured warm start
            d_int = self.mlp.gate_proj.weight.shape[0]
            self.mlp.gate_proj.weight.copy_(predecessor.mlp.gate_proj.weight[:d_int])
            self.mlp.up_proj.weight.copy_(predecessor.mlp.up_proj.weight[:d_int])

        # ZERO-INIT residual output projections + FiLM gate -> EXACT identity at Step 0!
        self.self_attn.o_proj.weight.zero_()
        self.mlp.down_proj.weight.zero_()
        nn.init.zeros_(self.style_film.weight)
        nn.init.zeros_(self.style_film.bias)

    def forward(
        self,
        hidden_states: torch.Tensor,
        attention_mask: Optional[torch.Tensor] = None,
        position_ids: Optional[torch.LongTensor] = None,
        past_key_values: Optional[Any] = None,
        output_attentions: Optional[bool] = False,
        use_cache: Optional[bool] = False,
        cache_position: Optional[torch.LongTensor] = None,
        position_embeddings: Optional[tuple[torch.Tensor, torch.Tensor]] = None,
        **kwargs: Any,
    ):
        alpha = float(self.style_holder.style_alpha)
        residual = hidden_states
        normed = self.input_layernorm(hidden_states)

        attn_out, self_attn_weights = self.self_attn(
            hidden_states=normed,
            attention_mask=attention_mask,
            position_ids=position_ids,
            past_key_values=past_key_values,
            output_attentions=output_attentions,
            use_cache=use_cache,
            cache_position=cache_position,
            position_embeddings=position_embeddings,
            **kwargs,
        )
        if alpha == 0.0:
            outputs = (residual,)
            if output_attentions:
                outputs += (self_attn_weights,)
            return outputs

        hidden_states = residual + alpha * attn_out

        residual2 = hidden_states
        mlp_in = self.post_attention_layernorm(hidden_states)
        style_vec = self.style_holder.get_style_vector(hidden_states.device, hidden_states.dtype)
        gamma, beta = self.style_film(style_vec).chunk(2, dim=-1)  # [1, D]
        mlp_in = mlp_in * (1.0 + gamma.unsqueeze(1)) + beta.unsqueeze(1)
        mlp_out = self.mlp(mlp_in)
        hidden_states = residual2 + alpha * mlp_out

        outputs = (hidden_states,)
        if output_attentions:
            outputs += (self_attn_weights,)
        return outputs


class AcousticBreathDecoderLayer(Qwen3TTSDecoderLayer):
    """
    Brand-new CodePredictor Transformer layer inserted into `code_predictor.model.layers` (5 -> 7).
    Shapes fine residual codebooks (`codec_1..15`) for warm, intimate, breathy late-night podcast
    vocal texture instead of dry studio news-anchor acoustics.
    """

    def __init__(
        self,
        config: Any,
        layer_idx: int,
        style_holder: StyleStateHolder,
        style_dim: int = 64,
    ) -> None:
        super().__init__(config, layer_idx)
        self.style_holder = style_holder
        self.style_film = nn.Linear(style_dim, config.hidden_size * 2, bias=True)
        self.is_ngheke_added_layer = True

    @torch.no_grad()
    def init_identity_from(self, predecessor: Qwen3TTSDecoderLayer) -> None:
        self.load_state_dict(predecessor.state_dict(), strict=False)
        self.self_attn.o_proj.weight.zero_()
        self.mlp.down_proj.weight.zero_()
        nn.init.zeros_(self.style_film.weight)
        nn.init.zeros_(self.style_film.bias)

    def forward(
        self,
        hidden_states: torch.Tensor,
        attention_mask: Optional[torch.Tensor] = None,
        position_ids: Optional[torch.LongTensor] = None,
        past_key_values: Optional[Any] = None,
        output_attentions: Optional[bool] = False,
        use_cache: Optional[bool] = False,
        cache_position: Optional[torch.LongTensor] = None,
        position_embeddings: Optional[tuple[torch.Tensor, torch.Tensor]] = None,
        **kwargs: Any,
    ):
        alpha = float(self.style_holder.style_alpha)
        residual = hidden_states
        normed = self.input_layernorm(hidden_states)

        attn_out, self_attn_weights = self.self_attn(
            hidden_states=normed,
            attention_mask=attention_mask,
            position_ids=position_ids,
            past_key_values=past_key_values,
            output_attentions=output_attentions,
            use_cache=use_cache,
            cache_position=cache_position,
            position_embeddings=position_embeddings,
            **kwargs,
        )
        if alpha == 0.0:
            outputs = (residual,)
            if output_attentions:
                outputs += (self_attn_weights,)
            return outputs

        hidden_states = residual + alpha * attn_out

        residual2 = hidden_states
        mlp_in = self.post_attention_layernorm(hidden_states)
        style_vec = self.style_holder.get_style_vector(hidden_states.device, hidden_states.dtype)
        gamma, beta = self.style_film(style_vec).chunk(2, dim=-1)
        mlp_in = mlp_in * (1.0 + gamma.unsqueeze(1)) + beta.unsqueeze(1)
        mlp_out = self.mlp(mlp_in)
        hidden_states = residual2 + alpha * mlp_out

        outputs = (hidden_states,)
        if output_attentions:
            outputs += (self_attn_weights,)
        return outputs


def expand_qwen3_tts_for_horror(
    tts_model: Any,
    talker_insert_after: tuple[int, ...] = (6, 13, 20, 27),
    code_pred_insert_after: tuple[int, ...] = (2, 4),
    talker_mlp_intermediate: Optional[int] = 3072,
    style_dim: int = 64,
    freeze_base: bool = True,
) -> dict[str, Any]:
    """
    Expands `tts_model.model` in-place:
      - Talker: 28 -> 28 + len(talker_insert_after) layers
      - CodePredictor: 5 -> 5 + len(code_pred_insert_after) layers
      - Adds shared `ngheke_style_embed` (`nn.Embedding(len(STYLE_IDS), style_dim)`)
    Returns summary metadata dict and attaches `tts_model.model.ngheke_expansion`.
    """
    core = tts_model.model
    talker = core.talker
    cp = talker.code_predictor
    device = next(talker.parameters()).device
    dtype = next(talker.parameters()).dtype

    base_params = sum(p.numel() for p in core.parameters())

    if freeze_base:
        for p in core.parameters():
            p.requires_grad_(False)

    # Create shared style embedding table initialized with small orthogonal/normal features
    style_embed = nn.Embedding(len(STYLE_IDS), style_dim).to(device=device, dtype=dtype)
    with torch.no_grad():
        nn.init.normal_(style_embed.weight, mean=0.0, std=0.25)
        style_embed.weight[0].zero_()  # neutral style = zero vector
    talker.ngheke_style_embed = style_embed
    holder = StyleStateHolder(style_embed)

    # 1. Expand Talker layers (28 -> 32)
    orig_talker_layers = list(talker.model.layers)
    new_talker_total = len(orig_talker_layers) + sum(1 for i in range(len(orig_talker_layers)) if i in talker_insert_after)
    talker.config.num_hidden_layers = new_talker_total
    if hasattr(talker.config, "layer_types") and isinstance(talker.config.layer_types, list):
        talker.config.layer_types = ["full_attention"] * new_talker_total
    new_talker_layers: list[nn.Module] = []
    added_talker_indices: list[int] = []
    for orig_idx, layer in enumerate(orig_talker_layers):
        cur_idx = len(new_talker_layers)
        layer.self_attn.layer_idx = cur_idx
        new_talker_layers.append(layer)
        if orig_idx in talker_insert_after:
            add_idx = len(new_talker_layers)
            added = HorrorProsodyDecoderLayer(
                config=talker.config,
                layer_idx=add_idx,
                style_holder=holder,
                style_dim=style_dim,
                intermediate_size_override=talker_mlp_intermediate,
            ).to(device=device, dtype=dtype)
            added.init_identity_from(layer)
            for p in added.parameters():
                p.requires_grad_(True)
            new_talker_layers.append(added)
            added_talker_indices.append(add_idx)

    talker.model.layers = nn.ModuleList(new_talker_layers)

    # 2. Expand CodePredictor layers (5 -> 7)
    orig_cp_layers = list(cp.model.layers)
    new_cp_total = len(orig_cp_layers) + sum(1 for i in range(len(orig_cp_layers)) if i in code_pred_insert_after)
    cp.config.num_hidden_layers = new_cp_total
    if hasattr(cp.config, "layer_types") and isinstance(cp.config.layer_types, list):
        cp.config.layer_types = ["full_attention"] * new_cp_total
    new_cp_layers: list[nn.Module] = []
    added_cp_indices: list[int] = []
    for orig_idx, layer in enumerate(orig_cp_layers):
        cur_idx = len(new_cp_layers)
        layer.self_attn.layer_idx = cur_idx
        new_cp_layers.append(layer)
        if orig_idx in code_pred_insert_after:
            add_idx = len(new_cp_layers)
            added = AcousticBreathDecoderLayer(
                config=cp.config,
                layer_idx=add_idx,
                style_holder=holder,
                style_dim=style_dim,
            ).to(device=device, dtype=dtype)
            added.init_identity_from(layer)
            for p in added.parameters():
                p.requires_grad_(True)
            new_cp_layers.append(added)
            added_cp_indices.append(add_idx)

    cp.model.layers = nn.ModuleList(new_cp_layers)

    style_embed.weight.requires_grad_(True)

    total_params = sum(p.numel() for p in core.parameters())
    trainable_params = sum(p.numel() for p in core.parameters() if p.requires_grad)

    meta = {
        "talker_insert_after": list(talker_insert_after),
        "code_pred_insert_after": list(code_pred_insert_after),
        "talker_mlp_intermediate": talker_mlp_intermediate,
        "style_dim": style_dim,
        "added_talker_indices": added_talker_indices,
        "added_cp_indices": added_cp_indices,
        "talker_layers_total": len(new_talker_layers),
        "cp_layers_total": len(new_cp_layers),
        "base_params": base_params,
        "added_trainable_params": trainable_params,
        "total_params": total_params,
    }
    core.ngheke_style_holder = holder
    core.ngheke_expansion_meta = meta
    return meta


def set_horror_style(tts_model: Any, style_name: str = "horror_ma_kinh_di", alpha: float = 1.0) -> None:
    holder: StyleStateHolder = tts_model.model.ngheke_style_holder
    holder.active_style_id = STYLE_IDS[style_name]
    holder.style_alpha = float(alpha)


def forward_code_predictor_fixed_loss(
    talker: Any,
    codec_ids: torch.Tensor,
    talker_hidden_states: torch.Tensor,
) -> torch.Tensor:
    """
    Computes exact CodePredictor cross-entropy loss across codebooks 1..15 WITHOUT the upstream
    `ForCausalLMLoss` off-by-one double-shift bug!
      - Position 0: `talker_hidden_states`
      - Position 1: `embed_0(codec_0)` -> `lm_head[0]` predicts `codec_1`
      - ...
      - Position 15: `embed_14(codec_14)` -> `lm_head[14]` predicts `codec_15`
    Args:
      codec_ids: [N, 16] LongTensor
      talker_hidden_states: [N, 2048] bfloat16/float Tensor
    """
    cp = talker.code_predictor
    sub_embeds = [talker_hidden_states.unsqueeze(1)]
    for i in range(talker.config.num_code_groups - 1):
        if i == 0:
            sub_embeds.append(talker.get_input_embeddings()(codec_ids[:, :1]))
        else:
            sub_embeds.append(cp.get_input_embeddings()[i - 1](codec_ids[:, i : i + 1]))
    sub_embeds_t = torch.cat(sub_embeds, dim=1)  # [N, 16, 2048]
    projected = cp.small_to_mtp_projection(sub_embeds_t)  # [N, 16, 1024]
    out = cp.model(inputs_embeds=projected, use_cache=False)
    h = out.last_hidden_state  # [N, 16, 1024]
    logits = torch.stack(
        [cp.lm_head[i - 1](h[:, i]) for i in range(1, talker.config.num_code_groups)],
        dim=1,
    )  # [N, 15, vocab_size]
    targets = codec_ids[:, 1:].contiguous()  # [N, 15]
    return F.cross_entropy(logits.float().reshape(-1, logits.shape[-1]), targets.reshape(-1))


def save_expanded_checkpoint(tts_model: Any, out_dir: str | Path, extra_metrics: Optional[dict[str, Any]] = None) -> Path:
    out_p = Path(out_dir)
    out_p.mkdir(parents=True, exist_ok=True)
    core = tts_model.model
    meta = dict(core.ngheke_expansion_meta)
    if extra_metrics:
        meta["metrics"] = extra_metrics

    state: dict[str, torch.Tensor] = {
        "talker.ngheke_style_embed.weight": core.talker.ngheke_style_embed.weight.detach().cpu(),
    }
    for idx in meta["added_talker_indices"]:
        layer = core.talker.model.layers[idx]
        for k, v in layer.state_dict().items():
            state[f"talker.model.layers.{idx}.{k}"] = v.detach().cpu()
    for idx in meta["added_cp_indices"]:
        layer = core.talker.code_predictor.model.layers[idx]
        for k, v in layer.state_dict().items():
            state[f"talker.code_predictor.model.layers.{idx}.{k}"] = v.detach().cpu()

    torch.save(state, out_p / "ngheke_expanded_layers.pt")
    (out_p / "expansion_config.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False), encoding="utf-8")
    return out_p


def load_expanded_checkpoint(tts_model: Any, ckpt_dir: str | Path) -> dict[str, Any]:
    ckpt_p = Path(ckpt_dir)
    meta = json.loads((ckpt_p / "expansion_config.json").read_text(encoding="utf-8"))
    expand_qwen3_tts_for_horror(
        tts_model,
        talker_insert_after=tuple(meta["talker_insert_after"]),
        code_pred_insert_after=tuple(meta["code_pred_insert_after"]),
        talker_mlp_intermediate=meta["talker_mlp_intermediate"],
        style_dim=int(meta["style_dim"]),
        freeze_base=True,
    )
    state = torch.load(ckpt_p / "ngheke_expanded_layers.pt", map_location="cpu", weights_only=True)
    core = tts_model.model
    device = next(core.talker.parameters()).device
    dtype = next(core.talker.parameters()).dtype

    with torch.no_grad():
        core.talker.ngheke_style_embed.weight.copy_(state["talker.ngheke_style_embed.weight"].to(device=device, dtype=dtype))
        for idx in meta["added_talker_indices"]:
            prefix = f"talker.model.layers.{idx}."
            sub = {k[len(prefix):]: v.to(device=device, dtype=dtype) for k, v in state.items() if k.startswith(prefix)}
            core.talker.model.layers[idx].load_state_dict(sub, strict=True)
        for idx in meta["added_cp_indices"]:
            prefix = f"talker.code_predictor.model.layers.{idx}."
            sub = {k[len(prefix):]: v.to(device=device, dtype=dtype) for k, v in state.items() if k.startswith(prefix)}
            core.talker.code_predictor.model.layers[idx].load_state_dict(sub, strict=True)
    return meta
