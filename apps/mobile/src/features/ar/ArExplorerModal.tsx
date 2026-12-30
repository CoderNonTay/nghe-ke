import {
  ARTIFACT_CATALOG,
  type ArtifactId,
  type RetentionStoryInput,
} from "@nghe-ke/shared";
import { type ComponentType, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { TactilePressable } from "../../components/TactilePressable";
import { ThreeWebViewHost } from "../../three/ThreeWebViewHost";
import type { ThreeBridgeEvent } from "../../three/three-bridge";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useReducedMotion } from "../../theme/motion";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";
import type { GpsFix } from "../location/useLocationPermission";
import {
  type ArCapabilityReport,
  checkArCapabilities,
  computeSpatialArBeacons,
  getExpoSensorsModule,
  requestArCameraPermission,
} from "./ar-capabilities";

export interface ArExplorerModalProps {
  readonly visible: boolean;
  readonly initialMode?: "radar" | "artifact";
  readonly initialArtifactId?: ArtifactId;
  readonly initialProvinceCode?: string | null;
  readonly stories: readonly RetentionStoryInput[];
  readonly unlockedStoryIds?: ReadonlySet<string>;
  readonly userFix?: GpsFix | null;
  readonly styleMode?: "night" | "day";
  readonly onSelectStory?: (story: RetentionStoryInput) => void;
  readonly onClose: () => void;
}

function resolveCameraViewComponent(): ComponentType<Record<string, unknown>> | null {
  if (Platform?.OS === "web") return null;
  if (typeof process !== "undefined" && Boolean(process.env?.VITEST)) return null;
  try {
    const mod = require("expo-camera") as {
      CameraView?: ComponentType<Record<string, unknown>>;
    };
    return mod.CameraView ?? null;
  } catch {
    return null;
  }
}

export function ArExplorerModal({
  visible,
  initialMode = "radar",
  initialArtifactId,
  initialProvinceCode = null,
  stories,
  unlockedStoryIds,
  userFix = null,
  styleMode = "night",
  onSelectStory,
  onClose,
}: ArExplorerModalProps) {
  const reduceMotion = useReducedMotion();
  const CameraViewComp = useMemo(() => resolveCameraViewComponent(), []);
  const [mode, setMode] = useState<"radar" | "artifact">(initialMode);
  const [artifactId, setArtifactId] = useState<ArtifactId>(
    () =>
      initialArtifactId ??
      ARTIFACT_CATALOG.find((a) => a.provinceCode === initialProvinceCode)?.id ??
      "den-long-hoi-an",
  );
  const [capabilities, setCapabilities] = useState<ArCapabilityReport | null>(null);
  const [headingDeg, setHeadingDeg] = useState(0);
  const [pitchDeg, setPitchDeg] = useState(0);
  const [webFallback, setWebFallback] = useState(false);

  const storiesRef = useRef(stories);
  storiesRef.current = stories;
  const onSelectStoryRef = useRef(onSelectStory);
  onSelectStoryRef.current = onSelectStory;

  useEffect(() => {
    if (!visible) return;
    setWebFallback(false);
    setMode(initialMode);
    if (initialArtifactId) {
      setArtifactId(initialArtifactId);
    } else if (initialProvinceCode) {
      const match = ARTIFACT_CATALOG.find((a) => a.provinceCode === initialProvinceCode);
      setArtifactId(match?.id ?? "den-long-hoi-an");
    } else {
      setArtifactId("den-long-hoi-an");
    }
  }, [initialArtifactId, initialMode, initialProvinceCode, visible]);

  const refreshCapabilities = useCallback(async () => {
    const report = await checkArCapabilities(reduceMotion);
    setCapabilities(report);
    return report;
  }, [reduceMotion]);

  useEffect(() => {
    if (!visible) return;
    void refreshCapabilities();
  }, [refreshCapabilities, visible]);

  const tier = capabilities?.recommendedTier ?? "studio-3d-fallback";
  const cameraActive =
    visible &&
    !reduceMotion &&
    capabilities?.cameraPermission === "granted" &&
    tier !== "studio-3d-fallback" &&
    CameraViewComp !== null;

  useEffect(() => {
    if (!visible || tier !== "sensor-ar" || reduceMotion) return;
    const sensors = getExpoSensorsModule();
    if (!sensors) return;

    sensors.Magnetometer?.setUpdateInterval?.(120);
    sensors.DeviceMotion?.setUpdateInterval?.(120);

    const magSub = sensors.Magnetometer?.addListener?.((data) => {
      const x = data.x ?? 0;
      const y = data.y ?? 0;
      let angle = (Math.atan2(y, x) * 180) / Math.PI;
      if (angle < 0) angle += 360;
      setHeadingDeg(Math.round(angle));
    });

    const motionSub = sensors.DeviceMotion?.addListener?.((data) => {
      const betaRad = data.rotation?.beta ?? 0;
      const deg = Math.max(-45, Math.min(45, (betaRad * 180) / Math.PI - 65));
      setPitchDeg(Math.round(deg));
    });

    return () => {
      magSub?.remove?.();
      motionSub?.remove?.();
    };
  }, [reduceMotion, tier, visible]);

  const beacons = useMemo(
    () =>
      computeSpatialArBeacons({
        stories,
        userFix,
        unlockedStoryIds,
        limit: 12,
      }),
    [stories, unlockedStoryIds, userFix],
  );

  const selectedArtifact = useMemo(
    () => ARTIFACT_CATALOG.find((a) => a.id === artifactId) ?? ARTIFACT_CATALOG[0],
    [artifactId],
  );

  const arPayload = useMemo<Record<string, unknown>>(
    () => ({
      mode,
      artifactId,
      headingDeg,
      pitchDeg,
      styleMode,
      reduceMotion,
      beacons,
    }),
    [artifactId, beacons, headingDeg, mode, pitchDeg, reduceMotion, styleMode],
  );

  const handleBridgeEvent = useCallback((event: ThreeBridgeEvent) => {
    if (event.type === "AR_BEACON_TAP") {
      const data = event.data as { storyId?: string } | undefined;
      const target = storiesRef.current.find((s) => s.id === data?.storyId);
      if (target) {
        onSelectStoryRef.current?.(target);
      }
    }
  }, []);

  const handleGrantCamera = useCallback(async () => {
    if (capabilities?.cameraPermission === "blocked" || capabilities?.canAskAgain === false) {
      try {
        await Linking?.openSettings?.();
      } catch {
        // Bỏ qua an toàn nếu môi trường không hỗ trợ
      }
      return;
    }
    await requestArCameraPermission();
    await refreshCapabilities();
  }, [capabilities?.cameraPermission, capabilities?.canAskAgain, refreshCapabilities]);

  if (!visible) return null;

  const isNight = styleMode === "night";
  const palette = isNight ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = isNight ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;

  return (
    <Modal
      animationType="fade"
      onRequestClose={onClose}
      transparent={false}
      visible={visible}
    >
      <View
        accessibilityLabel="Không gian AR Nghe Kể"
        style={[
          styles.root,
          { backgroundColor: isNight ? SURFACE_LAYERS.night.lacquerDeep : "#14110F" },
        ]}
      >
        {/* CameraView chỉ mount khi visible=true và quyền đã cấp (gỡ sạch ngay khi đóng) */}
        {cameraActive && CameraViewComp ? (
          <View pointerEvents="none" style={styles.cameraLayer}>
            <CameraViewComp facing="back" mute style={styles.cameraView} />
          </View>
        ) : null}

        {/* Lớp Three.js WebGL2 trong suốt đặt trên CameraView hoặc Sân khấu 3D Sơn Mài */}
        {!webFallback ? (
          <View style={styles.threeLayer}>
            <ThreeWebViewHost
              interactive
              onBridgeEvent={handleBridgeEvent}
              onFallbackNeeded={() => setWebFallback(true)}
              paused={!visible}
              payload={arPayload}
              sceneKind="ar"
              style={styles.threeHost}
              transparent
            />
          </View>
        ) : (
          <View style={styles.fallbackCenter}>
            <Text style={[TYPOGRAPHY.heading, { color: "#EFE7DA" }]}>
              Sân khấu 3D Sơn Mài
            </Text>
            <Text style={[TYPOGRAPHY.body, styles.fallbackBody, { color: "#A39688" }]}>
              {mode === "radar"
                ? `Có ${beacons.length} câu chuyện quanh bạn theo tọa độ công khai.`
                : selectedArtifact?.title}
            </Text>
            {mode === "radar"
              ? beacons.slice(0, 4).map((b) => (
                  <TactilePressable
                    accessibilityLabel={`Mở đọc thử ${b.title}`}
                    accessibilityRole="button"
                    key={b.storyId}
                    onPress={() => {
                      const match = stories.find((s) => s.id === b.storyId);
                      if (match) onSelectStory?.(match);
                    }}
                    style={[
                      styles.fallbackCard,
                      { backgroundColor: "#1D1815", borderColor: "rgba(201,138,58,0.30)" },
                    ]}
                  >
                    <Text style={[TYPOGRAPHY.label, { color: "#C98A3A" }]}>
                      {b.distanceLabel} · {Math.round(b.bearingDeg)}°
                    </Text>
                    <Text style={[TYPOGRAPHY.body, { color: "#EFE7DA" }]}>{b.title}</Text>
                  </TactilePressable>
                ))
              : null}
          </View>
        )}

        {/* Thanh điều khiển trên cùng */}
        <View style={styles.topBar}>
          <View style={styles.modePills}>
            <TactilePressable
              accessibilityLabel="Chế độ La bàn Kể Chuyện AR"
              accessibilityRole="button"
              accessibilityState={{ selected: mode === "radar" }}
              onPress={() => setMode("radar")}
              style={[
                styles.modePill,
                ELEVATION.floating,
                {
                  backgroundColor: mode === "radar" ? "#C98A3A" : "rgba(29, 24, 21, 0.90)",
                  borderColor: mode === "radar" ? "#C98A3A" : "rgba(239, 231, 218, 0.14)",
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: mode === "radar" ? "#14110F" : "#EFE7DA" },
                ]}
              >
                La bàn AR
              </Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel="Chế độ Đặt Hiện Vật 3D"
              accessibilityRole="button"
              accessibilityState={{ selected: mode === "artifact" }}
              onPress={() => setMode("artifact")}
              style={[
                styles.modePill,
                ELEVATION.floating,
                {
                  backgroundColor: mode === "artifact" ? "#C98A3A" : "rgba(29, 24, 21, 0.90)",
                  borderColor: mode === "artifact" ? "#C98A3A" : "rgba(239, 231, 218, 0.14)",
                },
              ]}
            >
              <Text
                style={[
                  TYPOGRAPHY.caption,
                  { color: mode === "artifact" ? "#14110F" : "#EFE7DA" },
                ]}
              >
                Hiện vật 3D
              </Text>
            </TactilePressable>
          </View>

          <TactilePressable
            accessibilityLabel="Đóng không gian AR"
            accessibilityRole="button"
            onPress={onClose}
            style={[styles.closeButton, { backgroundColor: "rgba(29, 24, 21, 0.92)" }]}
          >
            <Text style={[TYPOGRAPHY.label, { color: "#EFE7DA" }]}>✕</Text>
          </TactilePressable>
        </View>

        {/* Banner giải thích chế độ Fallback không chặn trải nghiệm */}
        {capabilities?.fallbackReasonVi ? (
          <View
            style={[
              styles.banner,
              {
                backgroundColor: "rgba(29, 24, 21, 0.90)",
                borderColor: layers.amberBorder,
              },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, styles.bannerText, { color: "#EFE7DA" }]}>
              {capabilities.fallbackReasonVi}
            </Text>
            {capabilities.cameraPermission !== "granted" &&
            capabilities.cameraAvailable &&
            !reduceMotion ? (
              <TactilePressable
                accessibilityLabel="Cấp quyền máy ảnh AR"
                accessibilityRole="button"
                onPress={handleGrantCamera}
                style={[styles.grantBtn, { backgroundColor: palette.primaryAccessible }]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: "#14110F" }]}>
                  {capabilities.cameraPermission === "blocked" ? "Mở Cài đặt" : "Bật Máy ảnh"}
                </Text>
              </TactilePressable>
            ) : null}
          </View>
        ) : null}

        {/* Thanh chọn hiện vật hoặc thông tin hướng la bàn phía dưới */}
        <View style={styles.bottomDock}>
          {mode === "artifact" ? (
            <ScrollView
              contentContainerStyle={styles.artifactRow}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {ARTIFACT_CATALOG.map((item) => {
                const active = item.id === artifactId;
                return (
                  <TactilePressable
                    accessibilityLabel={`Đặt hiện vật ${item.title}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    key={item.id}
                    onPress={() => setArtifactId(item.id)}
                    style={[
                      styles.artifactChip,
                      {
                        backgroundColor: active ? "#4B7F78" : "rgba(29, 24, 21, 0.90)",
                        borderColor: active ? "#8CBAB2" : "rgba(239, 231, 218, 0.14)",
                      },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={[
                        TYPOGRAPHY.caption,
                        { color: active ? "#FFFFFF" : "#EFE7DA" },
                      ]}
                    >
                      {item.title}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          ) : (
            <View style={[styles.radarFooter, { backgroundColor: "rgba(29, 24, 21, 0.90)" }]}>
              <Text style={[TYPOGRAPHY.caption, styles.tabularNums, { color: "#8CBAB2" }]}>
                Hướng {Math.round(headingDeg)}° · {beacons.length} điểm kể chuyện công khai · Chạm đèn để đọc thử 20%
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: "relative",
  },
  cameraLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  cameraView: {
    flex: 1,
  },
  threeLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  threeHost: {
    flex: 1,
  },
  fallbackCenter: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 10,
  },
  fallbackBody: {
    marginBottom: 6,
  },
  fallbackCard: {
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    gap: 4,
  },
  topBar: {
    position: "absolute",
    top: 48,
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    zIndex: 20,
  },
  modePills: {
    flexDirection: "row",
    gap: 8,
  },
  modePill: {
    minHeight: 40,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: RADII.full,
    borderWidth: HAIRLINE_WIDTH,
    borderColor: "rgba(239, 231, 218, 0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  banner: {
    position: "absolute",
    top: 104,
    left: 16,
    right: 16,
    borderRadius: RADII.md,
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 18,
  },
  bannerText: {
    flex: 1,
  },
  grantBtn: {
    minHeight: 36,
    borderRadius: RADII.full,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bottomDock: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 28,
    zIndex: 20,
  },
  artifactRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 4,
  },
  artifactChip: {
    minHeight: 40,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  radarFooter: {
    borderRadius: RADII.md,
    borderWidth: HAIRLINE_WIDTH,
    borderColor: "rgba(239, 231, 218, 0.14)",
    paddingHorizontal: 14,
    paddingVertical: 10,
    alignItems: "center",
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
});
