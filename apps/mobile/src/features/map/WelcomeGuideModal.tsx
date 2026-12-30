import { useEffect, useRef, useState } from "react";
import { Animated, Dimensions, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path, Polygon, Rect } from "react-native-svg";
import { TactilePressable } from "../../components/TactilePressable";
import { storage } from "../../lib/storage";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import {
  getVitaStandardEasing,
  MOTION_DURATIONS,
  SPRING_CONFIGS,
  useReducedMotion,
} from "../../theme/motion";
import { THEME_TOKENS } from "../../theme/tokens";
import { TYPOGRAPHY } from "../../theme/typography";

export const ONBOARDING_SEEN_STORAGE_KEY = "ngheke.onboarding.v1.seen";
export const FIRST_STORY_HINT_DISMISSED_KEY = "ngheke.onboarding.v1.hint_dismissed";

export function hasSeenOnboardingGuide(): boolean {
  try {
    return storage.getBoolean(ONBOARDING_SEEN_STORAGE_KEY) === true;
  } catch {
    return false;
  }
}

export function markOnboardingGuideSeen(): void {
  try {
    storage.setBoolean(ONBOARDING_SEEN_STORAGE_KEY, true);
  } catch {
    // Bỏ qua nếu bộ nhớ cục bộ tạm khóa
  }
}

export function hasDismissedFirstStepHint(): boolean {
  try {
    return storage.getBoolean(FIRST_STORY_HINT_DISMISSED_KEY) === true;
  } catch {
    return false;
  }
}

export function markFirstStepHintDismissed(): void {
  try {
    storage.setBoolean(FIRST_STORY_HINT_DISMISSED_KEY, true);
  } catch {
    // Bỏ qua nếu bộ nhớ cục bộ tạm khóa
  }
}

export type TourTargetKey =
  | "searchBar"
  | "filterChips"
  | "zoomAndVn"
  | "gpsButton"
  | "radioButton"
  | "exploreButton"
  | "settingsButton"
  | "nearbySheet"
  | "tabFeed"
  | "tabComposeAndPocket"
  | "tabProfile";

export interface TourTargetRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly radius?: number;
}

export interface WelcomeGuideModalProps {
  readonly visible: boolean;
  readonly styleMode: "night" | "day";
  readonly targets?: Readonly<Partial<Record<TourTargetKey, TourTargetRect>>>;
  readonly onStartNearMe: () => void;
  readonly onStartHanoi: () => void;
  readonly onDismiss: () => void;
}

interface TourStepSpec {
  readonly targetKey: TourTargetKey;
  readonly eyebrow: string;
  readonly title: string;
  readonly body: string;
  readonly detailTip: string;
  readonly placement: "below" | "left" | "above";
}

export const INTERACTIVE_TOUR_STEPS: readonly TourStepSpec[] = [
  {
    targetKey: "searchBar",
    eyebrow: "1 / 11 · TÌM FULL ĐỊA DANH VIỆT NAM",
    title: "Tìm mọi địa danh, phố cổ & 34 tỉnh/thành",
    body: "Gõ tên bất kỳ trong 34 tỉnh/thành (gồm cả tên cũ trước sáp nhập), hơn 1.170 danh thắng nổi tiếng (Chùa Một Cột, Cầu Vàng, Hội An, Phú Quốc, Hoàng Sa, Trường Sa...), phường/xã hoặc tên đường phố.",
    detailTip: "Chạm ô tìm kiếm khi đang trống để nhảy nhanh tới các địa danh nổi tiếng.",
    placement: "below",
  },
  {
    targetKey: "filterChips",
    eyebrow: "2 / 11 · LỌC THỂ LOẠI & ĐÔ THỊ",
    title: "Lọc nhanh thể loại chuyện hoặc nhảy tỉnh",
    body: "Chọn Bí ẩn, Văn hóa hoặc Phố phường để lọc các ngọn đèn trên bản đồ; vuốt ngang dải nút để bay nhanh tới Hà Nội, Huế, Đà Nẵng, Đà Lạt, TP.HCM, Cần Thơ.",
    detailTip: "Màu chấm trên nút khớp đúng màu ngọn đèn câu chuyện trên bản đồ.",
    placement: "below",
  },
  {
    targetKey: "zoomAndVn",
    eyebrow: "3 / 11 · PHÓNG TO TỪNG NGÕ & TOÀN CẢNH VN",
    title: "Soi rõ từng con ngõ hoặc ngắm cả Việt Nam",
    body: "Bấm + / − (hoặc chụm 2 ngón tay) để phóng sát tới từng con ngõ, tên phố và 1.125 hình vẽ địa danh 2D. Bấm VN bất cứ lúc nào để thu về toàn cảnh 34 tỉnh cùng Hoàng Sa & Trường Sa.",
    detailTip: "Chạm vào 1 tỉnh hoặc tiểu họa 2D để xem câu chuyện tại vùng đất đó.",
    placement: "left",
  },
  {
    targetKey: "gpsButton",
    eyebrow: "4 / 11 · NGỌN ĐÈN LỮ KHÁCH (VỊ TRÍ GPS)",
    title: "Về đúng nơi bạn đang đứng để mở truyện 0đ",
    body: "Chạm vào Ngọn Đèn Lữ Khách để căn bản đồ về vị trí GPS hiện tại. Khi đứng trong vùng câu chuyện, bạn được mở khóa trọn bài MIỄN PHÍ 0đ và nhận Triện Thực Địa.",
    detailTip: "Nghe Kể chỉ giữ 1 tọa độ quét gần nhất — không bao giờ lưu lịch sử di chuyển.",
    placement: "left",
  },
  {
    targetKey: "radioButton",
    eyebrow: "5 / 11 · ĐÀI NGHE KỂ (ÂM THANH TỪ MÁY CHỦ)",
    title: "Nghe kể chuyện & đổi 5 giọng 3 miền ngay tại đây",
    body: "Chạm nút Đài (biểu tượng tai nghe) để mở Đài Nghe Kể với 13 tập phát trực tiếp từ máy chủ (8 tập Đài Kể Chuyện + 5 tập Truyện Đêm Khuya đổi 5 giọng Bắc–Trung–Nam). Bạn cũng có thể bấm Nghe ngay trong từng câu chuyện và trên Bảng Tin.",
    detailTip: "Âm thanh phát luồng từ máy chủ LAN — không làm nặng APK; có sẵn nút kiểm tra & đổi IP ngay trong Đài.",
    placement: "left",
  },
  {
    targetKey: "exploreButton",
    eyebrow: "6 / 11 · KHÁM PHÁ & NHIỆM VỤ",
    title: "Thắp Đèn, Gieo Quẻ Đêm, Cung Đường & Dư Địa Chí",
    body: "Mở ngăn Khám Phá (tách riêng hoàn toàn khỏi Cài đặt) để điểm danh Thắp Đèn Đêm Nay nhận Đốm Lửa miễn phí, lắc Gieo Quẻ Đêm 3D, bật Cung Đường Đèn Lồng và đọc Dư Địa Chí 34 tỉnh.",
    detailTip: "Chấm son đỏ báo hiệu bạn chưa nhận Đốm Lửa điểm danh hôm nay.",
    placement: "left",
  },
  {
    targetKey: "settingsButton",
    eyebrow: "7 / 11 · CÀI ĐẶT BẢN ĐỒ (CÓ DẤU ?)",
    title: "Đổi 3 phong cách bản đồ cổ, Sáng/Tối & Lớp hiển thị",
    body: "Mở ngăn Cài Đặt Bản Đồ riêng biệt để đổi giữa Khắc Gỗ Cổ, Thủy Mặc Âm U, Bích Họa Pha Hợp, chọn nền Giấy Dó / Đêm Phố Cổ và bật/tắt từng lớp hiển thị.",
    detailTip: "Mọi mục cài đặt đều có dấu ? kế bên giải thích rõ chỉnh gì & thay đổi ra sao.",
    placement: "left",
  },
  {
    targetKey: "nearbySheet",
    eyebrow: "8 / 11 · KHAY QUANH BẠN & ĐỌC THỬ 20%",
    title: "Vuốt lên xem danh sách truyện quanh khu vực",
    body: "Mỗi câu chuyện đều cho đọc thử 20% miễn phí kèm trình phát Nghe kể. Nếu thấy cuốn hút, bạn có 2 cách mở 80% còn lại: đến tận nơi (0đ) hoặc dùng 20 Đốm Lửa tích miễn phí hằng ngày.",
    detailTip: "Chạm nút Nghe kể ở góc trên khay để mở nhanh Đài Nghe Kể.",
    placement: "above",
  },
  {
    targetKey: "tabFeed",
    eyebrow: "9 / 11 · TAB BẢNG TIN",
    title: "Đọc & nghe truyện nhanh dạng danh sách",
    body: "Bảng Tin gom toàn bộ truyện cộng đồng thành 3 mục dễ hiểu: Quanh bạn (chọn theo 34 tỉnh), Đang theo dõi và Thịnh hành — kèm nút Đài Nghe Kể ở đầu trang và nút Nghe trên từng thẻ truyện.",
    detailTip: "Trong đầu trang Bảng Tin cũng có nút ? nhắc lại tác dụng 3 mục này.",
    placement: "above",
  },
  {
    targetKey: "tabComposeAndPocket",
    eyebrow: "10 / 11 · KỂ CHUYỆN (+) & TÚI KÝ ỨC",
    title: "Góp câu chuyện của bạn & Lưu kho báu 34 tỉnh",
    body: "Chạm (+) Kể Chuyện để viết giai thoại gắn địa điểm (3 bước, có vùng mờ riêng tư). Túi Ký Ức lưu truyện đọc offline, Hộ Chiếu 34 tỉnh có Ấn Triện 3D xoay 360°, Tủ Hiện Vật & Trạm Nhiệm Vụ.",
    detailTip: "Bài viết đầu tiên tại một vùng đất mới được thưởng thêm Đốm Lửa.",
    placement: "above",
  },
  {
    targetKey: "tabProfile",
    eyebrow: "11 / 11 · HỒ SƠ & SẴN SÀNG KHỞI HÀNH",
    title: "Ví Đốm Lửa, Sổ Tay Hành Trình & Cài đặt chung",
    body: "Hồ Sơ quản lý tài khoản, lịch sử Đốm Lửa, Sổ Tay Hành Trình, quyền riêng tư và địa chỉ máy chủ thử nghiệm. Bấm nút ? bên cạnh ô tìm kiếm bất cứ lúc nào để xem lại hướng dẫn này!",
    detailTip: "Chọn một điểm khởi hành bên dưới để bắt đầu dạo phố ngay.",
    placement: "above",
  },
];

function buildRoundedHoleScrimPath(
  winW: number,
  winH: number,
  rect: TourTargetRect,
): string {
  const pad = 6;
  const x = Math.max(4, rect.x - pad);
  const y = Math.max(4, rect.y - pad);
  const w = Math.min(winW - x - 4, rect.width + pad * 2);
  const h = Math.min(winH - y - 4, rect.height + pad * 2);
  const r = Math.min(rect.radius ?? 14, w / 2, h / 2);

  const outer = `M0 0 H${winW} V${winH} H0 Z`;
  const inner =
    `M${x + r} ${y} ` +
    `H${x + w - r} Q${x + w} ${y} ${x + w} ${y + r} ` +
    `V${y + h - r} Q${x + w} ${y + h} ${x + w - r} ${y + h} ` +
    `H${x + r} Q${x} ${y + h} ${x} ${y + h - r} ` +
    `V${y + r} Q${x} ${y} ${x + r} ${y} Z`;
  return `${outer} ${inner}`;
}

function getFallbackTargetRect(
  key: TourTargetKey,
  winW: number,
  winH: number,
): TourTargetRect {
  const tabW = winW / 5;
  const tabY = Math.max(winH - 64, 620);
  switch (key) {
    case "searchBar":
      return { x: 12, y: 42, width: winW - 76, height: 46, radius: 24 };
    case "filterChips":
      return { x: 12, y: 96, width: winW - 24, height: 34, radius: 18 };
    case "zoomAndVn":
      return { x: winW - 56, y: 148, width: 44, height: 126, radius: 14 };
    case "gpsButton":
      return { x: winW - 56, y: 282, width: 44, height: 44, radius: 14 };
    case "radioButton":
      return { x: winW - 56, y: 334, width: 44, height: 48, radius: 14 };
    case "exploreButton":
      return { x: winW - 56, y: 390, width: 44, height: 48, radius: 14 };
    case "settingsButton":
      return { x: winW - 56, y: 446, width: 44, height: 48, radius: 14 };
    case "nearbySheet":
      return { x: 10, y: Math.max(tabY - 96, 520), width: winW - 20, height: 88, radius: 18 };
    case "tabFeed":
      return { x: tabW * 1 + 4, y: tabY, width: tabW - 8, height: 58, radius: 14 };
    case "tabComposeAndPocket":
      return { x: tabW * 2 + 4, y: tabY, width: tabW * 2 - 8, height: 58, radius: 14 };
    case "tabProfile":
      return { x: tabW * 4 + 4, y: tabY, width: tabW - 8, height: 58, radius: 14 };
  }
}

function buildArrowGeometry(
  placement: TourStepSpec["placement"],
  target: TourTargetRect,
  cardRect: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
): { readonly pathD: string; readonly headPoints: string } {
  if (placement === "below") {
    const endX = target.x + target.width / 2;
    const endY = target.y + target.height + 10;
    const startX = Math.max(cardRect.x + 28, Math.min(cardRect.x + cardRect.width - 28, endX));
    const startY = cardRect.y - 4;
    const ctrlX = (startX + endX) / 2 + (startX < endX ? -12 : 12);
    const ctrlY = (startY + endY) / 2;
    return {
      pathD: `M${startX} ${startY} Q${ctrlX} ${ctrlY} ${endX} ${endY + 7}`,
      headPoints: `${endX},${endY} ${endX - 7},${endY + 12} ${endX + 7},${endY + 12}`,
    };
  }

  if (placement === "left") {
    const endX = target.x - 10;
    const endY = target.y + target.height / 2;
    const startX = cardRect.x + cardRect.width - 14;
    const startY = Math.max(
      cardRect.y + 24,
      Math.min(cardRect.y + cardRect.height - 24, endY + 26),
    );
    const ctrlX = (startX + endX) / 2 + 8;
    const ctrlY = startY - 12;
    return {
      pathD: `M${startX} ${startY} Q${ctrlX} ${ctrlY} ${endX - 7} ${endY}`,
      headPoints: `${endX},${endY} ${endX - 12},${endY - 7} ${endX - 12},${endY + 7}`,
    };
  }

  // placement === "above"
  const endX = target.x + target.width / 2;
  const endY = target.y - 10;
  const startX = Math.max(cardRect.x + 28, Math.min(cardRect.x + cardRect.width - 28, endX));
  const startY = cardRect.y + cardRect.height + 4;
  const ctrlX = (startX + endX) / 2 + (startX < endX ? 12 : -12);
  const ctrlY = (startY + endY) / 2;
  return {
    pathD: `M${startX} ${startY} Q${ctrlX} ${ctrlY} ${endX} ${endY - 7}`,
    headPoints: `${endX},${endY} ${endX - 7},${endY - 12} ${endX + 7},${endY - 12}`,
  };
}

/**
 * Hướng Dẫn Tương Tác Mũi Tên Chỉ Từng Nút (Coach-Mark Feature Tour 10 bước — TD-63):
 * Khoanh sáng trực tiếp từng nút thật trên giao diện, vẽ mũi tên SVG chỉ rõ tính năng và
 * dẫn dắt người dùng mới đi qua toàn bộ 10 tính năng cốt lõi của Nghe Kể.
 */
export function WelcomeGuideModal({
  visible,
  styleMode,
  targets,
  onStartNearMe,
  onStartHanoi,
  onDismiss,
}: WelcomeGuideModalProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const reduceMotion = useReducedMotion();
  const hasAnimated = typeof Animated?.Value === "function";
  const cardOpacity = useRef(hasAnimated ? new Animated.Value(1) : null);
  const cardScale = useRef(hasAnimated ? new Animated.Value(1) : null);
  const cardShiftY = useRef(hasAnimated ? new Animated.Value(0) : null);
  const haloPulse = useRef(hasAnimated ? new Animated.Value(0.45) : null);

  useEffect(() => {
    if (visible) {
      setStepIndex(0);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !hasAnimated || stepIndex < 0) return;
    if (
      reduceMotion ||
      typeof Animated?.spring !== "function" ||
      typeof Animated?.timing !== "function"
    ) {
      cardOpacity.current?.setValue(1);
      cardScale.current?.setValue(1);
      cardShiftY.current?.setValue(0);
      return;
    }

    cardOpacity.current?.setValue(0.4);
    cardScale.current?.setValue(0.965);
    cardShiftY.current?.setValue(8);

    const anims: Animated.CompositeAnimation[] = [];
    if (cardOpacity.current) {
      anims.push(
        Animated.timing(cardOpacity.current, {
          toValue: 1,
          duration: MOTION_DURATIONS.fastMs,
          easing: getVitaStandardEasing(),
          useNativeDriver: true,
        }),
      );
    }
    if (cardScale.current) {
      anims.push(
        Animated.spring(cardScale.current, {
          toValue: 1,
          ...SPRING_CONFIGS.vitaSmooth,
          useNativeDriver: true,
        }),
      );
    }
    if (cardShiftY.current) {
      anims.push(
        Animated.spring(cardShiftY.current, {
          toValue: 0,
          ...SPRING_CONFIGS.vitaSmooth,
          useNativeDriver: true,
        }),
      );
    }
    if (anims.length > 0 && typeof Animated?.parallel === "function") {
      Animated.parallel(anims).start();
    } else {
      for (const a of anims) {
        a.start();
      }
    }
  }, [hasAnimated, reduceMotion, stepIndex, visible]);

  useEffect(() => {
    if (
      !visible ||
      reduceMotion ||
      !hasAnimated ||
      !haloPulse.current ||
      typeof Animated?.loop !== "function" ||
      typeof Animated?.sequence !== "function" ||
      typeof Animated?.timing !== "function"
    ) {
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(haloPulse.current, {
          toValue: 1,
          duration: 1100,
          useNativeDriver: true,
        }),
        Animated.timing(haloPulse.current, {
          toValue: 0.35,
          duration: 1100,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop?.();
    };
  }, [hasAnimated, reduceMotion, visible]);

  if (!visible) return null;

  const AnimatedView = (Animated?.View ?? View) as typeof Animated.View;

  const dims = Dimensions?.get?.("window") ?? { width: 390, height: 844 };
  const winW = Math.max(320, dims.width);
  const winH = Math.max(600, dims.height);

  const palette = styleMode === "night" ? THEME_TOKENS.night : THEME_TOKENS.day;
  const layers = styleMode === "night" ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const activeStep = INTERACTIVE_TOUR_STEPS[stepIndex] ?? INTERACTIVE_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === INTERACTIVE_TOUR_STEPS.length - 1;
  const primaryTextOnFill = styleMode === "night" ? palette.background : "#FFFFFF";
  const arrowColor = styleMode === "night" ? "#F5B64C" : "#D9822B";

  const targetRect: TourTargetRect =
    targets?.[activeStep.targetKey] ??
    getFallbackTargetRect(activeStep.targetKey, winW, winH);

  const cardWidth =
    activeStep.placement === "left"
      ? Math.min(winW - 96, Math.max(248, targetRect.x - 42))
      : Math.min(winW - 28, 368);
  const estCardHeight = isLast ? 298 : 238;

  let cardX = (winW - cardWidth) / 2;
  let cardY = 180;
  if (activeStep.placement === "below") {
    cardX = Math.max(14, Math.min(winW - cardWidth - 14, (winW - cardWidth) / 2));
    cardY = Math.min(winH - estCardHeight - 28, targetRect.y + targetRect.height + 52);
  } else if (activeStep.placement === "left") {
    cardX = 14;
    cardY = Math.max(
      118,
      Math.min(winH - estCardHeight - 86, targetRect.y + targetRect.height / 2 - estCardHeight / 2),
    );
  } else {
    cardX = Math.max(14, Math.min(winW - cardWidth - 14, (winW - cardWidth) / 2));
    cardY = Math.max(88, targetRect.y - estCardHeight - 54);
  }

  const cardRect = { x: cardX, y: cardY, width: cardWidth, height: estCardHeight };
  const scrimPath = buildRoundedHoleScrimPath(winW, winH, targetRect);
  const arrow = buildArrowGeometry(activeStep.placement, targetRect, cardRect);

  const handleClose = () => {
    setStepIndex(0);
    onDismiss();
  };

  return (
    <Modal
      animationType="fade"
      onRequestClose={handleClose}
      transparent
      visible={visible}
    >
      <View style={styles.root}>
        {/* Lớp màn tối khoét đúng vùng spotlight + viền sáng + mũi tên SVG chỉ thẳng vào nút */}
        <View pointerEvents="none" style={styles.svgOverlay}>
          <Svg height={winH} viewBox={`0 0 ${winW} ${winH}`} width={winW}>
            <Path d={scrimPath} fill="rgba(6, 9, 13, 0.72)" fillRule="evenodd" />
            <Rect
              fill="none"
              height={targetRect.height + 12}
              rx={targetRect.radius ?? 14}
              stroke={arrowColor}
              strokeWidth={2.4}
              width={targetRect.width + 12}
              x={Math.max(4, targetRect.x - 6)}
              y={Math.max(4, targetRect.y - 6)}
            />
            <Rect
              fill="none"
              height={targetRect.height + 20}
              opacity={0.5}
              rx={(targetRect.radius ?? 14) + 4}
              stroke={arrowColor}
              strokeDasharray="4,4"
              strokeWidth={1.2}
              width={targetRect.width + 20}
              x={Math.max(0, targetRect.x - 10)}
              y={Math.max(0, targetRect.y - 10)}
            />
            <Path
              d={arrow.pathD}
              fill="none"
              stroke={arrowColor}
              strokeLinecap="round"
              strokeWidth={2.6}
            />
            <Polygon fill={arrowColor} points={arrow.headPoints} />
          </Svg>
        </View>

        {/* Quầng thở quanh nút mục tiêu đang được mũi tên trỏ vào */}
        <AnimatedView
          pointerEvents="none"
          style={[
            styles.spotlightPulseRing,
            {
              left: Math.max(0, targetRect.x - 9),
              top: Math.max(0, targetRect.y - 9),
              width: targetRect.width + 18,
              height: targetRect.height + 18,
              borderRadius: (targetRect.radius ?? 14) + 5,
              borderColor: arrowColor,
              opacity: hasAnimated && !reduceMotion ? (haloPulse.current ?? 0.55) : 0.45,
            },
          ]}
        />

        {/* Thẻ giải thích định vị động cạnh nút đang chỉ (chuyển bước mượt bằng Vita Spring) */}
        <AnimatedView
          style={[
            styles.card,
            ELEVATION.sheet,
            {
              left: cardX,
              top: cardY,
              width: cardWidth,
              backgroundColor:
                styleMode === "night" ? SURFACE_LAYERS.night.lacquerPlate : palette.surface,
              borderColor: layers.amberBorder,
            },
            hasAnimated && !reduceMotion
              ? {
                  opacity: cardOpacity.current ?? 1,
                  transform: [
                    { translateY: cardShiftY.current ?? 0 },
                    { scale: cardScale.current ?? 1 },
                  ],
                }
              : null,
          ]}
        >
          <View style={styles.topBar}>
            <View style={styles.progressTrack}>
              {INTERACTIVE_TOUR_STEPS.map((step, idx) => (
                <View
                  key={step.targetKey}
                  style={[
                    styles.progressSegment,
                    {
                      backgroundColor:
                        idx <= stepIndex ? palette.primaryAccessible : palette.border,
                    },
                  ]}
                />
              ))}
            </View>
            <Pressable
              accessibilityLabel="Bỏ qua hướng dẫn"
              accessibilityRole="button"
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              onPress={handleClose}
              style={styles.skipBtn}
            >
              <Text style={[TYPOGRAPHY.caption, { color: palette.textMuted }]}>Bỏ qua</Text>
            </Pressable>
          </View>

          <Text style={[TYPOGRAPHY.caption, styles.eyebrow, { color: palette.primaryAccessible }]}>
            {activeStep.eyebrow}
          </Text>
          <Text style={[TYPOGRAPHY.subheading, { color: palette.textPrimary }]}>
            {activeStep.title}
          </Text>
          <Text style={[TYPOGRAPHY.caption, styles.bodyText, { color: palette.textPrimary }]}>
            {activeStep.body}
          </Text>

          <View
            style={[
              styles.tipRow,
              { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
            ]}
          >
            <Text style={[TYPOGRAPHY.caption, { color: palette.primaryAccessible }]}>
              Mẹo: {activeStep.detailTip}
            </Text>
          </View>

          {isLast ? (
            <View style={styles.finalActions}>
              <TactilePressable
                accessibilityLabel="Tìm câu chuyện quanh tôi bằng GPS"
                accessibilityRole="button"
                onPress={() => {
                  setStepIndex(0);
                  onStartNearMe();
                }}
                style={[styles.primaryBtn, { backgroundColor: palette.primaryAccessible }]}
              >
                <Text style={[TYPOGRAPHY.button, { color: primaryTextOnFill }]}>
                  Tìm chuyện quanh tôi (Bật GPS)
                </Text>
              </TactilePressable>

              <TactilePressable
                accessibilityLabel="Khám phá ngay Phố Cổ Hà Nội"
                accessibilityRole="button"
                onPress={() => {
                  setStepIndex(0);
                  onStartHanoi();
                }}
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: palette.background, borderColor: layers.amberBorder },
                ]}
              >
                <Text style={[TYPOGRAPHY.label, { color: palette.primaryAccessible }]}>
                  Khám phá Phố Cổ Hà Nội trước
                </Text>
              </TactilePressable>
            </View>
          ) : (
            <View style={styles.navRow}>
              <TactilePressable
                accessibilityLabel="Quay lại bước hướng dẫn trước"
                accessibilityRole="button"
                disabled={isFirst}
                onPress={() => setStepIndex((prev) => Math.max(0, prev - 1))}
                style={[
                  styles.backBtn,
                  {
                    backgroundColor: palette.background,
                    borderColor: palette.border,
                    opacity: isFirst ? 0.4 : 1,
                  },
                ]}
              >
                <Text style={[TYPOGRAPHY.caption, { color: palette.textPrimary }]}>← Trước</Text>
              </TactilePressable>

              <TactilePressable
                accessibilityLabel="Chuyển sang bước hướng dẫn tiếp theo"
                accessibilityRole="button"
                onPress={() => setStepIndex((prev) => prev + 1)}
                style={[styles.nextBtn, { backgroundColor: palette.primaryAccessible }]}
              >
                <Text style={[TYPOGRAPHY.button, { color: primaryTextOnFill }]}>
                  Tiếp theo ({stepIndex + 2}/{INTERACTIVE_TOUR_STEPS.length}) →
                </Text>
              </TactilePressable>
            </View>
          )}
        </AnimatedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    position: "relative",
  },
  svgOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  spotlightPulseRing: {
    position: "absolute",
    borderWidth: 2,
  },
  card: {
    position: "absolute",
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  progressTrack: {
    flex: 1,
    flexDirection: "row",
    gap: 3,
  },
  progressSegment: {
    flex: 1,
    height: 3.5,
    borderRadius: RADII.full,
  },
  skipBtn: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  eyebrow: {
    letterSpacing: 0.5,
  },
  bodyText: {
    lineHeight: 19,
  },
  tipRow: {
    borderRadius: RADII.sm,
    borderWidth: HAIRLINE_WIDTH,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  backBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  nextBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  finalActions: {
    gap: 8,
    marginTop: 4,
  },
  primaryBtn: {
    minHeight: 46,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryBtn: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
