import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { VI_STRINGS } from "../../i18n/vi";

/** Thời gian tối đa (ms) một tọa độ GPS được coi là còn mới cho việc quét/mở khóa (docs/15 S3-01). */
export const LOCATION_MAX_FIX_AGE_MS = 15_000;
/** Nếu lần đọc đầu sai số > 100 m, theo dõi thêm tối đa 4 giây để chốt tín hiệu tốt hơn (trong hẻm sâu). */
export const LOCATION_REFINE_WINDOW_MS = 4_000;
/** Khoảng nghỉ giữa các lần lấy mẫu tinh chỉnh (ms). */
export const LOCATION_REFINE_INTERVAL_MS = 500;
/** Tổng thời gian chờ tối đa (ms) cho một lần lấy vị trí. */
export const LOCATION_TOTAL_TIMEOUT_MS = 10_000;
/** Sai số lớn nhất chấp nhận được theo hằng số nghiệp vụ (100 m). */
export const LOCATION_MAX_ACCURACY_M = BUSINESS_RULES.GPS_MAX_ACCEPTED_ACCURACY_M;

export type LocationOsPermissionStatus = "undetermined" | "granted" | "denied" | "blocked";

export interface LocationPermissionCheck {
  readonly status: LocationOsPermissionStatus;
  readonly canAskAgain: boolean;
}

export interface LocationPermissionRequestResult {
  readonly status: Exclude<LocationOsPermissionStatus, "undetermined">;
  readonly canAskAgain: boolean;
}

export interface GpsFix {
  readonly lat: number;
  readonly lng: number;
  readonly accuracy_m: number;
  readonly is_mock: boolean;
  /** Mốc thời gian (Unix epoch ms) khi thiết bị ghi nhận vị trí. */
  readonly timestampMs: number;
}

/**
 * Giao diện adapter tách biệt khỏi module native để dễ tiêm `expo-location` thật ở runtime
 * hoặc bản giả lập trong unit test trên Node (docs/15 S3-01).
 */
export interface LocationProviderAdapter {
  getPermissionStatus(): Promise<LocationPermissionCheck>;
  requestWhenInUsePermission(): Promise<LocationPermissionRequestResult>;
  getCurrentPosition(options?: { readonly timeoutMs?: number }): Promise<GpsFix>;
}

export type LocationPermissionPhase =
  | "idle"
  | "rationale"
  | "requesting"
  | "granted"
  | "denied"
  | "blocked"
  | "approximate"
  | "timeout";

export interface LocationPermissionState {
  readonly phase: LocationPermissionPhase;
  readonly rationaleVisible: boolean;
  readonly blockedVisible: boolean;
  /** Tọa độ chốt tức thời chỉ giữ trong RAM phiên quét hiện tại — KHÔNG lưu xuống đĩa hay lịch sử. */
  readonly fix: GpsFix | null;
  readonly message: string | null;
}

export interface LocationPermissionControllerOptions {
  readonly adapter: LocationProviderAdapter;
  readonly isAuthenticated?: () => boolean;
  /** Gọi khi người dùng cấp quyền thành công lúc đang đăng nhập để gửi `POST /me/consents` với `LOCATION`. */
  readonly onConsentGranted?: (consentType: "LOCATION") => void | Promise<void>;
  readonly now?: () => number;
  readonly sleep?: (ms: number) => Promise<void>;
  readonly refineWindowMs?: number;
  readonly refineIntervalMs?: number;
  readonly totalTimeoutMs?: number;
  readonly maxFixAgeMs?: number;
}

export interface LocationPermissionController {
  getState(): LocationPermissionState;
  subscribe(listener: () => void): () => void;
  /** Chỉ gọi khi người dùng CHỦ ĐỘNG bấm nút "Quét quanh đây" (không bao giờ gọi lúc mở app). */
  startScanIntent(): Promise<LocationPermissionState>;
  /** Gọi khi người dùng bấm "Đồng ý khám phá" trong LocationRationaleSheet. */
  confirmRationale(): Promise<LocationPermissionState>;
  dismissRationale(): void;
  dismissBlocked(): void;
  reset(): void;
}

export const LOCATION_MESSAGES = {
  denied:
    "Bạn có thể bật quyền vị trí bất cứ lúc nào khi muốn quét truyện quanh mình, hoặc mở khóa truyện từ xa bằng Đốm Lửa.",
  blocked:
    "Quyền vị trí đang bị tắt trong Cài đặt thiết bị. Hãy mở Cài đặt để bật lại khi cần, hoặc tiếp tục mở khóa truyện bằng Đốm Lửa.",
  approximate:
    "Vị trí hiện chỉ ở mức gần đúng (sai số trên 100 m). Hãy bật Vị trí chính xác trong Cài đặt hoặc ra chỗ thoáng hơn nhé.",
  stale:
    "Chưa lấy được tín hiệu vị trí mới nhất. Bạn thử ra nơi thoáng hơn hoặc mở truyện bằng Đốm Lửa nhé.",
  timeout: VI_STRINGS.locationPrompt.weakSignal,
} as const;

const INITIAL_STATE: LocationPermissionState = Object.freeze({
  phase: "idle",
  rationaleVisible: false,
  blockedVisible: false,
  fix: null,
  message: null,
});

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, Math.max(0, ms));
  });
}

function isValidGpsReading(fix: unknown): fix is GpsFix {
  if (typeof fix !== "object" || fix === null) return false;
  const candidate = fix as Record<string, unknown>;
  return (
    typeof candidate.lat === "number" &&
    Number.isFinite(candidate.lat) &&
    candidate.lat >= -90 &&
    candidate.lat <= 90 &&
    typeof candidate.lng === "number" &&
    Number.isFinite(candidate.lng) &&
    candidate.lng >= -180 &&
    candidate.lng <= 180 &&
    typeof candidate.accuracy_m === "number" &&
    Number.isFinite(candidate.accuracy_m) &&
    candidate.accuracy_m >= 0 &&
    typeof candidate.is_mock === "boolean" &&
    typeof candidate.timestampMs === "number" &&
    Number.isFinite(candidate.timestampMs)
  );
}

/**
 * Kiểm tra tọa độ GPS có đủ mới (không quá 15 giây) để dùng cho mở khóa hay không (docs/15 S3-01).
 */
export function isFixFresh(
  fix: Pick<GpsFix, "timestampMs">,
  nowMs: number = Date.now(),
  maxAgeMs: number = LOCATION_MAX_FIX_AGE_MS,
): boolean {
  if (!Number.isFinite(fix.timestampMs) || !Number.isFinite(nowMs)) return false;
  const ageMs = nowMs - fix.timestampMs;
  // Chấp nhận lệch đồng hồ hệ thống tối đa 5 giây về tương lai, nhưng tuyệt đối không dùng fix cũ hơn maxAgeMs
  return ageMs >= -5_000 && ageMs <= maxAgeMs;
}

class LocationTimeoutError extends Error {
  constructor() {
    super("Location request timed out");
    this.name = "LocationTimeoutError";
  }
}

/**
 * Máy trạng thái thuần điều khiển luồng xin quyền vị trí 2 bước (docs/15 S3-01):
 * - KHÔNG bao giờ hỏi quyền hệ điều hành lúc khởi tạo.
 * - Bước 1: hiện LocationRationaleSheet khi người dùng chủ động bấm "Quét quanh đây".
 * - Bước 2: xử lý đủ 5 nhánh `granted`, `denied`, `blocked`, `approximate`, `timeout`.
 * - Không lưu lịch sử vị trí, không ghi tọa độ vào log hay sự kiện đo lường (AGENTS.md Quy tắc 5).
 */
export function createLocationPermissionController(
  options: LocationPermissionControllerOptions,
): LocationPermissionController {
  const {
    adapter,
    isAuthenticated = () => false,
    onConsentGranted,
    now = () => Date.now(),
    sleep = defaultSleep,
    refineWindowMs = LOCATION_REFINE_WINDOW_MS,
    refineIntervalMs = LOCATION_REFINE_INTERVAL_MS,
    totalTimeoutMs = LOCATION_TOTAL_TIMEOUT_MS,
    maxFixAgeMs = LOCATION_MAX_FIX_AGE_MS,
  } = options;

  let state: LocationPermissionState = INITIAL_STATE;
  let consentRecordedInSession = false;
  const listeners = new Set<() => void>();

  function setState(next: LocationPermissionState): LocationPermissionState {
    state = Object.freeze({ ...next });
    for (const listener of listeners) {
      listener();
    }
    return state;
  }

  async function reportLocationConsentIfSignedIn(): Promise<void> {
    if (consentRecordedInSession || onConsentGranted === undefined || !isAuthenticated()) {
      return;
    }
    consentRecordedInSession = true;
    try {
      await onConsentGranted("LOCATION");
    } catch {
      // Lỗi mạng khi ghi nhận bằng chứng đồng ý không được làm gián đoạn trải nghiệm quét tại chỗ
      consentRecordedInSession = false;
    }
  }

  async function readPositionWithTimeout(timeoutMs: number): Promise<GpsFix> {
    if (timeoutMs <= 0) {
      throw new LocationTimeoutError();
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new LocationTimeoutError());
        }, timeoutMs);
      });
      return await Promise.race([adapter.getCurrentPosition({ timeoutMs }), timeoutPromise]);
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
  }

  async function acquireAccurateFreshFix(): Promise<LocationPermissionState> {
    const startedAt = now();
    const maxRefineAttempts = Math.max(
      1,
      Math.ceil(refineWindowMs / Math.max(1, refineIntervalMs)),
    );
    const maxStaleAttempts = 4;

    let refineStartedAt: number | null = null;
    let refineAttempts = 0;
    let staleAttempts = 0;
    let sawApproximate = false;
    let sawStaleOnly = false;

    while (true) {
      const elapsedTotal = now() - startedAt;
      const remainingTotal = totalTimeoutMs - elapsedTotal;
      if (remainingTotal <= 0) {
        break;
      }

      let reading: GpsFix;
      try {
        reading = await readPositionWithTimeout(remainingTotal);
      } catch {
        break;
      }

      if (!isValidGpsReading(reading)) {
        staleAttempts += 1;
        if (staleAttempts >= maxStaleAttempts) break;
        const waitMs = Math.min(refineIntervalMs, Math.max(0, totalTimeoutMs - (now() - startedAt)));
        if (waitMs <= 0) break;
        await sleep(waitMs);
        continue;
      }

      const currentNow = now();
      if (!isFixFresh(reading, currentNow, maxFixAgeMs)) {
        sawStaleOnly = true;
        staleAttempts += 1;
        if (staleAttempts >= maxStaleAttempts) {
          break;
        }
        const waitMs = Math.min(refineIntervalMs, Math.max(0, totalTimeoutMs - (now() - startedAt)));
        if (waitMs <= 0) break;
        await sleep(waitMs);
        continue;
      }

      sawStaleOnly = false;
      if (reading.accuracy_m <= LOCATION_MAX_ACCURACY_M) {
        return setState({
          phase: "granted",
          rationaleVisible: false,
          blockedVisible: false,
          fix: Object.freeze({ ...reading }),
          message: null,
        });
      }

      // Vị trí còn thô (accuracy_m > 100): tiếp tục tinh chỉnh thêm tối đa 4 giây trong ngân sách tổng 10 giây
      sawApproximate = true;
      if (refineStartedAt === null) {
        refineStartedAt = currentNow;
      }

      refineAttempts += 1;
      const refineElapsed = now() - refineStartedAt;
      const remainingRefine = refineWindowMs - refineElapsed;
      const remainingBudget = totalTimeoutMs - (now() - startedAt);
      if (
        refineAttempts > maxRefineAttempts ||
        remainingRefine <= 0 ||
        remainingBudget <= 0
      ) {
        break;
      }

      await sleep(Math.min(refineIntervalMs, remainingRefine, remainingBudget));
    }

    if (sawApproximate) {
      return setState({
        phase: "approximate",
        rationaleVisible: false,
        blockedVisible: true,
        fix: null,
        message: LOCATION_MESSAGES.approximate,
      });
    }

    return setState({
      phase: "timeout",
      rationaleVisible: false,
      blockedVisible: false,
      fix: null,
      message: sawStaleOnly ? LOCATION_MESSAGES.stale : LOCATION_MESSAGES.timeout,
    });
  }

  return {
    getState(): LocationPermissionState {
      return state;
    },

    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    async startScanIntent(): Promise<LocationPermissionState> {
      const current = await adapter.getPermissionStatus();

      if (current.status === "blocked" || (current.status === "denied" && !current.canAskAgain)) {
        return setState({
          phase: "blocked",
          rationaleVisible: false,
          blockedVisible: true,
          fix: null,
          message: LOCATION_MESSAGES.blocked,
        });
      }

      if (current.status === "granted") {
        setState({
          phase: "requesting",
          rationaleVisible: false,
          blockedVisible: false,
          fix: null,
          message: null,
        });
        await reportLocationConsentIfSignedIn();
        return acquireAccurateFreshFix();
      }

      // Chưa hỏi quyền hoặc bị từ chối tạm (canAskAgain = true): chỉ hiện thẻ giải thích của app trước
      return setState({
        phase: "rationale",
        rationaleVisible: true,
        blockedVisible: false,
        fix: null,
        message: null,
      });
    },

    async confirmRationale(): Promise<LocationPermissionState> {
      setState({
        phase: "requesting",
        rationaleVisible: false,
        blockedVisible: false,
        fix: null,
        message: null,
      });

      const permission = await adapter.requestWhenInUsePermission();

      if (
        permission.status === "blocked" ||
        (permission.status === "denied" && !permission.canAskAgain)
      ) {
        return setState({
          phase: "blocked",
          rationaleVisible: false,
          blockedVisible: true,
          fix: null,
          message: LOCATION_MESSAGES.blocked,
        });
      }

      if (permission.status === "denied") {
        return setState({
          phase: "denied",
          rationaleVisible: false,
          blockedVisible: false,
          fix: null,
          message: LOCATION_MESSAGES.denied,
        });
      }

      await reportLocationConsentIfSignedIn();
      return acquireAccurateFreshFix();
    },

    dismissRationale(): void {
      if (state.rationaleVisible) {
        setState({
          ...state,
          phase: state.phase === "rationale" ? "idle" : state.phase,
          rationaleVisible: false,
        });
      }
    },

    dismissBlocked(): void {
      if (state.blockedVisible) {
        setState({
          ...state,
          blockedVisible: false,
        });
      }
    },

    reset(): void {
      setState(INITIAL_STATE);
    },
  };
}

export interface UseLocationPermissionResult {
  readonly state: LocationPermissionState;
  readonly startScanIntent: () => Promise<LocationPermissionState>;
  readonly confirmRationale: () => Promise<LocationPermissionState>;
  readonly dismissRationale: () => void;
  readonly dismissBlocked: () => void;
  readonly reset: () => void;
}

/**
 * Hook React bọc máy trạng thái xin quyền vị trí 2 bước (S3-01).
 * Đảm bảo KHÔNG tự hỏi quyền khi component mount; chỉ kích hoạt khi gọi `startScanIntent()`.
 */
export function useLocationPermission(
  options: LocationPermissionControllerOptions,
): UseLocationPermissionResult {
  const {
    adapter,
    refineWindowMs,
    refineIntervalMs,
    totalTimeoutMs,
    maxFixAgeMs,
  } = options;
  const latestOptionsRef = useRef(options);
  latestOptionsRef.current = options;

  const controller = useMemo(
    () =>
      createLocationPermissionController({
        adapter,
        isAuthenticated: () => latestOptionsRef.current.isAuthenticated?.() ?? false,
        onConsentGranted: (consentType) => latestOptionsRef.current.onConsentGranted?.(consentType),
        now: () => latestOptionsRef.current.now?.() ?? Date.now(),
        sleep: (ms) =>
          latestOptionsRef.current.sleep !== undefined
            ? latestOptionsRef.current.sleep(ms)
            : defaultSleep(ms),
        refineWindowMs,
        refineIntervalMs,
        totalTimeoutMs,
        maxFixAgeMs,
      }),
    [adapter, maxFixAgeMs, refineIntervalMs, refineWindowMs, totalTimeoutMs],
  );

  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getState,
  );

  useEffect(() => {
    return () => {
      controller.reset();
    };
  }, [controller]);

  return {
    state,
    startScanIntent: controller.startScanIntent,
    confirmRationale: controller.confirmRationale,
    dismissRationale: controller.dismissRationale,
    dismissBlocked: controller.dismissBlocked,
    reset: controller.reset,
  };
}

interface ExpoLocationModuleLike {
  getForegroundPermissionsAsync(): Promise<{
    readonly status?: string;
    readonly canAskAgain?: boolean;
  }>;
  requestForegroundPermissionsAsync(): Promise<{
    readonly status?: string;
    readonly canAskAgain?: boolean;
  }>;
  getCurrentPositionAsync(options?: Record<string, unknown>): Promise<{
    readonly coords?: {
      readonly latitude?: number;
      readonly longitude?: number;
      readonly accuracy?: number | null;
    };
    readonly mocked?: boolean;
    readonly timestamp?: number;
  }>;
}

interface NavigatorGeolocationLike {
  getCurrentPosition(
    success: (pos: {
      readonly coords: {
        readonly latitude: number;
        readonly longitude: number;
        readonly accuracy: number;
      };
      readonly timestamp?: number;
    }) => void,
    error: (err: unknown) => void,
    options?: { readonly enableHighAccuracy?: boolean; readonly timeout?: number; readonly maximumAge?: number },
  ): void;
}

function isExpoLocationModuleLike(value: unknown): value is ExpoLocationModuleLike {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.getForegroundPermissionsAsync === "function" &&
    typeof candidate.requestForegroundPermissionsAsync === "function" &&
    typeof candidate.getCurrentPositionAsync === "function"
  );
}

function mapExpoPermissionStatus(
  status: string | undefined,
  canAskAgain: boolean | undefined,
): LocationPermissionCheck {
  if (status === "granted") {
    return { status: "granted", canAskAgain: true };
  }
  if (status === "undetermined") {
    return { status: "undetermined", canAskAgain: canAskAgain !== false };
  }
  if (canAskAgain === false) {
    return { status: "blocked", canAskAgain: false };
  }
  return { status: "denied", canAskAgain: true };
}

function loadRuntimeExpoLocation(): ExpoLocationModuleLike | null {
  const globalRecord = globalThis as Record<string, unknown>;
  if (typeof globalRecord.require === "function") {
    try {
      const moduleName = ["expo", "location"].join("-");
      const loaded = (globalRecord.require as (name: string) => unknown)(moduleName);
      if (isExpoLocationModuleLike(loaded)) return loaded;
    } catch {
      // Không có module expo-location ở môi trường hiện tại
    }
  }
  return null;
}

function getRuntimeNavigatorGeolocation(): NavigatorGeolocationLike | null {
  const nav = (globalThis as { navigator?: { geolocation?: unknown } }).navigator;
  if (
    nav !== undefined &&
    nav !== null &&
    typeof nav.geolocation === "object" &&
    nav.geolocation !== null &&
    typeof (nav.geolocation as Record<string, unknown>).getCurrentPosition === "function"
  ) {
    return nav.geolocation as NavigatorGeolocationLike;
  }
  return null;
}

/**
 * Tạo `LocationProviderAdapter` tự nhận diện `expo-location` (khi đã gắn trên dev-client/production)
 * hoặc `navigator.geolocation` ở runtime mà không làm hỏng bộ test Node.
 */
export function createRuntimeLocationAdapter(): LocationProviderAdapter {
  let cachedGeoPermission: LocationOsPermissionStatus = "undetermined";

  return {
    async getPermissionStatus(): Promise<LocationPermissionCheck> {
      const expoLoc = loadRuntimeExpoLocation();
      if (expoLoc !== null) {
        const res = await expoLoc.getForegroundPermissionsAsync();
        return mapExpoPermissionStatus(res.status, res.canAskAgain);
      }
      if (getRuntimeNavigatorGeolocation() !== null) {
        return {
          status: cachedGeoPermission,
          canAskAgain: cachedGeoPermission !== "blocked",
        };
      }
      return { status: "undetermined", canAskAgain: true };
    },

    async requestWhenInUsePermission(): Promise<LocationPermissionRequestResult> {
      const expoLoc = loadRuntimeExpoLocation();
      if (expoLoc !== null) {
        const res = await expoLoc.requestForegroundPermissionsAsync();
        const mapped = mapExpoPermissionStatus(res.status, res.canAskAgain);
        return {
          status: mapped.status === "undetermined" ? "denied" : mapped.status,
          canAskAgain: mapped.canAskAgain,
        };
      }
      if (getRuntimeNavigatorGeolocation() !== null) {
        cachedGeoPermission = "granted";
        return { status: "granted", canAskAgain: true };
      }
      return { status: "denied", canAskAgain: true };
    },

    async getCurrentPosition(options?: { readonly timeoutMs?: number }): Promise<GpsFix> {
      const expoLoc = loadRuntimeExpoLocation();
      if (expoLoc !== null) {
        const pos = await expoLoc.getCurrentPositionAsync({
          accuracy: 5, // Location.Accuracy.High
        });
        const lat = pos.coords?.latitude;
        const lng = pos.coords?.longitude;
        if (typeof lat !== "number" || typeof lng !== "number") {
          throw new Error("Invalid coordinates from expo-location");
        }
        return {
          lat,
          lng,
          accuracy_m: typeof pos.coords?.accuracy === "number" ? pos.coords.accuracy : 999,
          is_mock: pos.mocked === true,
          timestampMs: typeof pos.timestamp === "number" ? pos.timestamp : Date.now(),
        };
      }

      const geo = getRuntimeNavigatorGeolocation();
      if (geo !== null) {
        return await new Promise<GpsFix>((resolve, reject) => {
          geo.getCurrentPosition(
            (pos) => {
              resolve({
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
                accuracy_m: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 999,
                is_mock: false,
                timestampMs: typeof pos.timestamp === "number" ? pos.timestamp : Date.now(),
              });
            },
            (err) => {
              reject(err);
            },
            {
              enableHighAccuracy: true,
              timeout: options?.timeoutMs ?? LOCATION_TOTAL_TIMEOUT_MS,
              maximumAge: 0,
            },
          );
        });
      }

      throw new Error("Location provider unavailable");
    },
  };
}
