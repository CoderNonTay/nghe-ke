"""
Nghe Ke — QLoRA 4-bit Fine-Tuning Script for Local 8 GB VRAM GPUs (RTX 2080 Super Max-Q).

IMPORTANT (docs/11 section 11):
Only promote a fine-tuned model to production when ALL THREE gates are met:
  1. >= 1,500 real human-reviewed samples in `moderation_training_samples`
  2. Agreement with Founder has plateaued after >= 2 prompt iterations
  3. >= 150 concrete AI-disagreement cases
  4. The fine-tuned model strictly beats the baseline on the untouched golden set (`pnpm --filter @nghe-ke/moderator bakeoff`).

Hardware note:
RTX 2080 Super (Turing SM 7.5) does NOT support native bfloat16; this script automatically selects
fp16 on SM < 8.0 and bf16 on Ampere/Ada/Blackwell (SM >= 8.0).

Usage:
  pip install -r workers/moderator/training/requirements.txt
  pnpm --filter @nghe-ke/moderator export:sft -- --input real-samples.jsonl --out .tmp/moderation-sft
  python workers/moderator/training/train_qlora.py --data-dir .tmp/moderation-sft --output-dir .tmp/moderation-lora
"""

import argparse
from pathlib import Path
import torch
from datasets import load_dataset
from peft import LoraConfig, get_peft_model, prepare_model_for_kbit_training
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import SFTConfig, SFTTrainer


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Fine-tune Qwen moderation model with 4-bit QLoRA on 8 GB VRAM")
    p.add_argument("--base-model", default="Qwen/Qwen3-4B-Instruct-2507", help="HuggingFace base model ID")
    p.add_argument("--data-dir", required=True, help="Directory containing train.jsonl and val.jsonl from export-sft.ts")
    p.add_argument("--output-dir", default=".tmp/moderation-lora", help="Output directory for LoRA adapter")
    p.add_argument("--epochs", type=int, default=3)
    p.add_argument("--lr", type=float, default=1.5e-4)
    p.add_argument("--max-seq-len", type=int, default=3072, help="Fits 8 GB VRAM with grad checkpointing + QLoRA 4-bit")
    p.add_argument("--grad-accum", type=int, default=8)
    p.add_argument("--lora-r", type=int, default=16)
    p.add_argument("--lora-alpha", type=int, default=32)
    return p.parse_args()


def main() -> None:
    args = parse_args()
    if not torch.cuda.is_available():
        raise SystemExit("CUDA GPU is required for QLoRA fine-tuning.")

    major, minor = torch.cuda.get_device_capability(0)
    use_bf16 = major >= 8
    compute_dtype = torch.bfloat16 if use_bf16 else torch.float16
    print(f"[train_qlora] GPU SM {major}.{minor} -> compute_dtype={compute_dtype} (bf16={use_bf16}, fp16={not use_bf16})")

    data_dir = Path(args.data_dir)
    dataset = load_dataset(
        "json",
        data_files={"train": str(data_dir / "train.jsonl"), "validation": str(data_dir / "val.jsonl")},
    )
    print(f"[train_qlora] Loaded train={len(dataset['train'])}, val={len(dataset['validation'])}")

    tokenizer = AutoTokenizer.from_pretrained(args.base_model, trust_remote_code=True)
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=compute_dtype,
    )
    model = AutoModelForCausalLM.from_pretrained(
        args.base_model,
        quantization_config=bnb_config,
        device_map="auto",
        trust_remote_code=True,
    )
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(model, use_gradient_checkpointing=True)

    lora_cfg = LoraConfig(
        r=args.lora_r,
        lora_alpha=args.lora_alpha,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    )
    model = get_peft_model(model, lora_cfg)
    model.print_trainable_parameters()

    sft_cfg = SFTConfig(
        output_dir=args.output_dir,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=1,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=args.grad_accum,
        learning_rate=args.lr,
        lr_scheduler_type="cosine",
        warmup_ratio=0.05,
        optim="paged_adamw_8bit",
        fp16=not use_bf16,
        bf16=use_bf16,
        logging_steps=10,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        max_length=args.max_seq_len,
        report_to="none",
    )

    trainer = SFTTrainer(
        model=model,
        args=sft_cfg,
        train_dataset=dataset["train"],
        eval_dataset=dataset["validation"],
        processing_class=tokenizer,
    )
    trainer.train()

    adapter_dir = Path(args.output_dir) / "final-adapter"
    trainer.model.save_pretrained(str(adapter_dir))
    tokenizer.save_pretrained(str(adapter_dir))
    print(f"[train_qlora] Saved LoRA adapter to {adapter_dir}")
    print("[train_qlora] Next: merge LoRA -> convert to GGUF (Q4_K_M) -> update workers/moderator/Modelfile -> run bakeoff.")


if __name__ == "__main__":
    main()
