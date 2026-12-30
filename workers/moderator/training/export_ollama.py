"""
Nghe Ke — Export Fine-Tuned Moderation QLoRA Adapter to Ollama (GGUF LoRA ADAPTER or Merged Q4_K_M GGUF).

Supports two paths:
  1. `--mode merge-gguf` (standalone, highest fidelity):
     Loads base model on CPU in fp16 (low_cpu_mem_usage), merges LoRA adapter weights, saves merged HF dir,
     runs llama.cpp `convert_hf_to_gguf.py` -> f16 GGUF -> quantizes to Q4_K_M -> writes Ollama Modelfile.
  2. `--mode lora-gguf` (ultra-fast, < 100 MB, works directly on top of Ollama base model via ADAPTER):
     Runs llama.cpp `convert_lora_to_gguf.py` -> writes Ollama Modelfile with `FROM qwen3.5:4b` + `ADAPTER`.

For Qwen3.5-4B, preserves `RENDERER qwen3.5` and `PARSER qwen3.5` (from `ollama show qwen3.5:4b --modelfile`)
so `think: false` and `format: MODERATION_JSON_SCHEMA` behave identically to the production baseline.
"""
from __future__ import annotations

import argparse
import gc
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

import torch
from huggingface_hub import snapshot_download
from safetensors import safe_open
from safetensors.torch import load_file, save_file

ML_ROOT = Path("D:/nghe-ke-ml") if os.name == "nt" else Path("/mnt/d/nghe-ke-ml")
os.environ.setdefault("HF_HOME", str(ML_ROOT / "hf_cache"))
LLAMA_CPP_DIR = ML_ROOT / "tools/llama.cpp"


def streaming_merge_lora_safetensors(base_model_id: str, adapter_dir: Path, merged_dir: Path) -> None:
    """
    Low-RAM (< 3.5 GB peak) shard-by-shard exact LoRA merge:
      W_merged = (W_base.float() + (lora_alpha / r) * (lora_B.float() @ lora_A.float())).to(W_base.dtype)
    Avoids loading the entire 9+ GB base model into RAM at once on 8 GB WSL2 systems.
    """
    base_snap = Path(base_model_id) if Path(base_model_id).is_dir() else Path(snapshot_download(base_model_id))
    cfg = json.loads((adapter_dir / "adapter_config.json").read_text(encoding="utf-8"))
    r = int(cfg["r"])
    alpha = float(cfg["lora_alpha"])
    scale = alpha / r

    adapter_file = adapter_dir / "adapter_model.safetensors"
    print(f"[export-ollama] Loading LoRA tensors from {adapter_file} (r={r}, alpha={alpha}, scale={scale})...", flush=True)
    lora_sd = load_file(str(adapter_file), device="cpu")

    # Group lora_A and lora_B by normalized base tensor key (strip 'base_model.model.' prefix and '.lora_A.weight' suffix)
    lora_pairs: dict[str, dict[str, torch.Tensor]] = {}
    for k, v in lora_sd.items():
        norm = k
        if norm.startswith("base_model.model."):
            norm = norm[len("base_model.model."):]
        if ".lora_A." in norm:
            base_k = norm.replace(".lora_A.default.weight", ".weight").replace(".lora_A.weight", ".weight")
            lora_pairs.setdefault(base_k, {})["A"] = v
        elif ".lora_B." in norm:
            base_k = norm.replace(".lora_B.default.weight", ".weight").replace(".lora_B.weight", ".weight")
            lora_pairs.setdefault(base_k, {})["B"] = v

    print(f"[export-ollama] Indexed {len(lora_pairs)} LoRA weight deltas.", flush=True)
    merged_dir.mkdir(parents=True, exist_ok=True)

    # Copy all non-safetensors metadata/config/tokenizer files from base snapshot
    for f in base_snap.iterdir():
        if f.is_file() and not f.name.endswith(".safetensors"):
            shutil.copy2(f, merged_dir / f.name)

    shard_files = sorted(base_snap.glob("*.safetensors"))
    matched = 0
    for shard in shard_files:
        print(f"[export-ollama] Streaming merge shard {shard.name} ...", flush=True)
        out_tensors: dict[str, torch.Tensor] = {}
        with safe_open(str(shard), framework="pt", device="cpu") as sf:
            meta = sf.metadata() or {}
            for key in sf.keys():
                t = sf.get_tensor(key)
                # Try direct match or 'model.' prefix alignment
                pair = lora_pairs.get(key) or lora_pairs.get(f"model.{key}") or (lora_pairs.get(key[6:]) if key.startswith("model.") else None)
                if pair and "A" in pair and "B" in pair:
                    orig_dtype = t.dtype
                    delta = (pair["B"].float() @ pair["A"].float()) * scale
                    t = (t.float() + delta).to(orig_dtype)
                    matched += 1
                out_tensors[key] = t
        save_file(out_tensors, str(merged_dir / shard.name), metadata=meta)
        del out_tensors
        gc.collect()

    print(f"[export-ollama] Merged {matched}/{len(lora_pairs)} LoRA deltas cleanly into {merged_dir}", flush=True)
    if matched == 0:
        sample_lora = list(lora_pairs.keys())[:5]
        raise RuntimeError(f"0 LoRA keys matched base safetensors! Sample LoRA keys: {sample_lora}")
    if matched != len(lora_pairs):
        print(f"[export-ollama] WARNING: matched {matched}/{len(lora_pairs)} deltas (verify key alignment!)", flush=True)


def convert_hf_to_f16_gguf(merged_dir: Path, f16_gguf: Path, ollama_compat: bool, no_mtp: bool) -> None:
    """
    Invoke llama.cpp's convert_hf_to_gguf.py.
    When ollama_compat=True, disables Qwen3_5TextModel._SHARED_INPUT_MERGES so that
    attn_qkv/attn_gate and ssm_beta/ssm_alpha remain separate tensors (exact match
    for Ollama 0.40.x built-in llama.cpp, which does not yet support fused
    attn_qkv_gate / ssm_beta_alpha).
    """
    if not ollama_compat:
        cmd = [
            sys.executable,
            str(LLAMA_CPP_DIR / "convert_hf_to_gguf.py"),
            str(merged_dir),
            "--outfile",
            str(f16_gguf),
            "--outtype",
            "f16",
        ]
        if no_mtp:
            cmd.append("--no-mtp")
        print("[export-ollama] Converting merged HF -> f16 GGUF:", " ".join(cmd), flush=True)
        subprocess.run(cmd, check=True)
        return

    # Run in a fresh subprocess that monkey-patches Qwen3_5TextModel._SHARED_INPUT_MERGES = ()
    # without touching the upstream llama.cpp checkout on disk.
    argv_extra = ["--no-mtp"] if no_mtp else []
    inline_driver = (
        "import sys; "
        f"sys.path.insert(0, {str(LLAMA_CPP_DIR)!r}); "
        f"sys.path.insert(1, {str(LLAMA_CPP_DIR / 'gguf-py')!r}); "
        "import convert_hf_to_gguf as conv; "
        "from conversion.qwen import Qwen3_5TextModel; "
        "Qwen3_5TextModel._SHARED_INPUT_MERGES = (); "
        f"sys.argv = ['convert_hf_to_gguf.py', {str(merged_dir)!r}, '--outfile', {str(f16_gguf)!r}, '--outtype', 'f16', *{argv_extra!r}]; "
        "conv.main()"
    )
    print(f"[export-ollama] Converting merged HF -> f16 GGUF (ollama_compat=True, no_mtp={no_mtp})...", flush=True)
    subprocess.run([sys.executable, "-c", inline_driver], check=True)


def parse_args():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base-model", default="Qwen/Qwen3.5-4B")
    ap.add_argument("--ollama-base", default="qwen3.5:4b", help="Base Ollama tag (for lora-gguf mode)")
    ap.add_argument("--adapter-dir", required=True, help="Path to saved PEFT LoRA adapter directory")
    ap.add_argument("--out-dir", required=True, help="Output directory for GGUF & Modelfile")
    ap.add_argument("--mode", choices=["lora-gguf", "merge-gguf", "merge-hf-ollama"], default="merge-gguf")
    ap.add_argument("--quant", default="Q4_K_M")
    ap.add_argument("--keep-f16", action="store_true")
    ap.add_argument("--keep-merged", action="store_true", help="Keep merged HF safetensors after GGUF conversion")
    ap.add_argument("--reuse-merged", action="store_true", help="Reuse existing out-dir/merged-hf if present")
    ap.add_argument("--no-ollama-compat", action="store_true", help="Keep llama.cpp fused Qwen3.5 tensors instead of Ollama-compatible split tensors")
    return ap.parse_args()


def write_modelfile(out_dir: Path, from_ref: str, adapter_ref: str | None, is_qwen35: bool) -> Path:
    lines = [f"FROM {from_ref}"]
    if adapter_ref:
        lines.append(f"ADAPTER {adapter_ref}")
    if is_qwen35 and not adapter_ref:
        lines.extend(
            [
                "TEMPLATE {{ .Prompt }}",
                "RENDERER qwen3.5",
                "PARSER qwen3.5",
            ]
        )
    lines.extend(
        [
            "PARAMETER num_ctx 8192",
            "PARAMETER temperature 0",
        ]
    )
    mf = out_dir / "Modelfile"
    mf.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return mf


def main() -> None:
    args = parse_args()
    adapter_dir = Path(args.adapter_dir)
    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    is_qwen35 = "qwen3.5" in args.base_model.lower()

    if args.mode == "lora-gguf":
        lora_gguf = out_dir / "adapter-f16.gguf"
        cmd = [
            sys.executable,
            str(LLAMA_CPP_DIR / "convert_lora_to_gguf.py"),
            str(adapter_dir),
            "--base-model-id",
            args.base_model,
            "--outfile",
            str(lora_gguf),
            "--outtype",
            "f16",
        ]
        print("[export-ollama] Running:", " ".join(cmd))
        subprocess.run(cmd, check=True)
        mf = write_modelfile(out_dir, args.ollama_base, "./adapter-f16.gguf", is_qwen35)
        print(f"[export-ollama] LoRA GGUF ready: {lora_gguf}, Modelfile: {mf}")
        return

    merged_dir = out_dir / "merged-hf"
    if args.reuse_merged and merged_dir.is_dir() and any(merged_dir.glob("*.safetensors")):
        print(f"[export-ollama] Reusing existing merged HF safetensors at {merged_dir}", flush=True)
    else:
        if merged_dir.exists():
            shutil.rmtree(merged_dir)
        streaming_merge_lora_safetensors(args.base_model, adapter_dir, merged_dir)
        gc.collect()

    if args.mode == "merge-hf-ollama":
        mf = write_modelfile(out_dir, "./merged-hf", None, is_qwen35)
        meta = {"mode": args.mode, "merged_hf": str(merged_dir), "modelfile": str(mf), "is_qwen35": is_qwen35}
        (out_dir / "export_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
        print("[export-ollama] DONE (ready for `ollama create <tag> -f Modelfile`):", json.dumps(meta, indent=2))
        return

    f16_gguf = out_dir / "model-f16.gguf"
    ollama_compat = is_qwen35 and not args.no_ollama_compat
    convert_hf_to_f16_gguf(merged_dir, f16_gguf, ollama_compat=ollama_compat, no_mtp=ollama_compat)

    if not args.keep_merged:
        # Free merged safetensors (~8.5 GB) immediately after GGUF conversion to save disk
        shutil.rmtree(merged_dir, ignore_errors=True)

    quant_gguf = out_dir / f"model-{args.quant}.gguf"
    win_quantize = ML_ROOT / "tools/llama-win/llama-quantize.exe"
    final_gguf_name = f16_gguf.name
    if win_quantize.is_file():
        win_in = str(f16_gguf) if os.name == "nt" else str(f16_gguf).replace("/mnt/d/", "D:\\").replace("/", "\\")
        win_out = str(quant_gguf) if os.name == "nt" else str(quant_gguf).replace("/mnt/d/", "D:\\").replace("/", "\\")
        try:
            print(f"[export-ollama] Quantizing {win_in} -> {win_out} ({args.quant})...")
            subprocess.run([str(win_quantize), win_in, win_out, args.quant], check=True)
            if quant_gguf.is_file():
                final_gguf_name = quant_gguf.name
                if not args.keep_f16:
                    f16_gguf.unlink(missing_ok=True)
        except Exception as exc:
            print(f"[export-ollama] llama-quantize unavailable ({exc}); keeping f16 GGUF for `ollama create -q {args.quant}`.", flush=True)
    else:
        print("[export-ollama] llama-quantize.exe not found; keeping f16 GGUF (use `ollama create -q Q4_K_M`).")

    mf = write_modelfile(out_dir, f"./{final_gguf_name}", None, is_qwen35)
    meta = {"mode": args.mode, "gguf": final_gguf_name, "modelfile": str(mf), "is_qwen35": is_qwen35}
    (out_dir / "export_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    print("[export-ollama] DONE:", json.dumps(meta, indent=2))


if __name__ == "__main__":
    main()
