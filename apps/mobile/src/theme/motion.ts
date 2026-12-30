import { useEffect, useState } from "react";
import { AccessibilityInfo, Easing, Platform, Vibration } from "react-native";

export const HOLD_TO_UNLOCK_DURATION_MS = 950;
export const HOLD_REWIND_DURATION_MS = 220;
export const MAP_3D_PITCH_DEG = 28;
export const MAP_FLAT_PITCH_DEG = 0;

/**
 * Mốc thời lượng chuẩn hóa theo kỹ nghệ `suite.vita.day` + `animate-expo`:
 * - Mọi phản hồi chạm nhanh dưới 150ms; chuyển trạng thái UI dưới 300ms.
 * - Vòng thở trạng thái sống (`pulseLoop`) giữ nhịp trầm 2000ms.
 */
export const MOTION_DURATIONS = {
  pressInMs: 95,
  fastMs: 150,
  standardMs: 220,
  sheetScrimMs: 200,
  pulseLoopMs: 2000,
  staggerStepMs: 42,
  staggerMaxItems: 6,
} as const;

/**
 * Cấu hình lò xo UI-thread (`useNativeDriver: true`), gồm 4 đường cong chuẩn Vita
 * (`vitaSnappy`, `vitaBouncy`, `vitaSmooth`, `vitaGentle`) và các preset nghi lễ hiện có.
 */
export const SPRING_CONFIGS = {
  sheet: { tension: 260, friction: 28 },
  sealPress: { tension: 340, friction: 22 },
  cardStack: { tension: 280, friction: 26 },
  cardTilt: { tension: 240, friction: 20 },
  medallion: { tension: 180, friction: 18 },
  oracleFlip: { tension: 190, friction: 20 },
  /** Nảy gọn, dứt khoát cho nút bấm, viên thuốc segmented control & công tắc trượt. */
  vitaSnappy: { tension: 360, friction: 26 },
  /** Đàn hồi nhẹ có chủ đích cho tab vừa chọn & khoảnh khắc tương tác đặc biệt. */
  vitaBouncy: { tension: 290, friction: 18 },
  /** Trầm êm, không lố đà cho ngăn kéo modal, thẻ xem trước & khối nội dung xuất hiện. */
  vitaSmooth: { tension: 220, friction: 26 },
  /** Chậm rãi, nhẹ nhàng cho chuyển động nền & thanh tiến độ. */
  vitaGentle: { tension: 150, friction: 22 },
} as const;

/**
 * Đường cong chuẩn Vita (`cubic-bezier(0.24, 1, 0.4, 1)` — vào nhanh, đáp êm)
 * có fallback an toàn cho môi trường Vitest khi `Easing` bị mock tối giản.
 */
export function getVitaStandardEasing(): ((value: number) => number) | undefined {
  if (typeof Easing?.bezier === "function") {
    return Easing.bezier(0.24, 1, 0.4, 1);
  }
  if (typeof Easing?.out === "function" && typeof Easing?.cubic === "function") {
    return Easing.out(Easing.cubic);
  }
  return undefined;
}

/**
 * Đường cong trượt đóng ngăn kéo êm (`cubic-bezier(0.32, 0.72, 0, 1)`).
 */
export function getSheetEaseOut(): ((value: number) => number) | undefined {
  if (typeof Easing?.bezier === "function") {
    return Easing.bezier(0.32, 0.72, 0, 1);
  }
  return getVitaStandardEasing();
}

/**
 * Lực cản dây chun (rubber-band damping) khi người dùng kéo vượt biên trên/dưới ngăn kéo,
 * tránh cảm giác đụng tường cứng nhưng không bao giờ vượt quá `maxOvershoot`.
 */
export function computeRubberBandOffset(
  rawValue: number,
  minBound: number,
  maxBound: number,
  resistance = 0.28,
  maxOvershoot = 44,
): number {
  if (!Number.isFinite(rawValue)) return minBound;
  const safeResistance = Math.max(0.05, Math.min(0.8, resistance));
  const safeCap = Math.max(8, maxOvershoot);

  if (rawValue < minBound) {
    const excess = minBound - rawValue;
    const damped = (safeCap * excess * safeResistance) / (safeCap + excess * safeResistance);
    return minBound - damped;
  }
  if (rawValue > maxBound) {
    const excess = rawValue - maxBound;
    const damped = (safeCap * excess * safeResistance) / (safeCap + excess * safeResistance);
    return maxBound + damped;
  }
  return rawValue;
}

/**
 * Tính độ trễ so le (stagger) có giới hạn tối đa `maxItems` mục đầu tiên,
 * tránh phát lại trễ khó chịu trên danh sách dài.
 */
export function computeStaggerDelayMs(
  index: number,
  stepMs: number = MOTION_DURATIONS.staggerStepMs,
  maxItems: number = MOTION_DURATIONS.staggerMaxItems,
): number {
  if (!Number.isFinite(index) || index <= 0) return 0;
  const capped = Math.min(Math.floor(index), Math.max(0, maxItems));
  return capped * Math.max(0, stepMs);
}

export type SheetDetent = "collapsed" | "peek" | "expanded";

export interface SheetDetentOffsets {
  readonly collapsed: number;
  readonly peek: number;
  readonly expanded: number;
}

export const DEFAULT_SHEET_DETENT: SheetDetent = "collapsed";

/**
 * Tính toán vị trí translateY (px từ đỉnh ngăn kéo ở trạng thái mở rộng) cho 3 nấc:
 * - `expanded`: 0 (mở cao 68% chiều cao khung nhìn)
 * - `peek`: chừa >= 65% bản đồ thoáng phía trên (~28% chiều cao cho thẻ xem trước)
 * - `collapsed`: thu gọn chỉ còn thanh kéo + tóm tắt (~96px, chừa >= 72% bản đồ thoáng)
 */
export function computeSheetDetentOffsets(viewportHeight: number): SheetDetentOffsets {
  const safeHeight =
    Number.isFinite(viewportHeight) && viewportHeight >= 360 ? viewportHeight : 844;
  const sheetHeight = Math.round(safeHeight * 0.68);
  const peekVisible = Math.min(248, Math.max(196, Math.round(safeHeight * 0.28)));
  const collapsedVisible = 96;

  const expanded = 0;
  const peek = Math.max(72, sheetHeight - peekVisible);
  const collapsed = Math.max(peek + 56, sheetHeight - collapsedVisible);

  return { collapsed, peek, expanded };
}

/**
 * Quyết định nấc dừng kế tiếp dựa trên nấc hiện tại, quãng kéo dọc (`dy`) và vận tốc (`vy`).
 * Quy ước giống PanResponder: `dy < 0` / `vy < 0` là kéo lên mở rộng; `dy > 0` / `vy > 0` là kéo xuống thu gọn.
 */
export function resolveNextDetent(
  current: SheetDetent,
  dy: number,
  vy: number,
): SheetDetent {
  const safeDy = Number.isFinite(dy) ? dy : 0;
  const safeVy = Number.isFinite(vy) ? vy : 0;

  if (safeDy <= -190 || (safeVy <= -0.95 && safeDy <= -40)) {
    return "expanded";
  }
  if (safeDy >= 190 || (safeVy >= 0.95 && safeDy >= 40)) {
    return "collapsed";
  }

  const pullingUp = safeVy <= -0.35 || safeDy <= -52;
  const pullingDown = safeVy >= 0.35 || safeDy >= 52;

  if (pullingUp) {
    if (current === "collapsed") return "peek";
    if (current === "peek") return "expanded";
    return "expanded";
  }

  if (pullingDown) {
    if (current === "expanded") return "peek";
    if (current === "peek") return "collapsed";
    return "collapsed";
  }

  return current;
}

/**
 * Theo dõi cài đặt Giảm chuyển động của hệ điều hành (`AccessibilityInfo`),
 * luôn an toàn khi `AccessibilityInfo` bị mock một phần trong Vitest Node.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    let active = true;

    const checker = AccessibilityInfo?.isReduceMotionEnabled;
    if (typeof checker === "function") {
      try {
        void Promise.resolve(checker())
          .then((enabled) => {
            if (active && typeof enabled === "boolean") {
              setReduced(enabled);
            }
          })
          .catch(() => undefined);
      } catch {
        // Bỏ qua an toàn khi mock không trả Promise
      }
    }

    const addListener = AccessibilityInfo?.addEventListener;
    if (typeof addListener === "function") {
      try {
        const subscription = addListener("reduceMotionChanged", (enabled: boolean) => {
          if (active && typeof enabled === "boolean") {
            setReduced(enabled);
          }
        });
        return () => {
          active = false;
          subscription?.remove?.();
        };
      } catch {
        return () => {
          active = false;
        };
      }
    }

    return () => {
      active = false;
    };
  }, []);

  return reduced;
}

/** Phản hồi rung nhẹ khi hoàn tất khai ấn hoặc chốt thao tác; luôn bọc an toàn cho môi trường test/web. */
export function triggerGentleTactilePulse(reduceMotion: boolean, durationMs = 24): void {
  if (reduceMotion) return;
  try {
    if (Platform?.OS === "ios" || Platform?.OS === "android") {
      Vibration?.vibrate?.(durationMs);
    }
  } catch {
    // Bỏ qua nếu môi trường không hỗ trợ rung
  }
}
