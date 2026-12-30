import { BUSINESS_RULES } from "@nghe-ke/shared";
import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import type { AppStateStatus } from "react-native";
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
  /** Đọc nhanh vị trí gần nhất đã có trên OS khi tải trước cho bản đồ (không lưu lịch sử). */
  getLastKnownPosition?(): Promise<GpsFix | null>;
  /** Đọc vị trí cân bằng (`Accuracy.Balanced`) để định tâm bản đồ mượt và tiết kiệm pin. */
  getBalancedPosition?(options?: { readonly timeoutMs?: number }): Promise<GpsFix>;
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
  /** Tọa độ chốt tức thời chỉ giữ 1 bản ghi duy nhất trong RAM — KHÔNG lưu xuống đĩa hay lịch sử (Quy tắc 5). */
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

export interface InitializeOnMapMountOptions {
  readonly autoRequest?: boolean;
}

export interface LocationPermissionController {
  getState(): LocationPermissionState;
  subscribe(listener: () => void): () => void;
  /** Xin quyền foreground một lần mỗi phiên khi mở Bản Đồ (nếu undetermined) và tải sẵn vị trí lên bản đồ 2D. */
  initializeOnMapMount(options?: InitializeOnMapMountOptions): Promise<LocationPermissionState>;
  /** Kiểm tra lại quyền OS (khi quay lại từ Cài đặt) và tải sẵn tọa độ nếu đã được cấp quyền. */
  refreshPermissionStatus(): Promise<LocationPermissionState>;
  /** Luồng xin quyền 2 bước khi người dùng chủ động bấm nút "Quét quanh đây" hoặc mở khóa thực địa. */
  startScanIntent(): Promise<LocationPermissionState>;
  /** Gọi khi người dùng bấm "Đồng ý khám phá" trong LocationRationaleSheet. */
  confirmRationale(): Promise<LocationPermissionState>;
  openBlockedSheet(): void;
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

/** Ghi nhớ trong phiên (module-scope ngoài React state) để không hỏi lặp lại sau khi người dùng đã từ chối ở Bản Đồ. */
let sessionDismissed = false;

export function getMapLocationSessionDismissed(): boolean {
  return sessionDismissed;
}

export function resetMapLocationSessionDismissed(): void {
  sessionDismissed = false;
}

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
 * Máy trạng thái thuần điều khiển luồng quyền vị trí & tải sẵn tọa độ duy nhất trong RAM (docs/04, docs/09, docs/15 S3-01):
 * - Hỗ trợ `initializeOnMapMount` xin quyền foreground một lần mỗi phiên trên Bản Đồ và tải sẵn tọa độ (lastKnown -> Balanced).
 * - Giữ nguyên luồng 2 bước `startScanIntent` -> `LocationRationaleSheet` -> `confirmRationale` cho hành động quét/mở khóa.
 * - Tự làm mới trạng thái khi app quay lại tiền cảnh (`AppState` `"active"`).
 * - Không bao giờ lưu lịch sử vị trí; chỉ giữ 1 `fix` duy nhất bị ghi đè mỗi lần đọc (AGENTS.md Quy tắc 5).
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
  let preloadPromise: Promise<LocationPermissionState> | null = null;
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
      // Lỗi mạng khi ghi nhận bằng chứng đồng ý không được làm gián đoạn trải nghiệm trên máy
      consentRecordedInSession = false;
    }
  }

  async function readPositionWithTimeout(
    reader: (opts?: { readonly timeoutMs?: number }) => Promise<GpsFix>,
    timeoutMs: number,
  ): Promise<GpsFix> {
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
      return await Promise.race([reader({ timeoutMs }), timeoutPromise]);
    } finally {
      if (timer !== null) {
        clearTimeout(timer);
      }
    }
  }

  async function preloadGrantedFix(): Promise<LocationPermissionState> {
    if (preloadPromise !== null) {
      return preloadPromise;
    }

    preloadPromise = (async () => {
      await reportLocationConsentIfSignedIn();

      if (adapter.getLastKnownPosition !== undefined) {
        try {
          const lastKnown = await adapter.getLastKnownPosition();
          if (isValidGpsReading(lastKnown)) {
            setState({
              phase: "granted",
              rationaleVisible: false,
              blockedVisible: false,
              fix: Object.freeze({ ...lastKnown }),
              message: null,
            });
          }
        } catch {
          // Bỏ qua lỗi getLastKnownPosition để tiếp tục lấy vị trí hiện tại
        }
      }

      try {
        const balancedFn = adapter.getBalancedPosition;
        const balancedReader =
          balancedFn !== undefined
            ? (opts?: { readonly timeoutMs?: number }) => balancedFn(opts)
            : (opts?: { readonly timeoutMs?: number }) => adapter.getCurrentPosition(opts);
        const current = await readPositionWithTimeout(balancedReader, totalTimeoutMs);
        if (isValidGpsReading(current)) {
          return setState({
            phase: "granted",
            rationaleVisible: false,
            blockedVisible: false,
            // Ghi đè duy nhất 1 latestFix trong RAM — tuyệt đối không giữ mảng lịch sử
            fix: Object.freeze({ ...current }),
            message: null,
          });
        }
      } catch {
        // Nếu đã có lastKnown hợp lệ thì giữ nguyên trạng thái granted
        if (state.fix !== null) {
          return state;
        }
      }

      return setState({
        phase: "granted",
        rationaleVisible: false,
        blockedVisible: false,
        fix: state.fix,
        message: null,
      });
    })().finally(() => {
      preloadPromise = null;
    });

    return preloadPromise;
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
        reading = await readPositionWithTimeout(
          (opts) => adapter.getCurrentPosition(opts),
          remainingTotal,
        );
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

    async initializeOnMapMount(
      mountOptions: InitializeOnMapMountOptions = {},
    ): Promise<LocationPermissionState> {
      const autoRequest = mountOptions.autoRequest ?? true;
      const current = await adapter.getPermissionStatus();

      if (current.status === "granted") {
        return preloadGrantedFix();
      }

      if (current.status === "blocked" || (current.status === "denied" && !current.canAskAgain)) {
        return setState({
          phase: "blocked",
          rationaleVisible: false,
          blockedVisible: false,
          fix: null,
          message: LOCATION_MESSAGES.blocked,
        });
      }

      if (current.status === "undetermined" && autoRequest && !sessionDismissed) {
        sessionDismissed = true;
        setState({
          phase: "requesting",
          rationaleVisible: false,
          blockedVisible: false,
          fix: state.fix,
          message: null,
        });

        const perm = await adapter.requestWhenInUsePermission();
        if (perm.status === "granted") {
          sessionDismissed = false;
          return preloadGrantedFix();
        }
        if (perm.status === "blocked" || (perm.status === "denied" && !perm.canAskAgain)) {
          return setState({
            phase: "blocked",
            rationaleVisible: false,
            blockedVisible: false,
            fix: null,
            message: LOCATION_MESSAGES.blocked,
          });
        }
        return setState({
          phase: "denied",
          rationaleVisible: false,
          blockedVisible: false,
          fix: null,
          message: LOCATION_MESSAGES.denied,
        });
      }

      if (current.status === "denied") {
        return setState({
          phase: "denied",
          rationaleVisible: false,
          blockedVisible: false,
          fix: null,
          message: LOCATION_MESSAGES.denied,
        });
      }

      return state;
    },

    async refreshPermissionStatus(): Promise<LocationPermissionState> {
      const current = await adapter.getPermissionStatus();
      if (current.status === "granted") {
        if (state.fix !== null && isFixFresh(state.fix, now(), maxFixAgeMs)) {
          return setState({
            phase: "granted",
            rationaleVisible: false,
            blockedVisible: false,
            fix: state.fix,
            message: null,
          });
        }
        return preloadGrantedFix();
      }
      if (current.status === "blocked" || (current.status === "denied" && !current.canAskAgain)) {
        return setState({
          phase: "blocked",
          rationaleVisible: false,
          blockedVisible: state.blockedVisible,
          fix: null,
          message: LOCATION_MESSAGES.blocked,
        });
      }
      if (current.status === "denied") {
        return setState({
          phase: "denied",
          rationaleVisible: false,
          blockedVisible: false,
          fix: null,
          message: LOCATION_MESSAGES.denied,
        });
      }
      return state;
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

    openBlockedSheet(): void {
      setState({
        ...state,
        blockedVisible: true,
      });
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
  readonly initializeOnMapMount: (
    options?: InitializeOnMapMountOptions,
  ) => Promise<LocationPermissionState>;
  readonly refreshPermissionStatus: () => Promise<LocationPermissionState>;
  readonly startScanIntent: () => Promise<LocationPermissionState>;
  readonly confirmRationale: () => Promise<LocationPermissionState>;
  readonly openBlockedSheet: () => void;
  readonly dismissRationale: () => void;
  readonly dismissBlocked: () => void;
  readonly reset: () => void;
}

/**
 * Hook React bọc máy trạng thái xin quyền vị trí, tải sẵn GPS lên bản đồ
 * và tự lắng nghe `AppState` `"active"` để cập nhật quyền khi người dùng quay lại từ Cài đặt.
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
    let active = true;
    let subscription: { remove: () => void } | null = null;

    void import("react-native")
      .then((rn) => {
        if (!active || typeof rn.AppState?.addEventListener !== "function") return;
        subscription = rn.AppState.addEventListener("change", (nextState: AppStateStatus) => {
          if (nextState === "active") {
            void controller.refreshPermissionStatus();
          }
        });
      })
      .catch(() => undefined);

    return () => {
      active = false;
      subscription?.remove();
      controller.reset();
    };
  }, [controller]);

  return {
    state,
    initializeOnMapMount: controller.initializeOnMapMount,
    refreshPermissionStatus: controller.refreshPermissionStatus,
    startScanIntent: controller.startScanIntent,
    confirmRationale: controller.confirmRationale,
    openBlockedSheet: controller.openBlockedSheet,
    dismissRationale: controller.dismissRationale,
    dismissBlocked: controller.dismissBlocked,
    reset: controller.reset,
  };
}

interface ExpoLocationObjectLike {
  readonly coords?: {
    readonly latitude?: number;
    readonly longitude?: number;
    readonly accuracy?: number | null;
  };
  readonly mocked?: boolean;
  readonly timestamp?: number;
}

interface ExpoLocationModuleLike {
  readonly Accuracy?: {
    readonly Balanced?: number;
    readonly High?: number;
  };
  getForegroundPermissionsAsync(): Promise<{
    readonly status?: string;
    readonly canAskAgain?: boolean;
  }>;
  requestForegroundPermissionsAsync(): Promise<{
    readonly status?: string;
    readonly canAskAgain?: boolean;
  }>;
  getLastKnownPositionAsync?(options?: Record<string, unknown>): Promise<ExpoLocationObjectLike | null>;
  getCurrentPositionAsync(options?: Record<string, unknown>): Promise<ExpoLocationObjectLike>;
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
    options?: {
      readonly enableHighAccuracy?: boolean;
      readonly timeout?: number;
      readonly maximumAge?: number;
    },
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

function toGpsFixFromExpoLocation(pos: ExpoLocationObjectLike): GpsFix {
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

async function loadRuntimeExpoLocation(): Promise<ExpoLocationModuleLike | null> {
  try {
    const loaded: unknown = await import("expo-location");
    if (isExpoLocationModuleLike(loaded)) return loaded;
    const defaultExport =
      typeof loaded === "object" && loaded !== null && "default" in loaded
        ? (loaded as { default: unknown }).default
        : null;
    if (isExpoLocationModuleLike(defaultExport)) return defaultExport;
  } catch {
    // Không có module native expo-location ở môi trường Node/Vitest khi chưa mock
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
 * Tạo `LocationProviderAdapter` dùng `expo-location` thật ở runtime (hỗ trợ cả `getLastKnownPositionAsync`,
 * `Accuracy.Balanced` để preload bản đồ và `Accuracy.High` khi mở khóa thực địa) hoặc `navigator.geolocation`.
 */
export function createRuntimeLocationAdapter(): LocationProviderAdapter {
  let cachedGeoPermission: LocationOsPermissionStatus = "undetermined";

  async function readWithExpoAccuracy(accuracyLevel: "balanced" | "high", timeoutMs?: number): Promise<GpsFix> {
    const expoLoc = await loadRuntimeExpoLocation();
    if (expoLoc !== null) {
      const accuracy =
        accuracyLevel === "balanced"
          ? (expoLoc.Accuracy?.Balanced ?? 3)
          : (expoLoc.Accuracy?.High ?? 5);
      const pos = await expoLoc.getCurrentPositionAsync({ accuracy });
      return toGpsFixFromExpoLocation(pos);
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
            enableHighAccuracy: accuracyLevel === "high",
            timeout: timeoutMs ?? LOCATION_TOTAL_TIMEOUT_MS,
            maximumAge: accuracyLevel === "balanced" ? 15_000 : 0,
          },
        );
      });
    }

    throw new Error("Location provider unavailable");
  }

  return {
    async getPermissionStatus(): Promise<LocationPermissionCheck> {
      const expoLoc = await loadRuntimeExpoLocation();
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
      const expoLoc = await loadRuntimeExpoLocation();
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

    async getLastKnownPosition(): Promise<GpsFix | null> {
      const expoLoc = await loadRuntimeExpoLocation();
      if (expoLoc !== null && typeof expoLoc.getLastKnownPositionAsync === "function") {
        const last = await expoLoc.getLastKnownPositionAsync({ maxAge: 120_000 });
        if (last === null) return null;
        try {
          return toGpsFixFromExpoLocation(last);
        } catch {
          return null;
        }
      }
      return null;
    },

    async getBalancedPosition(options?: { readonly timeoutMs?: number }): Promise<GpsFix> {
      return readWithExpoAccuracy("balanced", options?.timeoutMs);
    },

    async getCurrentPosition(options?: { readonly timeoutMs?: number }): Promise<GpsFix> {
      return readWithExpoAccuracy("high", options?.timeoutMs);
    },
  };
}
