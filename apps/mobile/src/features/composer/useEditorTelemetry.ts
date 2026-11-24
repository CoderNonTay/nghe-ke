import { useCallback, useEffect, useRef } from "react";

/**
 * Ngưỡng tăng ký tự trong một sự kiện thay đổi duy nhất được xem là thao tác dán (docs/15 S4-02).
 * Nếu `delta > 30` ký tự trong một lần thay đổi, phần tăng thêm được cộng vào tổng ký tự dán.
 */
export const PASTE_BURST_CHAR_THRESHOLD = 30;

export interface EditorTelemetrySnapshot {
  /** Tỉ lệ ký tự dán trên tổng độ dài cuối cùng, luôn nằm trong đoạn [0, 1]. */
  readonly pasteRatio: number;
  /** Tổng số giây màn hình soạn thảo thực sự mở và hoạt động (số nguyên >= 0). */
  readonly composeSeconds: number;
}

export interface EditorTelemetryTrackerOptions {
  readonly now?: () => number;
  readonly pasteDeltaThreshold?: number;
  readonly initialLength?: number;
}

/**
 * Bộ đo chỉ số soạn thảo tôn trọng quyền riêng tư (docs/15 S4-02, Chính sách quyền riêng tư mục 2):
 * - CHỈ giữ các biến đếm số nguyên (độ dài trước/sau, tổng ký tự dán, thời gian mở màn hình).
 * - TUYỆT ĐỐI KHÔNG lưu nội dung văn bản, từng phím gõ, hay lịch sử chỉnh sửa.
 */
export class EditorTelemetryTracker {
  private readonly now: () => number;
  private readonly pasteDeltaThreshold: number;
  private previousLength: number;
  private currentLength: number;
  private pastedChars: number;
  private accumulatedActiveMs: number;
  private sessionStartedAtMs: number | null;

  constructor(options: EditorTelemetryTrackerOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.pasteDeltaThreshold = options.pasteDeltaThreshold ?? PASTE_BURST_CHAR_THRESHOLD;
    const safeInitial = Math.max(0, Math.floor(options.initialLength ?? 0));
    this.previousLength = safeInitial;
    this.currentLength = safeInitial;
    this.pastedChars = 0;
    this.accumulatedActiveMs = 0;
    this.sessionStartedAtMs = null;
  }

  /** Bắt đầu tính thời gian soạn thảo khi màn hình đang hiển thị. */
  startSession(): void {
    if (this.sessionStartedAtMs === null) {
      this.sessionStartedAtMs = this.now();
    }
  }

  /** Tạm dừng tính thời gian khi màn hình ẩn hoặc ứng dụng chuyển xuống nền. */
  pauseSession(): void {
    if (this.sessionStartedAtMs !== null) {
      const elapsed = Math.max(0, this.now() - this.sessionStartedAtMs);
      this.accumulatedActiveMs += elapsed;
      this.sessionStartedAtMs = null;
    }
  }

  /**
   * Ghi nhận độ dài mới của nội dung bài viết sau mỗi lần thay đổi.
   * Chỉ nhận con số độ dài; không nhận hay lưu chuỗi ký tự nào.
   */
  recordTextLengthChange(nextLength: number): void {
    const safeNext = Number.isFinite(nextLength) ? Math.max(0, Math.floor(nextLength)) : 0;
    const delta = safeNext - this.previousLength;
    if (delta > this.pasteDeltaThreshold) {
      this.pastedChars += delta;
    }
    this.previousLength = safeNext;
    this.currentLength = safeNext;
  }

  /**
   * Hàm tiện ích khi nối với `onChangeText`: chỉ đọc `nextText.length` rồi bỏ ngay tham chiếu chuỗi.
   */
  recordBodyChange(nextText: string): void {
    this.recordTextLengthChange(nextText.length);
  }

  /** Đặt lại bộ đếm khi bắt đầu bài viết mới hoặc sau khi gửi bài thành công. */
  reset(initialLength = 0): void {
    const safeInitial = Math.max(0, Math.floor(initialLength));
    this.previousLength = safeInitial;
    this.currentLength = safeInitial;
    this.pastedChars = 0;
    this.accumulatedActiveMs = 0;
    this.sessionStartedAtMs = this.sessionStartedAtMs !== null ? this.now() : null;
  }

  /**
   * Xuất ảnh chụp chỉ số thuần số học (`pasteRatio ∈ [0, 1]`, `composeSeconds >= 0`).
   * Tuyệt đối không chứa bất kỳ đoạn chữ hay thông tin phím gõ nào.
   */
  getSnapshot(): EditorTelemetrySnapshot {
    const activeMs =
      this.sessionStartedAtMs !== null
        ? this.accumulatedActiveMs + Math.max(0, this.now() - this.sessionStartedAtMs)
        : this.accumulatedActiveMs;

    const rawRatio =
      this.currentLength <= 0 ? 0 : Math.min(1, Math.max(0, this.pastedChars / this.currentLength));
    const pasteRatio = Math.round(rawRatio * 10_000) / 10_000;
    const composeSeconds = Math.max(0, Math.floor(activeMs / 1_000));

    return Object.freeze({
      pasteRatio,
      composeSeconds,
    });
  }
}

export interface UseEditorTelemetryOptions {
  readonly active?: boolean;
  readonly initialLength?: number;
}

export interface UseEditorTelemetryResult {
  readonly recordBodyChange: (nextText: string) => void;
  readonly startSession: () => void;
  readonly pauseSession: () => void;
  readonly getSnapshot: () => EditorTelemetrySnapshot;
  readonly reset: (initialLength?: number) => void;
}

/** Hook React thu chỉ số `paste_ratio` và `compose_seconds` cho trình soạn thảo 3 bước (S4-02). */
export function useEditorTelemetry(
  options: UseEditorTelemetryOptions = {},
): UseEditorTelemetryResult {
  const { active = true, initialLength = 0 } = options;
  const trackerRef = useRef<EditorTelemetryTracker | null>(null);

  if (trackerRef.current === null) {
    trackerRef.current = new EditorTelemetryTracker({ initialLength });
  }

  useEffect(() => {
    const tracker = trackerRef.current;
    if (tracker === null) return;
    if (active) {
      tracker.startSession();
    } else {
      tracker.pauseSession();
    }
    return () => {
      tracker.pauseSession();
    };
  }, [active]);

  const recordBodyChange = useCallback((nextText: string) => {
    trackerRef.current?.recordBodyChange(nextText);
  }, []);

  const startSession = useCallback(() => {
    trackerRef.current?.startSession();
  }, []);

  const pauseSession = useCallback(() => {
    trackerRef.current?.pauseSession();
  }, []);

  const getSnapshot = useCallback((): EditorTelemetrySnapshot => {
    return trackerRef.current?.getSnapshot() ?? { pasteRatio: 0, composeSeconds: 0 };
  }, []);

  const reset = useCallback((nextInitialLength = 0) => {
    trackerRef.current?.reset(nextInitialLength);
  }, []);

  return {
    recordBodyChange,
    startSession,
    pauseSession,
    getSnapshot,
    reset,
  };
}
