"""
Nghe Ke — QLoRA 4-bit Fine-Tuning Script for Local 8 GB VRAM GPUs (RTX 2080 Super Max-Q, Turing SM 7.5).

Key upgrades for production-grade rubric calibration:
  - Supports BOTH pure CausalLM (`Qwen/Qwen3-4B-Instruct-2507`, `Qwen/Qwen2.5-7B-Instruct`)
    AND multimodal-wrapped `Qwen/Qwen3.5-4B` (`Qwen3_5ForConditionalGeneration` — freezes vision tower,
    applies LoRA strictly to text backbone attention + MLP + linear_attention layers).
  - Assistant-only loss masking: cross-entropy loss is computed ONLY on the assistant JSON output
    tokens (after `<think>\\n\\n</think>\\n` when `enable_thinking=False`), preventing prompt memorization
    and matching Ollama `think: false` inference byte-for-byte.
  - Turing SM 7.5 safe (`fp16`, 4-bit NF4 double-quant, `paged_adamw_8bit`, gradient checkpointing).
  - NEFTune embedding noise (`--neftune-alpha 5.0`) + cosine schedule + best-eval-loss checkpointing.

IMPORTANT (docs/11 section 11):
  - `golden-v2` (SHA-256 `c261b64cb665`) is STRICTLY EXCLUDED from training & validation.
  - Any checkpoint trained on pre-launch open+synthetic data stays in Shadow Mode until TD-24 (>= 200 real reviews).
  - Must strictly beat the current champion on `pnpm --filter @nghe-ke/moderator bakeoff` to be promoted.
"""
from __future__ import annotations

import argparse
import json
import math
import time
from pathlib import Path
from typing import Any

import torch
import torch.nn.functional as F
from datasets import load_dataset
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from transformers import (
    AutoConfig,
    AutoModelForCausalLM,
    AutoTokenizer,
    BitsAndBytesConfig,
    Trainer,
    TrainingArguments,
)


class SelectiveLogitsTrainer(Trainer):
    """
    Computes `lm_head` ONLY on supervised assistant-JSON token positions (`shift_labels != -100`).
    For Qwen3.5-4B (vocab=248,320), standard full-sequence lm_head allocates ~2.0 GB of fp32 logits
    per 2048-token example (causing OOM/WDDM TDR on 8 GB GPUs). Projecting only the ~110 supervised
    JSON tokens slashes logit memory 18x (~110 MB) with mathematically identical cross-entropy loss.
    """

    def compute_loss(self, model, inputs, return_outputs=False, num_items_in_batch=None):
        labels = inputs.get("labels")
        input_ids = inputs["input_ids"]
        attention_mask = inputs["attention_mask"]

        unwrapped = model.get_base_model() if hasattr(model, "get_base_model") else model
        inner_model = getattr(unwrapped, "model", None)
        lm_head = getattr(unwrapped, "lm_head", None)
        if labels is None or inner_model is None or lm_head is None:
            return super().compute_loss(model, inputs, return_outputs=return_outputs, num_items_in_batch=num_items_in_batch)

        outputs = inner_model(input_ids=input_ids, attention_mask=attention_mask, use_cache=False)
        hidden = outputs[0]  # (B, T, H)

        shift_hidden = hidden[:, :-1, :]
        shift_labels = labels[:, 1:]
        valid = shift_labels != -100
        if not valid.any():
            loss = (hidden.sum() * 0.0).float()
        else:
            sel_hidden = shift_hidden[valid]  # (N_sup, H)
            sel_labels = shift_labels[valid]  # (N_sup,)
            sel_logits = lm_head(sel_hidden)  # (N_sup, V) — ~100 MB instead of 2.0 GB!
            loss = F.cross_entropy(sel_logits.float(), sel_labels)
        return (loss, {"loss": loss}) if return_outputs else loss


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Fine-tune Nghe Ke moderation model with 4-bit QLoRA on 8 GB VRAM")
    p.add_argument("--base-model", default="Qwen/Qwen3.5-4B", help="HuggingFace base model ID")
    p.add_argument("--data-dir", required=True, help="Directory containing train.jsonl and val.jsonl")
    p.add_argument("--output-dir", required=True, help="Output directory for LoRA checkpoints & final-adapter")
    p.add_argument("--resume-adapter", default=None, help="Optional previous LoRA adapter path to continue training from")
    p.add_argument("--epochs", type=float, default=2.0)
    p.add_argument("--lr", type=float, default=1.2e-4)
    p.add_argument("--weight-decay", type=float, default=0.01)
    p.add_argument("--max-seq-len", type=int, default=3072, help="Fits 8 GB VRAM with grad checkpointing + QLoRA 4-bit")
    p.add_argument("--grad-accum", type=int, default=8)
    p.add_argument("--lora-r", type=int, default=16)
    p.add_argument("--lora-alpha", type=int, default=32)
    p.add_argument("--lora-dropout", type=float, default=0.05)
    p.add_argument("--neftune-alpha", type=float, default=5.0)
    p.add_argument("--eval-steps", type=int, default=40)
    p.add_argument("--max-steps", type=int, default=-1, help="Optional override for total optimizer steps (e.g. smoke test)")
    p.add_argument("--save-total-limit", type=int, default=4)
    p.add_argument("--seed", type=int, default=42)
    return p.parse_args()


def load_base_model_4bit(model_id: str, compute_dtype: torch.dtype):
    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )
    cfg = AutoConfig.from_pretrained(model_id, trust_remote_code=True)
    archs = getattr(cfg, "architectures", []) or []
    print(f"[train_qlora] Model architectures={archs}, model_type={getattr(cfg, 'model_type', 'unknown')}")

    if any("ConditionalGeneration" in a or "VL" in a for a in archs):
        try:
            from transformers import AutoModelForImageTextToText
            model = AutoModelForImageTextToText.from_pretrained(
                model_id,
                quantization_config=bnb_config,
                device_map={"": 0},
                trust_remote_code=True,
                low_cpu_mem_usage=True,
            )
            # Freeze and offload unused vision encoder to CPU to save ~500 MB VRAM on 8 GB GPUs.
            for name, param in model.named_parameters():
                if any(v in name.lower() for v in ("visual", "vision", "merger", "projector")):
                    param.requires_grad = False
            if hasattr(model, "model") and hasattr(model.model, "visual"):
                model.model.visual.to("cpu")
                torch.cuda.empty_cache()
            return model, True
        except Exception as e:
            print(f"[train_qlora] AutoModelForImageTextToText fallback ({e}); trying AutoModelForCausalLM...")

    model = AutoModelForCausalLM.from_pretrained(
        model_id,
        quantization_config=bnb_config,
        device_map={"": 0},
        trust_remote_code=True,
        low_cpu_mem_usage=True,
    )
    return model, False


def discover_text_lora_targets(model, is_multimodal: bool) -> list[str]:
    """Selects text-backbone linear layers only (never touching vision encoder or lm_head)."""
    candidate_suffixes = {
        "q_proj",
        "k_proj",
        "v_proj",
        "o_proj",
        "gate_proj",
        "up_proj",
        "down_proj",
        "in_proj_qkv",
        "in_proj_z",
        "out_proj",
    }
    found: set[str] = set()
    for name, module in model.named_modules():
        if is_multimodal and any(v in name.lower() for v in ("visual", "vision", "merger", "projector")):
            continue
        leaf = name.split(".")[-1]
        if leaf in candidate_suffixes and hasattr(module, "weight"):
            # Skip unquantized 1D norms/biases; require linear/4-bit linear layer.
            cls_name = module.__class__.__name__.lower()
            if "linear" in cls_name:
                found.add(leaf)
    targets = sorted(found)
    if not targets:
        targets = ["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"]
    print(f"[train_qlora] Target LoRA modules: {targets}")
    return targets


def format_example_assistant_only(
    example: dict[str, Any],
    tokenizer,
    max_seq_len: int,
) -> dict[str, list[int]] | None:
    """
    Tokenizes ChatML conversation with `enable_thinking=False` (matching Ollama `think: false`)
    and masks EVERY token before the final assistant JSON output with -100.
    """
    messages = example["messages"]
    if not messages or messages[-1]["role"] != "assistant":
        return None
    prefix_msgs = messages[:-1]
    assistant_text = messages[-1]["content"]

    try:
        prefix_str = tokenizer.apply_chat_template(
            prefix_msgs,
            tokenize=False,
            add_generation_prompt=True,
            enable_thinking=False,
        )
    except TypeError:
        prefix_str = tokenizer.apply_chat_template(
            prefix_msgs,
            tokenize=False,
            add_generation_prompt=True,
        )

    eos = tokenizer.eos_token or "<|im_end|>"
    suffix_str = assistant_text + eos

    prefix_ids = tokenizer.encode(prefix_str, add_special_tokens=False)
    suffix_ids = tokenizer.encode(suffix_str, add_special_tokens=False)

    # Preserve full assistant target; if prefix is slightly too long, trim middle of user story if needed or skip.
    if len(prefix_ids) + len(suffix_ids) > max_seq_len:
        keep_prefix = max_seq_len - len(suffix_ids)
        if keep_prefix < 256:
            return None
        # Keep system prompt start + end of story (crucial for late-paragraph hidden violations!)
        head_len = min(768, keep_prefix // 2)
        tail_len = keep_prefix - head_len
        prefix_ids = prefix_ids[:head_len] + prefix_ids[-tail_len:]

    input_ids = prefix_ids + suffix_ids
    attention_mask = [1] * len(input_ids)
    labels = ([-100] * len(prefix_ids)) + suffix_ids
    return {"input_ids": input_ids, "attention_mask": attention_mask, "labels": labels}


class PadCollator:
    def __init__(self, pad_token_id: int):
        self.pad_token_id = pad_token_id

    def __call__(self, features: list[dict[str, list[int]]]) -> dict[str, torch.Tensor]:
        max_len = max(len(f["input_ids"]) for f in features)
        # Pad to multiple of 8 for Turing TensorCore efficiency
        max_len = ((max_len + 7) // 8) * 8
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
    args = parse_args()
    if not torch.cuda.is_available():
        raise SystemExit("CUDA GPU is required for QLoRA fine-tuning.")

    major, minor = torch.cuda.get_device_capability(0)
    use_bf16 = major >= 8
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(
        f"[train_qlora] GPU={torch.cuda.get_device_name(0)} SM {major}.{minor} -> "
        f"compute_dtype={compute_dtype} (bf16={use_bf16}, fp16={not use_bf16})"
    )

    data_dir = Path(args.data_dir)
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    raw_ds = load_dataset(
        "json",
        data_files={"train": str(data_dir / "train.jsonl"), "validation": str(data_dir / "val.jsonl")},
    )
    print(f"[train_qlora] Loaded raw train={len(raw_ds['train'])}, val={len(raw_ds['validation'])}")

    tokenizer = AutoTokenizer.from_pretrained(args.base_model, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    def tokenize_split(split_ds):
        rows = []
        skipped = 0
        for ex in split_ds:
            tok = format_example_assistant_only(ex, tokenizer, args.max_seq_len)
            if tok is None:
                skipped += 1
            else:
                rows.append(tok)
        return rows, skipped

    train_rows, train_skip = tokenize_split(raw_ds["train"])
    val_rows, val_skip = tokenize_split(raw_ds["validation"])
    avg_len = sum(len(r["input_ids"]) for r in train_rows) / max(1, len(train_rows))
    avg_sup = sum(sum(1 for x in r["labels"] if x != -100) for r in train_rows) / max(1, len(train_rows))
    print(
        f"[train_qlora] Tokenized train={len(train_rows)} (skip={train_skip}), val={len(val_rows)} (skip={val_skip}) | "
        f"avg_seq={avg_len:.0f} tok, avg_supervised_json={avg_sup:.0f} tok"
    )

    # Sanity-check decoded prefix/target on first sample
    sample0_sup = [x for x in train_rows[0]["labels"] if x != -100]
    print("[train_qlora] Sample #0 supervised target preview:", tokenizer.decode(sample0_sup)[:200])

    model, is_multimodal = load_base_model_4bit(args.base_model, compute_dtype)
    if hasattr(model, "config"):
        model.config.use_cache = False
    if hasattr(model, "text_config"):
        model.text_config.use_cache = False
    model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)

    if args.resume_adapter:
        from peft import PeftModel
        print(f"[train_qlora] Continuing LoRA from {args.resume_adapter}")
        model = PeftModel.from_pretrained(model, args.resume_adapter, is_trainable=True)
    else:
        target_modules = discover_text_lora_targets(model, is_multimodal)
        lora_cfg = LoraConfig(
            r=args.lora_r,
            lora_alpha=args.lora_alpha,
            lora_dropout=args.lora_dropout,
            bias="none",
            task_type="CAUSAL_LM",
            target_modules=target_modules,
        )
        model = get_peft_model(model, lora_cfg)
    model.print_trainable_parameters()

    steps_per_epoch = max(1, math.ceil(len(train_rows) / args.grad_accum))
    total_steps = max(1, math.ceil(steps_per_epoch * args.epochs))
    eval_steps = max(10, min(args.eval_steps, steps_per_epoch // 2 or 10))
    warmup_steps = max(4, int(total_steps * 0.06))

    train_args = TrainingArguments(
        output_dir=str(out_dir),
        num_train_epochs=args.epochs,
        max_steps=args.max_steps,
        per_device_train_batch_size=1,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.lr,
        weight_decay=args.weight_decay,
        lr_scheduler_type="cosine",
        warmup_steps=warmup_steps,
        max_grad_norm=0.5,
        optim="paged_adamw_8bit",
        fp16=not use_bf16,
        bf16=use_bf16,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        neftune_noise_alpha=args.neftune_alpha if args.neftune_alpha > 0 else None,
        logging_steps=5,
        logging_first_step=True,
        eval_strategy="steps" if args.max_steps < 0 else "no",
        eval_steps=eval_steps,
        save_strategy="steps" if args.max_steps < 0 else "no",
        save_steps=eval_steps,
        save_total_limit=args.save_total_limit,
        load_best_model_at_end=args.max_steps < 0,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        prediction_loss_only=True,
        remove_unused_columns=False,
        dataloader_pin_memory=False,
        seed=args.seed,
        report_to="none",
    )

    trainer = SelectiveLogitsTrainer(
        model=model,
        args=train_args,
        train_dataset=train_rows,
        eval_dataset=val_rows,
        data_collator=PadCollator(tokenizer.pad_token_id),
    )

    t0 = time.time()
    init_eval = trainer.evaluate()
    print(f"[train_qlora] Initial val_loss={init_eval['eval_loss']:.4f}")
    torch.cuda.empty_cache()

    train_result = trainer.train()
    final_eval = trainer.evaluate()
    elapsed = time.time() - t0
    print(
        f"[train_qlora] Finished in {elapsed/60:.1f} min | "
        f"train_loss={train_result.training_loss:.4f} | best_val_loss={final_eval['eval_loss']:.4f}"
    )

    adapter_dir = out_dir / "final-adapter"
    trainer.model.save_pretrained(str(adapter_dir))
    tokenizer.save_pretrained(str(adapter_dir))

    meta = {
        "base_model": args.base_model,
        "is_multimodal": is_multimodal,
        "train_samples": len(train_rows),
        "val_samples": len(val_rows),
        "epochs": args.epochs,
        "lr": args.lr,
        "lora_r": args.lora_r,
        "lora_alpha": args.lora_alpha,
        "init_val_loss": round(init_eval["eval_loss"], 5),
        "final_val_loss": round(final_eval["eval_loss"], 5),
        "train_loss": round(train_result.training_loss, 5),
        "elapsed_sec": round(elapsed, 1),
    }
    (out_dir / "run_metrics.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print(f"[train_qlora] Saved best LoRA adapter to {adapter_dir}")


if __name__ == "__main__":
    main()
