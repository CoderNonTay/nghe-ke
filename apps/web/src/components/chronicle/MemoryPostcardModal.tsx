"use client";

import type { PostcardArchiveItem } from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CloseIcon } from "../demo/DemoIcons";
import {
  formatSealProvinceLabel,
  POSTCARD_HEIGHT,
  POSTCARD_WIDTH,
  type PostcardStyle,
  renderMemoryPostcard,
  resolveVietnamCanhLabel,
} from "./data/postcard-renderer";
import type { DemoTheme, PostcardPayload } from "./types";

export interface MemoryPostcardModalProps {
  payload: PostcardPayload | null;
  defaultTheme: DemoTheme;
  onClose: () => void;
  onRecordShareEvent?: (storyId: string) => void;
  onPostcardGenerated?: (item: PostcardArchiveItem) => void;
}

const STYLE_OPTIONS: readonly {
  readonly id: PostcardStyle;
  readonly label: string;
  readonly hint: string;
}[] = [
  { id: "giay-do", label: "Giấy Dó Cổ", hint: "Vân giấy thủ công ngà ấm" },
  { id: "son-mai", label: "Đêm Sơn Mài", hint: "Nền son then & ánh đèn dầu" },
];

function DownloadGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4.5v10.2M7.8 11.2 12 15.4l4.2-4.2M5 19h14"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CopyGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M5.5 15.5h-.8a1.7 1.7 0 0 1-1.7-1.7V5.2A1.7 1.7 0 0 1 4.7 3.5h8.6A1.7 1.7 0 0 1 15 5.2v.8"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CheckGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M5.5 12.5 10 17l8.5-9.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MemoryPostcardModal({
  payload,
  defaultTheme,
  onClose,
  onRecordShareEvent,
  onPostcardGenerated,
}: MemoryPostcardModalProps) {
  const [style, setStyle] = useState<PostcardStyle>(
    defaultTheme === "day" ? "giay-do" : "son-mai",
  );
  const [rendering, setRendering] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const copiedTimerRef = useRef(0);
  const savedTimerRef = useRef(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onRecordShareEventRef = useRef(onRecordShareEvent);
  onRecordShareEventRef.current = onRecordShareEvent;
  const onPostcardGeneratedRef = useRef(onPostcardGenerated);
  onPostcardGeneratedRef.current = onPostcardGenerated;

  const canhLabel = useMemo(() => resolveVietnamCanhLabel(), []);

  useEffect(() => {
    if (!payload) return;
    setStyle(defaultTheme === "day" ? "giay-do" : "son-mai");
    setCopied(false);
    setSavedNotice(false);
  }, [payload, defaultTheme]);

  useEffect(() => {
    if (!payload) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;

    setRendering(true);
    void renderMemoryPostcard(canvas, payload, style, canhLabel).finally(() => {
      if (!cancelled) {
        setRendering(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [payload, style, canhLabel]);

  useEffect(() => {
    if (!payload) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [payload]);

  useEffect(
    () => () => {
      window.clearTimeout(copiedTimerRef.current);
      window.clearTimeout(savedTimerRef.current);
    },
    [],
  );

  const handleDownloadPng = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const triggerDownload = (href: string, revokeAfter: boolean) => {
      const link = document.createElement("a");
      link.href = href;
      link.download = "nghe-ke-buu-thiep-9x16.png";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (revokeAfter) {
        window.setTimeout(() => URL.revokeObjectURL(href), 1500);
      }
      setSavedNotice(true);
      window.clearTimeout(savedTimerRef.current);
      savedTimerRef.current = window.setTimeout(() => setSavedNotice(false), 2400);
      if (payload?.storyId) {
        onRecordShareEventRef.current?.(payload.storyId);
      }
      if (payload) {
        onPostcardGeneratedRef.current?.({
          id: `${payload.kind}-${payload.storyId ?? payload.provinceCode}-${Date.now()}`,
          kind: payload.kind,
          title: payload.title,
          provinceCode: payload.provinceCode,
          provinceName: payload.provinceName,
          quote: payload.quote,
          createdAt: new Date().toISOString(),
        });
      }
    };

    try {
      if (typeof canvas.toBlob === "function") {
        canvas.toBlob((blob) => {
          if (blob) {
            triggerDownload(URL.createObjectURL(blob), true);
            return;
          }
          try {
            triggerDownload(canvas.toDataURL("image/png"), false);
          } catch {
            // Ignore in unsupported test envs
          }
        }, "image/png");
      } else {
        triggerDownload(canvas.toDataURL("image/png"), false);
      }
    } catch {
      // Ignore
    }
  }, [payload]);

  const handleCopyQuote = useCallback(async () => {
    if (!payload) return;
    const cleanQuote = payload.quote.trim() || payload.title;
    const formatted = `“${cleanQuote}” — ${payload.title} (${payload.placeLabel}, Nghe Kể)`;
    let ok = false;

    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(formatted);
        ok = true;
      } catch {
        ok = false;
      }
    }

    if (!ok && typeof document !== "undefined") {
      try {
        const ta = document.createElement("textarea");
        ta.value = formatted;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
      window.clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = window.setTimeout(() => setCopied(false), 2400);
      if (payload.storyId) {
        onRecordShareEventRef.current?.(payload.storyId);
      }
      onPostcardGeneratedRef.current?.({
        id: `${payload.kind}-${payload.storyId ?? payload.provinceCode}-${Date.now()}`,
        kind: payload.kind,
        title: payload.title,
        provinceCode: payload.provinceCode,
        provinceName: payload.provinceName,
        quote: payload.quote,
        createdAt: new Date().toISOString(),
      });
    }
  }, [payload]);

  if (!payload) return null;

  const sealSummary = `${formatSealProvinceLabel(payload.provinceName)} · ${canhLabel.toLocaleUpperCase("vi-VN")}`;

  return (
    <div className="chr-ritual-layer" data-ritual="postcard" data-theme={defaultTheme}>
      <button
        type="button"
        className="chr-ritual__scrim"
        aria-label="Đóng hộp thoại In Bưu Thiếp Ký Ức"
        tabIndex={-1}
        onClick={onClose}
      />

      <section
        className="chr-postcard chr-glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chr-postcard-title"
        data-theme={defaultTheme}
      >
        <header className="chr-postcard__head">
          <div className="chr-postcard__heading-group">
            <p className="chr-postcard__kicker chr-t-micro">Bưu thiếp ký ức · 9:16 (1080×1920)</p>
            <h2 id="chr-postcard-title" className="chr-postcard__title">
              In Bưu Thiếp Ký Ức 9:16
            </h2>
          </div>

          <button
            type="button"
            className="chr-ritual__close"
            onClick={onClose}
            aria-label="Đóng In Bưu Thiếp Ký Ức"
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <div className="chr-postcard__layout">
          <div className="chr-postcard__preview-col">
            <div className="chr-postcard__frame" data-style={style}>
              <canvas
                ref={canvasRef}
                width={POSTCARD_WIDTH}
                height={POSTCARD_HEIGHT}
                className="chr-postcard__canvas"
                aria-label={`Xem trước bưu thiếp 9:16 cho ${payload.title}`}
              />
              {rendering && (
                <span className="chr-postcard__rendering chr-t-micro" aria-live="polite">
                  Đang khắc bản in…
                </span>
              )}
            </div>
          </div>

          <div className="chr-postcard__controls-col">
            <div className="chr-postcard__meta">
              <p className="chr-postcard__story-name">{payload.title}</p>
              <p className="chr-postcard__place">{payload.placeLabel}</p>
              <p className="chr-postcard__seal-preview chr-t-micro">
                <span className="chr-postcard__seal-dot" aria-hidden="true" />
                <span>Dấu Son Ta: {sealSummary}</span>
              </p>
            </div>

            <div className="chr-postcard__section">
              <p className="chr-postcard__label chr-t-micro">Chất liệu ấn phẩm</p>
              <fieldset
                className="chr-postcard__style-switch"
                aria-label="Chọn chất liệu bưu thiếp Giấy Dó Cổ hoặc Đêm Sơn Mài"
              >
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className="chr-postcard__style-btn"
                    aria-pressed={style === opt.id}
                    onClick={() => setStyle(opt.id)}
                  >
                    <span className="chr-postcard__style-swatch" data-swatch={opt.id} aria-hidden="true" />
                    <span className="chr-postcard__style-copy">
                      <strong>{opt.label}</strong>
                      <span>{opt.hint}</span>
                    </span>
                  </button>
                ))}
              </fieldset>
            </div>

            <div className="chr-postcard__actions">
              <button
                type="button"
                className="chr-postcard__primary-btn"
                onClick={handleDownloadPng}
              >
                <DownloadGlyph />
                <span>{savedNotice ? "Đã tải ảnh PNG (9:16)" : "Tải ảnh PNG (9:16)"}</span>
              </button>

              <button
                type="button"
                className="chr-postcard__secondary-btn"
                onClick={() => void handleCopyQuote()}
              >
                {copied ? <CheckGlyph /> : <CopyGlyph />}
                <span>{copied ? "Đã sao chép" : "Sao chép trích dẫn"}</span>
              </button>
            </div>

            <p className="chr-postcard__footnote">
              Ảnh 1080×1920 kết xuất trực tiếp trên trình duyệt của bạn, giữ trọn vân Giấy Dó, nét chữ
              Newsreader và con dấu Son Ta 34 tỉnh/thành Việt Nam.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
