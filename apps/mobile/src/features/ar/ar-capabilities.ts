import {
  haversineDistanceM,
  type RetentionStoryInput,
} from "@nghe-ke/shared";
import { Platform } from "react-native";
import type { GpsFix } from "../location/useLocationPermission";

export const AR_CAMERA_SUPPORTED = true;

export type ArRenderTier = "sensor-ar" | "touch-look-ar" | "studio-3d-fallback";

export type ArPermissionStatus =
  | "granted"
  | "undetermined"
  | "denied"
  | "blocked"
  | "unavailable";

export interface ArCapabilityReport {
  readonly platformSupported: boolean;
  readonly cameraAvailable: boolean;
  readonly cameraPermission: ArPermissionStatus;
  readonly canAskAgain: boolean;
  readonly deviceMotionAvailable: boolean;
  readonly magnetometerAvailable: boolean;
  readonly reduceMotion: boolean;
  readonly recommendedTier: ArRenderTier;
  readonly fallbackReasonVi: string | null;
}

export interface SpatialArBeacon {
  readonly storyId: string;
  readonly title: string;
  readonly category: RetentionStoryInput["category"];
  readonly bearingDeg: number;
  readonly distanceM: number;
  readonly distanceLabel: string;
  readonly unlocked: boolean;
}

export function resolveArRenderTier(params: {
  readonly platformSupported: boolean;
  readonly cameraAvailable: boolean;
  readonly cameraGranted: boolean;
  readonly deviceMotionAvailable: boolean;
  readonly magnetometerAvailable: boolean;
  readonly reduceMotion: boolean;
}): { readonly tier: ArRenderTier; readonly fallbackReasonVi: string | null } {
  if (params.reduceMotion) {
    return {
      tier: "studio-3d-fallback",
      fallbackReasonVi: "Đang bật Giảm chuyển động: hiển thị Sân khấu 3D Sơn Mài tĩnh an toàn.",
    };
  }
  if (!params.platformSupported || !params.cameraAvailable) {
    return {
      tier: "studio-3d-fallback",
      fallbackReasonVi: "Thiết bị chưa hỗ trợ máy ảnh AR trực tiếp: chuyển sang Sân khấu 3D Sơn Mài.",
    };
  }
  if (!params.cameraGranted) {
    return {
      tier: "studio-3d-fallback",
      fallbackReasonVi: "Chưa cấp quyền máy ảnh: hiển thị Sân khấu 3D Sơn Mài để xoay nhìn tự do.",
    };
  }
  if (!params.deviceMotionAvailable || !params.magnetometerAvailable) {
    return {
      tier: "touch-look-ar",
      fallbackReasonVi: "Thiếu cảm biến la bàn/con quay: vuốt trên màn hình để xoay góc nhìn AR.",
    };
  }
  return {
    tier: "sensor-ar",
    fallbackReasonVi: null,
  };
}

function getExpoCameraModule(): {
  getCameraPermissionsAsync?: () => Promise<{ status: string; canAskAgain?: boolean }>;
  requestCameraPermissionsAsync?: () => Promise<{ status: string; canAskAgain?: boolean }>;
} | null {
  if (Platform?.OS === "web") return null;
  if (typeof process !== "undefined" && Boolean(process.env?.VITEST)) return null;
  try {
    return require("expo-camera") as {
      getCameraPermissionsAsync?: () => Promise<{ status: string; canAskAgain?: boolean }>;
      requestCameraPermissionsAsync?: () => Promise<{ status: string; canAskAgain?: boolean }>;
    };
  } catch {
    return null;
  }
}

function getExpoSensorsModule(): {
  DeviceMotion?: {
    isAvailableAsync?: () => Promise<boolean>;
    setUpdateInterval?: (ms: number) => void;
    addListener?: (cb: (data: { rotation?: { beta?: number } }) => void) => { remove?: () => void };
  };
  Magnetometer?: {
    isAvailableAsync?: () => Promise<boolean>;
    setUpdateInterval?: (ms: number) => void;
    addListener?: (cb: (data: { x?: number; y?: number }) => void) => { remove?: () => void };
  };
} | null {
  if (Platform?.OS === "web") return null;
  if (typeof process !== "undefined" && Boolean(process.env?.VITEST)) return null;
  try {
    return require("expo-sensors") as {
      DeviceMotion?: {
        isAvailableAsync?: () => Promise<boolean>;
        setUpdateInterval?: (ms: number) => void;
        addListener?: (cb: (data: { rotation?: { beta?: number } }) => void) => { remove?: () => void };
      };
      Magnetometer?: {
        isAvailableAsync?: () => Promise<boolean>;
        setUpdateInterval?: (ms: number) => void;
        addListener?: (cb: (data: { x?: number; y?: number }) => void) => { remove?: () => void };
      };
    };
  } catch {
    return null;
  }
}

export async function checkArCapabilities(reduceMotion: boolean): Promise<ArCapabilityReport> {
  const platformSupported = Platform?.OS !== "web";
  const cameraMod = getExpoCameraModule();
  const sensorsMod = getExpoSensorsModule();

  let cameraAvailable = Boolean(platformSupported && AR_CAMERA_SUPPORTED && cameraMod);
  let cameraPermission: ArPermissionStatus = cameraAvailable ? "undetermined" : "unavailable";
  let canAskAgain = true;

  if (cameraAvailable && typeof cameraMod?.getCameraPermissionsAsync === "function") {
    try {
      const perm = await cameraMod.getCameraPermissionsAsync();
      canAskAgain = perm.canAskAgain !== false;
      if (perm.status === "granted") {
        cameraPermission = "granted";
      } else if (perm.status === "denied") {
        cameraPermission = canAskAgain ? "denied" : "blocked";
      } else {
        cameraPermission = "undetermined";
      }
    } catch {
      cameraAvailable = false;
      cameraPermission = "unavailable";
    }
  }

  let deviceMotionAvailable = false;
  let magnetometerAvailable = false;

  if (platformSupported && sensorsMod) {
    try {
      if (typeof sensorsMod.DeviceMotion?.isAvailableAsync === "function") {
        deviceMotionAvailable = await sensorsMod.DeviceMotion.isAvailableAsync();
      }
    } catch {
      deviceMotionAvailable = false;
    }
    try {
      if (typeof sensorsMod.Magnetometer?.isAvailableAsync === "function") {
        magnetometerAvailable = await sensorsMod.Magnetometer.isAvailableAsync();
      }
    } catch {
      magnetometerAvailable = false;
    }
  }

  const { tier, fallbackReasonVi } = resolveArRenderTier({
    platformSupported,
    cameraAvailable,
    cameraGranted: cameraPermission === "granted",
    deviceMotionAvailable,
    magnetometerAvailable,
    reduceMotion,
  });

  return {
    platformSupported,
    cameraAvailable,
    cameraPermission,
    canAskAgain,
    deviceMotionAvailable,
    magnetometerAvailable,
    reduceMotion,
    recommendedTier: tier,
    fallbackReasonVi,
  };
}

export async function requestArCameraPermission(): Promise<{
  readonly granted: boolean;
  readonly canAskAgain: boolean;
}> {
  const cameraMod = getExpoCameraModule();
  if (typeof cameraMod?.requestCameraPermissionsAsync !== "function") {
    return { granted: false, canAskAgain: false };
  }
  try {
    const res = await cameraMod.requestCameraPermissionsAsync();
    return {
      granted: res.status === "granted",
      canAskAgain: res.canAskAgain !== false,
    };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

export function computeCompassBearingDeg(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
): number {
  const phi1 = (fromLat * Math.PI) / 180;
  const phi2 = (toLat * Math.PI) / 180;
  const dLambda = ((toLng - fromLng) * Math.PI) / 180;
  const y = Math.sin(dLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export function computeSpatialArBeacons(params: {
  readonly stories: readonly RetentionStoryInput[];
  readonly userFix: GpsFix | null;
  readonly unlockedStoryIds?: ReadonlySet<string>;
  readonly limit?: number;
}): readonly SpatialArBeacon[] {
  const originLat = params.userFix?.lat ?? 21.0285;
  const originLng = params.userFix?.lng ?? 105.8542;
  const limit = params.limit ?? 12;

  const sorted = params.stories
    .map((story) => {
      const distanceM = haversineDistanceM(originLat, originLng, story.lat, story.lng);
      const bearingDeg = computeCompassBearingDeg(originLat, originLng, story.lat, story.lng);
      const distanceLabel =
        distanceM < 1000
          ? `${Math.max(10, Math.round(distanceM))} m`
          : `${(distanceM / 1000).toFixed(1).replace(".", ",")} km`;
      const unlocked =
        Boolean(params.unlockedStoryIds?.has(story.id)) ||
        story.unlock_state === "UNLOCKED" ||
        story.unlock_state === "OWN" ||
        story.viewer?.unlock_state === "UNLOCKED" ||
        story.viewer?.unlock_state === "OWN";
      return {
        storyId: story.id,
        title: story.title,
        category: story.category,
        bearingDeg,
        distanceM,
        distanceLabel,
        unlocked,
      } satisfies SpatialArBeacon;
    })
    .sort((a, b) => a.distanceM - b.distanceM);

  return sorted.slice(0, limit);
}

export { getExpoSensorsModule };
