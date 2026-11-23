# Lộ trình huấn luyện & tối ưu model kiểm duyệt Nghe Kể (RTX 2080 Super Max-Q 8 GB)

Tuân thủ `docs/11-chinh-sach-noi-dung-va-rubric-kiem-duyet.md` mục 9 & mục 11.

## 3 tầng huấn luyện theo lượng dữ liệu thật

| Giai đoạn | Điều kiện dữ liệu | Lệnh chạy | Đầu ra |
| :--- | :--- | :--- | :--- |
| **1. Tối ưu Prompt + Chọn model local (Hiện tại)** | Bộ `dev` sạch (56 mẫu) để tinh chỉnh, `golden` (80 mẫu) chỉ chấm cuối | `pnpm --filter @nghe-ke/moderator exp run -- --models qwen3.5:4b,qwen3.5:9b,gemma4:e4b --prompts v2,v3 --sets dev` rồi `pnpm --filter @nghe-ke/moderator bakeoff` | `Modelfile` + `golden/RESULTS.md` |
| **2. Huấn luyện bộ phân loại embedding `bge-m3` (`TD-25`)** | ≥ 300 quyết định duyệt tay thật (tách theo tác giả/thời gian) | `pnpm --filter @nghe-ke/moderator train:embed` | `.tmp/moderation-exp/bge-m3-severe-classifier.json` + báo cáo ROC-AUC / PR-AUC |
| **3. Fine-tune QLoRA 4-bit cho model 4B–8B** | ≥ 1.500 mẫu thật, ≥ 150 ca AI sai, chững sau 2 lần sửa prompt | `pnpm --filter @nghe-ke/moderator export:sft -- --input real-samples.jsonl --out .tmp/moderation-sft` rồi `python workers/moderator/training/train_qlora.py --data-dir .tmp/moderation-sft` | Adapter LoRA → gộp GGUF `Q4_K_M` → nạp vào Ollama qua `Modelfile` → bắt buộc thắng model cũ trên `golden` |

## Cài môi trường Python khi tới Giai đoạn 3 (chưa cần ở Phase 1A)

```powershell
python -m venv .venv-train
.\.venv-train\Scripts\Activate.ps1
pip install --index-url https://download.pytorch.org/whl/cu121 torch
pip install -r workers/moderator/training/requirements.txt
```

> Lưu ý phần cứng: **RTX 2080 Super (Turing SM 7.5)** không hỗ trợ `bf16` gốc; `train_qlora.py` tự chọn `fp16` + 4-bit NF4 + `paged_adamw_8bit` + gradient checkpointing để vừa gọn 8 GB VRAM.
