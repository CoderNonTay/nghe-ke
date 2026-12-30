"""
Nghe Ke — Train `ngheke-storyteller` (Qwen3.5-4B 4-bit QLoRA) on 8 GB VRAM (RTX 2080 Super)

Features:
  1. `ChunkedSelectiveLogitsTrainer` (128-token chunked `lm_head` cross-entropy) so long
     600-1400 token Vietnamese story / podcast JSON outputs train cleanly in ~5.2 GB VRAM with
     mathematically identical gradients to full-sequence cross-entropy.
  2. Automatic Pure-PyTorch Group-64 Int4 Weight-Only QLoRA fallback whenever `bitsandbytes`
     native DLLs are unavailable (e.g. Windows Smart App Control), using zero external DLLs,
     running on native cuBLAS Tensor Cores, and exporting 100% standard PEFT
     (`adapter_config.json` + `adapter_model.safetensors`) compatible with `export_ollama.py`.
"""
from __future__ import annotations

import argparse
import gc
import json
import math
import os
import time
from pathlib import Path
from typing import Any

ML_ROOT = Path("D:/nghe-ke-ml") if os.name == "nt" else Path("/mnt/d/nghe-ke-ml")
os.environ.setdefault("HF_HOME", str(ML_ROOT / "hf_cache"))
os.environ.setdefault("PYTORCH_CUDA_ALLOC_CONF", "expandable_segments:True")

import torch
import torch.nn as nn
import torch.nn.functional as F
from safetensors.torch import save_file
from transformers import (
    AutoConfig,
    AutoModelForCausalLM,
    AutoTokenizer,
    Trainer,
    TrainerCallback,
    TrainingArguments,
)


def bitsandbytes_available() -> bool:
    try:
        import bitsandbytes as bnb  # noqa: F401
        from bitsandbytes.cextension import lib
        return lib is not None and hasattr(lib, "cquantize_blockwise_fp16_nf4")
    except Exception:
        return False


class _Int4MatmulFn(torch.autograd.Function):
    """Exact group-64 signed int4 weight-only linear with ZERO saved fp16 weight tensors in autograd."""

    @staticmethod
    def _dequant(w_packed: torch.Tensor, scales: torch.Tensor, in_features: int, dtype: torch.dtype) -> torch.Tensor:
        lo = (w_packed & 0x0F).to(torch.int8) - 8
        hi = ((w_packed >> 4) & 0x0F).to(torch.int8) - 8
        out_f, n_grp, half_g = w_packed.shape
        q = torch.empty((out_f, n_grp, half_g * 2), dtype=torch.int8, device=w_packed.device)
        q[:, :, 0::2] = lo
        q[:, :, 1::2] = hi
        w = (q.to(scales.dtype) * scales.unsqueeze(-1)).reshape(out_f, -1)
        if w.shape[1] != in_features:
            w = w[:, :in_features]
        return w.to(dtype)

    @staticmethod
    def forward(ctx, x: torch.Tensor, w_packed: torch.Tensor, scales: torch.Tensor, bias: torch.Tensor | None, in_features: int):
        w = _Int4MatmulFn._dequant(w_packed, scales, in_features, x.dtype)
        b = bias.to(x.dtype) if bias is not None else None
        out = F.linear(x, w, b)
        ctx.save_for_backward(w_packed, scales)
        ctx.in_features = in_features
        return out

    @staticmethod
    def backward(ctx, grad_out: torch.Tensor):
        w_packed, scales = ctx.saved_tensors
        w = _Int4MatmulFn._dequant(w_packed, scales, ctx.in_features, grad_out.dtype)
        grad_x = grad_out.matmul(w)
        return grad_x, None, None, None, None


class PureInt4LoRALinear(nn.Module):
    """Frozen group-64 packed Int4 base linear + optional trainable fp32 LoRA adapters."""

    def __init__(
        self,
        linear: nn.Linear,
        *,
        use_lora: bool,
        r: int = 32,
        lora_alpha: float = 64.0,
        lora_dropout: float = 0.05,
        group_size: int = 64,
    ) -> None:
        super().__init__()
        w = linear.weight.detach().float()
        out_f, in_f = w.shape
        self.in_features = in_f
        self.out_features = out_f
        self.use_lora = use_lora

        pad = (group_size - (in_f % group_size)) % group_size
        if pad > 0:
            w = F.pad(w, (0, pad))
        n_grp = w.shape[1] // group_size
        wg = w.reshape(out_f, n_grp, group_size)
        scales = (wg.abs().amax(dim=-1) / 7.0).clamp(min=1e-6)
        q = torch.round(wg / scales.unsqueeze(-1)).clamp(-7, 7).to(torch.int8)
        u = (q + 8).to(torch.uint8)
        w_packed = (u[:, :, 0::2] | (u[:, :, 1::2] << 4)).contiguous()

        self.register_buffer("w_packed", w_packed)
        self.register_buffer("scales", scales.to(torch.float16).contiguous())
        if linear.bias is not None:
            self.register_buffer("bias_buf", linear.bias.detach().to(torch.float16).contiguous())
        else:
            self.bias_buf = None

        if use_lora:
            self.r = r
            self.scaling = float(lora_alpha) / float(r)
            self.lora_dropout = nn.Dropout(lora_dropout) if lora_dropout > 0 else nn.Identity()
            self.lora_A = nn.Parameter(torch.empty((r, in_f), dtype=torch.float32))
            self.lora_B = nn.Parameter(torch.zeros((out_f, r), dtype=torch.float32))
            nn.init.kaiming_uniform_(self.lora_A, a=math.sqrt(5))
        else:
            self.r = 0
            self.scaling = 0.0
            self.lora_dropout = None
            self.lora_A = None
            self.lora_B = None

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        out = _Int4MatmulFn.apply(x, self.w_packed, self.scales, self.bias_buf, self.in_features)
        if self.use_lora and self.lora_A is not None and self.lora_B is not None:
            x_d = self.lora_dropout(x)
            lora_out = F.linear(F.linear(x_d.float(), self.lora_A), self.lora_B) * self.scaling
            out = out + lora_out.to(out.dtype)
        return out


def quantize_model_pure_int4_lora(
    model: nn.Module,
    target_leaves: set[str],
    *,
    is_multimodal: bool,
    r: int,
    lora_alpha: float,
    lora_dropout: float,
) -> list[str]:
    """Replaces all text transformer Linear layers with PureInt4LoRALinear on CPU, then freezes non-LoRA params."""
    for p in model.parameters():
        p.requires_grad = False

    # Collect (parent_module, attr_name, full_name, child_linear)
    to_replace: list[tuple[nn.Module, str, str, nn.Linear, bool]] = []
    matched_leaves: set[str] = set()
    for full_name, mod in model.named_modules():
        if not isinstance(mod, nn.Linear):
            continue
        low = full_name.lower()
        if "lm_head" in low:
            continue
        if is_multimodal and any(v in low for v in ("visual", "vision", "merger", "projector")):
            continue
        leaf = full_name.split(".")[-1]
        use_lora = leaf in target_leaves
        if use_lora:
            matched_leaves.add(leaf)
        parent_name = ".".join(full_name.split(".")[:-1])
        parent = model.get_submodule(parent_name) if parent_name else model
        to_replace.append((parent, leaf, full_name, mod, use_lora))

    for parent, attr, _full, lin, use_lora in to_replace:
        q_mod = PureInt4LoRALinear(
            lin, use_lora=use_lora, r=r, lora_alpha=lora_alpha, lora_dropout=lora_dropout
        )
        setattr(parent, attr, q_mod)
    gc.collect()
    return sorted(matched_leaves)


def save_pure_int4_peft_adapter(
    model: nn.Module,
    out_dir: Path,
    *,
    base_model: str,
    r: int,
    lora_alpha: float,
    lora_dropout: float,
    target_modules: list[str],
) -> None:
    """Writes 100% standard PEFT adapter_config.json + adapter_model.safetensors."""
    out_dir.mkdir(parents=True, exist_ok=True)
    sd: dict[str, torch.Tensor] = {}
    for full_name, mod in model.named_modules():
        if isinstance(mod, PureInt4LoRALinear) and mod.use_lora and mod.lora_A is not None and mod.lora_B is not None:
            sd[f"base_model.model.{full_name}.lora_A.weight"] = mod.lora_A.detach().cpu().contiguous()
            sd[f"base_model.model.{full_name}.lora_B.weight"] = mod.lora_B.detach().cpu().contiguous()
    if not sd:
        raise RuntimeError("No PureInt4LoRALinear adapters found to save!")
    save_file(sd, str(out_dir / "adapter_model.safetensors"))
    cfg = {
        "auto_mapping": None,
        "base_model_name_or_path": base_model,
        "bias": "none",
        "fan_in_fan_out": False,
        "inference_mode": True,
        "init_lora_weights": True,
        "lora_alpha": lora_alpha,
        "lora_dropout": lora_dropout,
        "peft_type": "LORA",
        "r": r,
        "target_modules": target_modules,
        "task_type": "CAUSAL_LM",
    }
    (out_dir / "adapter_config.json").write_text(json.dumps(cfg, indent=2), encoding="utf-8")


class BestPureAdapterCallback(TrainerCallback):
    """Saves the best PureInt4LoRA PEFT adapter cleanly on every new best eval_loss."""

    def __init__(self, out_dir: Path, meta: dict[str, Any]) -> None:
        self.out_dir = out_dir
        self.meta = meta
        self.best_loss = float("inf")
        self.best_step = 0

    def on_evaluate(self, args, state, control, metrics=None, model=None, **kwargs):
        if not metrics or "eval_loss" not in metrics or model is None:
            return
        val_loss = float(metrics["eval_loss"])
        if val_loss < self.best_loss:
            self.best_loss = val_loss
            self.best_step = int(state.global_step)
            save_pure_int4_peft_adapter(model, self.out_dir, **self.meta)
            print(
                f"  *** NEW BEST PURE-INT4 ADAPTER SAVED (step={self.best_step}, eval_loss={self.best_loss:.4f}) ***",
                flush=True,
            )


class _LengthBucketSampler(torch.utils.data.Sampler[int]):
    """Shuffles length-matched micro-batches so bs=2 pairs never waste compute on padding."""

    def __init__(self, lengths: list[int], batch_size: int, seed: int = 42) -> None:
        self.lengths = lengths
        self.batch_size = max(1, batch_size)
        self.seed = seed
        self._epoch = 0

    def __iter__(self):
        g = torch.Generator().manual_seed(self.seed + self._epoch)
        self._epoch += 1
        jitter = torch.rand(len(self.lengths), generator=g).tolist()
        order = sorted(range(len(self.lengths)), key=lambda i: self.lengths[i] + jitter[i] * 32.0)
        batches = [order[i : i + self.batch_size] for i in range(0, len(order), self.batch_size)]
        perm = torch.randperm(len(batches), generator=g).tolist()
        for bi in perm:
            yield from batches[bi]

    def __len__(self) -> int:
        return len(self.lengths)


class ChunkedSelectiveLogitsTrainer(Trainer):
    """
    Computes `lm_head` ONLY on supervised assistant JSON positions (`shift_labels != -100`)
    in 128-token chunks! Prevents 2 GB+ logit spikes on long 1000-token Vietnamese stories
    with `vocab=248,320` on 8 GB VRAM GPUs.
    """

    def _get_train_sampler(self, train_dataset=None):
        ds = train_dataset if train_dataset is not None else self.train_dataset
        if ds is not None and self.args.per_device_train_batch_size > 1:
            lengths = [len(r["input_ids"]) for r in ds]
            return _LengthBucketSampler(lengths, self.args.per_device_train_batch_size, seed=self.args.seed)
        return super()._get_train_sampler(train_dataset)

    def compute_loss(self, model, inputs, return_outputs=False, num_items_in_batch=None):
        labels = inputs.get("labels")
        input_ids = inputs["input_ids"]
        attention_mask = inputs["attention_mask"]

        unwrapped = model.get_base_model() if hasattr(model, "get_base_model") else model
        inner_model = getattr(unwrapped, "model", None)
        if inner_model is not None and hasattr(inner_model, "language_model"):
            inner_model = inner_model.language_model
        lm_head = getattr(unwrapped, "lm_head", None)
        if labels is None or inner_model is None or lm_head is None:
            return super().compute_loss(model, inputs, return_outputs=return_outputs, num_items_in_batch=num_items_in_batch)

        outputs = inner_model(input_ids=input_ids, attention_mask=attention_mask, use_cache=False)
        hidden = outputs[0]

        shift_hidden = hidden[:, :-1, :]
        shift_labels = labels[:, 1:]
        valid = shift_labels != -100
        if not valid.any():
            loss = (hidden.sum() * 0.0).float()
        else:
            sel_hidden = shift_hidden[valid]
            sel_labels = shift_labels[valid]
            n_sup = sel_labels.shape[0]
            chunk = 128

            def _chunk_ce(h_c: torch.Tensor, y_c: torch.Tensor) -> torch.Tensor:
                return F.cross_entropy(lm_head(h_c).float(), y_c, reduction="sum")

            total_loss = sel_hidden.new_zeros((), dtype=torch.float32)
            for start in range(0, n_sup, chunk):
                h_c = sel_hidden[start : start + chunk]
                y_c = sel_labels[start : start + chunk]
                if torch.is_grad_enabled() and h_c.requires_grad:
                    total_loss = total_loss + torch.utils.checkpoint.checkpoint(
                        _chunk_ce, h_c, y_c, use_reentrant=False
                    )
                else:
                    total_loss = total_loss + _chunk_ce(h_c, y_c)
            loss = total_loss / float(n_sup)
        return (loss, {"loss": loss}) if return_outputs else loss


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Fine-tune Nghe Ke Storyteller LLM (Qwen3.5-4B QLoRA)")
    p.add_argument("--base-model", default="Qwen/Qwen3.5-4B")
    p.add_argument("--data-dir", default=str(ML_ROOT / "datasets/storyteller_v1"))
    p.add_argument("--output-dir", default=str(ML_ROOT / "runs/storyteller/qwen35_storyteller_v1"))
    p.add_argument("--resume-adapter", default="", help="Optional existing PEFT adapter dir to warm-start from")
    p.add_argument("--epochs", type=float, default=2.0)
    p.add_argument("--lr", type=float, default=1.0e-4)
    p.add_argument("--weight-decay", type=float, default=0.02)
    p.add_argument("--max-seq-len", type=int, default=2048)
    p.add_argument("--batch-size", type=int, default=2)
    p.add_argument("--grad-accum", type=int, default=4)
    p.add_argument("--lora-r", type=int, default=16)
    p.add_argument("--lora-alpha", type=float, default=32.0)
    p.add_argument("--lora-dropout", type=float, default=0.05)
    p.add_argument("--neftune-alpha", type=float, default=5.0)
    p.add_argument("--eval-steps", type=int, default=45)
    p.add_argument("--max-steps", type=int, default=-1)
    p.add_argument("--seed", type=int, default=20261204)
    return p.parse_args()


def load_base_model(model_id: str, compute_dtype: torch.dtype, use_bnb: bool):
    cfg = AutoConfig.from_pretrained(model_id, trust_remote_code=True)
    archs = getattr(cfg, "architectures", []) or []
    is_mm = any("ConditionalGeneration" in a or "VL" in a for a in archs)
    loader_cls = AutoModelForCausalLM
    if is_mm:
        from transformers import AutoModelForImageTextToText
        loader_cls = AutoModelForImageTextToText

    if use_bnb:
        from transformers import BitsAndBytesConfig
        bnb_config = BitsAndBytesConfig(
            load_in_4bit=True,
            bnb_4bit_quant_type="nf4",
            bnb_4bit_use_double_quant=True,
            bnb_4bit_compute_dtype=compute_dtype,
        )
        model = loader_cls.from_pretrained(
            model_id, quantization_config=bnb_config, device_map={"": 0},
            trust_remote_code=True, low_cpu_mem_usage=True, use_kernels=False,
        )
        if is_mm:
            if hasattr(model, "model") and hasattr(model.model, "visual"):
                model.model.visual = None
            gc.collect()
            torch.cuda.empty_cache()
        return model, is_mm

    # Pure-PyTorch path: load on CPU in fp16 first, drop unused vision tower from GPU
    model = loader_cls.from_pretrained(
        model_id, torch_dtype=torch.float16, device_map={"": "cpu"},
        trust_remote_code=True, low_cpu_mem_usage=True, use_kernels=False,
    )
    if is_mm and hasattr(model, "model") and hasattr(model.model, "visual"):
        model.model.visual = None
        gc.collect()
    return model, is_mm


def discover_text_lora_targets(model, is_multimodal: bool) -> list[str]:
    candidates = {"q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj", "in_proj_qkv", "in_proj_z", "out_proj"}
    found: set[str] = set()
    for name, module in model.named_modules():
        if is_multimodal and any(v in name.lower() for v in ("visual", "vision", "merger", "projector")):
            continue
        leaf = name.split(".")[-1]
        if leaf in candidates and hasattr(module, "weight") and "linear" in module.__class__.__name__.lower():
            found.add(leaf)
    return sorted(found) or ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]


def format_example(example: dict[str, Any], tokenizer, max_seq_len: int) -> dict[str, list[int]] | None:
    messages = example["messages"]
    if not messages or messages[-1]["role"] != "assistant":
        return None
    prefix_msgs = messages[:-1]
    assistant_text = messages[-1]["content"]
    try:
        prefix_str = tokenizer.apply_chat_template(
            prefix_msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False
        )
    except TypeError:
        prefix_str = tokenizer.apply_chat_template(prefix_msgs, tokenize=False, add_generation_prompt=True)

    eos = tokenizer.eos_token or "<|im_end|>"
    prefix_ids = tokenizer.encode(prefix_str, add_special_tokens=False)
    suffix_ids = tokenizer.encode(assistant_text + eos, add_special_tokens=False)

    if len(prefix_ids) + len(suffix_ids) > max_seq_len:
        return None
    return {
        "input_ids": prefix_ids + suffix_ids,
        "attention_mask": [1] * (len(prefix_ids) + len(suffix_ids)),
        "labels": ([-100] * len(prefix_ids)) + suffix_ids,
    }


class PadCollator:
    def __init__(self, pad_token_id: int):
        self.pad_token_id = pad_token_id

    def __call__(self, features: list[dict[str, list[int]]]) -> dict[str, torch.Tensor]:
        max_len = ((max(len(f["input_ids"]) for f in features) + 7) // 8) * 8
        input_ids, attention_mask, labels = [], [], []
        for f in features:
            pad_n = max_len - len(f["input_ids"])
            input_ids.append(f["input_ids"] + [self.pad_token_id] * pad_n)
            attention_mask.append(f["attention_mask"] + [0] * pad_n)
            labels.append(f["labels"] + [-100] * pad_n)
        return {
            "input_ids": torch.tensor(input_ids, dtype=torch.long),
            "attention_mask": torch.tensor(attention_mask, dtype=torch.long),
            "labels": torch.tensor(labels, dtype=torch.long),
        }


def main() -> None:
    t0 = time.perf_counter()
    args = parse_args()
    major, _ = torch.cuda.get_device_capability(0)
    use_bf16 = major >= 8
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    use_bnb = bitsandbytes_available()
    mode_tag = "bitsandbytes-NF4" if use_bnb else "PureTorch-Group64-Int4"
    print(f"[storyteller-qlora] GPU={torch.cuda.get_device_name(0)} dtype={compute_dtype} quant={mode_tag}", flush=True)

    data_dir = Path(args.data_dir)
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    best_dir = out_dir / "final-adapter"

    raw_train = [json.loads(ln) for ln in (data_dir / "train.jsonl").read_text(encoding="utf-8").splitlines() if ln.strip()]
    raw_val = [json.loads(ln) for ln in (data_dir / "val.jsonl").read_text(encoding="utf-8").splitlines() if ln.strip()]
    tokenizer = AutoTokenizer.from_pretrained(args.base_model, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    train_rows = [r for ex in raw_train if (r := format_example(ex, tokenizer, args.max_seq_len)) is not None]
    val_rows = [r for ex in raw_val if (r := format_example(ex, tokenizer, args.max_seq_len)) is not None]
    avg_len = sum(len(r["input_ids"]) for r in train_rows) / max(1, len(train_rows))
    avg_sup = sum(sum(1 for x in r["labels"] if x != -100) for r in train_rows) / max(1, len(train_rows))
    print(
        f"[storyteller-qlora] Tokenized train={len(train_rows)}/{len(raw_train)}, "
        f"val={len(val_rows)}/{len(raw_val)} | avg_seq={avg_len:.0f}, avg_sup={avg_sup:.0f}",
        flush=True,
    )

    model, is_multimodal = load_base_model(args.base_model, compute_dtype, use_bnb=use_bnb)
    if hasattr(model, "config"):
        model.config.use_cache = False
    if hasattr(model, "text_config"):
        model.text_config.use_cache = False

    targets = discover_text_lora_targets(model, is_multimodal)
    callbacks: list[TrainerCallback] = []
    best_cb: BestPureAdapterCallback | None = None

    if use_bnb:
        from peft import LoraConfig, PeftModel, get_peft_model, prepare_model_for_kbit_training
        model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)
        # Keep frozen tied embed_tokens/lm_head in fp16 to save 1.27 GB VRAM on 8 GB GPUs
        for pname, p in model.named_parameters():
            if any(k in pname for k in ("embed_tokens", "lm_head")) and p.dtype == torch.float32:
                p.data = p.data.to(compute_dtype)
        if args.resume_adapter and Path(args.resume_adapter).is_dir():
            print(f"[storyteller-qlora] Warm-starting from adapter: {args.resume_adapter}", flush=True)
            model = PeftModel.from_pretrained(model, args.resume_adapter, is_trainable=True)
        else:
            lora_cfg = LoraConfig(
                r=args.lora_r, lora_alpha=int(args.lora_alpha), lora_dropout=args.lora_dropout,
                bias="none", task_type="CAUSAL_LM", target_modules=targets,
            )
            model = get_peft_model(model, lora_cfg)
        model.print_trainable_parameters()
        print(f"[storyteller-qlora] Loaded NF4+LoRA VRAM={torch.cuda.memory_allocated()/1e9:.2f} GB", flush=True)
    else:
        matched = quantize_model_pure_int4_lora(
            model, set(targets), is_multimodal=is_multimodal,
            r=args.lora_r, lora_alpha=args.lora_alpha, lora_dropout=args.lora_dropout,
        )
        model.to("cuda:0")
        model.enable_input_require_grads()
        model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
        trainable_n = sum(p.numel() for p in model.parameters() if p.requires_grad)
        total_n = sum(p.numel() for p in model.parameters()) + sum(b.numel() for b in model.buffers())
        vram_gb = torch.cuda.memory_allocated() / 1e9
        print(
            f"[storyteller-qlora] PureInt4-LoRA ready | targets={matched} | "
            f"trainable={trainable_n/1e6:.2f}M | loaded_VRAM={vram_gb:.2f} GB",
            flush=True,
        )
        best_cb = BestPureAdapterCallback(
            best_dir,
            {
                "base_model": args.base_model,
                "r": args.lora_r,
                "lora_alpha": args.lora_alpha,
                "lora_dropout": args.lora_dropout,
                "target_modules": matched,
            },
        )
        callbacks.append(best_cb)

    steps_per_epoch = max(1, math.ceil(len(train_rows) / (args.batch_size * args.grad_accum)))
    total_steps = args.max_steps if args.max_steps > 0 else max(1, math.ceil(steps_per_epoch * args.epochs))
    warmup_steps = max(6, int(total_steps * 0.08))

    train_args = TrainingArguments(
        output_dir=str(out_dir),
        num_train_epochs=args.epochs,
        max_steps=args.max_steps,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.lr,
        weight_decay=args.weight_decay,
        lr_scheduler_type="cosine",
        warmup_steps=warmup_steps,
        max_grad_norm=0.5,
        optim="paged_adamw_8bit" if use_bnb else "adamw_torch",
        fp16=not use_bf16,
        bf16=use_bf16,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        neftune_noise_alpha=args.neftune_alpha,
        logging_steps=5,
        logging_first_step=True,
        eval_strategy="steps",
        eval_steps=args.eval_steps,
        save_strategy="steps" if use_bnb else "no",
        save_steps=args.eval_steps,
        save_total_limit=3,
        load_best_model_at_end=use_bnb,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        prediction_loss_only=True,
        remove_unused_columns=False,
        dataloader_pin_memory=False,
        seed=args.seed,
        report_to="none",
    )

    trainer = ChunkedSelectiveLogitsTrainer(
        model=model,
        args=train_args,
        train_dataset=train_rows,
        eval_dataset=val_rows,
        data_collator=PadCollator(tokenizer.pad_token_id),
        callbacks=callbacks,
    )

    base_eval = trainer.evaluate()
    print(f"[storyteller-qlora] STEP 0 BASELINE eval_loss={base_eval['eval_loss']:.4f}", flush=True)

    train_res = trainer.train()
    final_eval = trainer.evaluate()
    if use_bnb:
        trainer.save_model(str(best_dir))
    elif best_cb is not None and not (best_dir / "adapter_model.safetensors").is_file():
        save_pure_int4_peft_adapter(model, best_dir, **best_cb.meta)
    tokenizer.save_pretrained(str(best_dir))

    best_loss = float(best_cb.best_loss) if (best_cb is not None and best_cb.best_loss < float("inf")) else float(final_eval["eval_loss"])
    summary = {
        "base_model": args.base_model,
        "quant_mode": mode_tag,
        "lora_r": args.lora_r,
        "lora_alpha": args.lora_alpha,
        "train_samples": len(train_rows),
        "val_samples": len(val_rows),
        "baseline_eval_loss": round(float(base_eval["eval_loss"]), 4),
        "best_eval_loss": round(best_loss, 4),
        "final_eval_loss": round(float(final_eval["eval_loss"]), 4),
        "train_loss": round(float(train_res.training_loss), 4),
        "best_step": best_cb.best_step if best_cb is not None else str(trainer.state.best_model_checkpoint),
        "adapter_dir": str(best_dir),
        "elapsed_min": round((time.perf_counter() - t0) / 60.0, 2),
    }
    (out_dir / "training_summary.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8")
    print("\n=== STORYTELLER QLORA TRAINING COMPLETE ===", flush=True)
    print(json.dumps(summary, indent=2, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    main()
