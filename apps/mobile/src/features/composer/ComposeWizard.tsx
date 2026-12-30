import {
  BUSINESS_RULES,
  type CreateStoryInput,
  checkTier1HardRules,
  countWords,
  type HardRuleIssue,
  type LocationType,
  type OriginDeclaration,
  type ProvinceInfo,
  type StoryCategory,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  type AppStateStatus,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AnimatedProgressBar } from "../../components/SpringReveal";
import { TactilePressable } from "../../components/TactilePressable";
import { ApiClientError } from "../../lib/api-client";
import { ELEVATION, HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import {
  COMPOSE_DRAFT_AUTOSAVE_INTERVAL_MS,
  type ComposeDraftStore,
  type ComposeStep,
  createEmptyComposeDraft,
  isDraftMeaningful,
  type StoryComposeDraft,
  type StoryComposeDraftInput,
} from "./draft-store";
import { useEditorTelemetry } from "./useEditorTelemetry";

const SOURCE_NOTE_MIN_CHARS = 5;
const SOURCE_NOTE_MAX_CHARS = 500;
const TITLE_MIN_CHARS = 5;

/** Định dạng giờ lưu nháp theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`, UTC+7) thay vì UTC. */
export function formatVietnamTimeHHMM(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "";
  try {
    const parts = new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const hour = parts.find((part) => part.type === "hour")?.value;
    const minute = parts.find((part) => part.type === "minute")?.value;
    if (hour !== undefined && minute !== undefined) {
      return `${hour.padStart(2, "0")}:${minute.padStart(2, "0")}`;
    }
  } catch {
    // Dự phòng cố định UTC+7 (Việt Nam không đổi giờ mùa hè)
  }
  const vnDate = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const hh = String(vnDate.getUTCHours()).padStart(2, "0");
  const mm = String(vnDate.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export const ORIGIN_OPTIONS: ReadonlyArray<{
  readonly value: OriginDeclaration;
  readonly title: string;
  readonly description: string;
}> = [
  {
    value: "REAL_HISTORICAL",
    title: "Tư liệu / Sự kiện có thật",
    description:
      "Ghi chép lịch sử, văn hóa hoặc sự kiện có căn cứ. Bắt buộc ghi rõ nguồn tham khảo.",
  },
  {
    value: "ORAL_FOLKLORE",
    title: "Giai thoại truyền miệng",
    description:
      "Chuyện kể dân gian, ký ức địa phương lưu truyền qua nhiều thế hệ tại vùng đất này.",
  },
  {
    value: "INSPIRED_FICTION",
    title: "Sáng tác lấy cảm hứng",
    description:
      "Câu chuyện hư cấu lấy bối cảnh, không khí hoặc dấu tích có thật của địa phương.",
  },
] as const;

export const CATEGORY_OPTIONS: ReadonlyArray<{
  readonly value: StoryCategory;
  readonly label: string;
}> = [
  { value: "CULTURE_HISTORY", label: "Văn hóa – Lịch sử" },
  { value: "STREET_LIFE", label: "Chuyện phố phường" },
  { value: "LEGEND_MYSTERY", label: "Truyền thuyết – Bí ẩn" },
] as const;

export interface ComposeValidationReport {
  readonly step1Valid: boolean;
  readonly step2Valid: boolean;
  readonly step3Valid: boolean;
  readonly wordCount: number;
  readonly titleLength: number;
  readonly titleError: string | null;
  readonly bodyError: string | null;
  readonly sourceNoteError: string | null;
  readonly locationError: string | null;
  readonly tier1Issues: readonly HardRuleIssue[];
  readonly canSubmit: boolean;
}

/**
 * Kiểm tra toàn diện dữ liệu trình soạn thảo 3 bước kèm chạy luật cứng Tầng 1 tại chỗ
 * trước khi gửi lên API (docs/07 mục 5.4, docs/15 S4-02 & S4-03).
 */
export function evaluateComposeSubmission(draft: StoryComposeDraftInput): ComposeValidationReport {
  const wardTrimmed = draft.wardDisplayName.trim();
  const placeTrimmed = draft.placeLabel.trim();
  const sourceTrimmed = draft.sourceNote.trim();
  const titleTrimmed = draft.title.trim();
  const bodyTrimmed = draft.bodyContent.trim();

  let locationError: string | null = null;
  if (wardTrimmed.length < 2) {
    locationError = "Vui lòng nhập tên phường, xã hoặc đặc khu (tối thiểu 2 ký tự).";
  } else if (placeTrimmed.length < 2) {
    locationError = "Vui lòng nhập tên địa danh gợi nhớ (tối thiểu 2 ký tự).";
  }
  const step1Valid = locationError === null;

  let sourceNoteError: string | null = null;
  if (
    draft.originDeclaration === "REAL_HISTORICAL" &&
    sourceTrimmed.length < SOURCE_NOTE_MIN_CHARS
  ) {
    sourceNoteError =
      "Truyện gắn nhãn Tư liệu / Sự kiện có thật bắt buộc ghi rõ nguồn tham khảo (tối thiểu 5 ký tự).";
  } else if (sourceTrimmed.length > SOURCE_NOTE_MAX_CHARS) {
    sourceNoteError = `Nguồn tham khảo tối đa ${SOURCE_NOTE_MAX_CHARS} ký tự.`;
  }
  const step2Valid = sourceNoteError === null;

  const titleLength = titleTrimmed.length;
  let titleError: string | null = null;
  if (titleLength < TITLE_MIN_CHARS) {
    titleError = `Tiêu đề cần ít nhất ${TITLE_MIN_CHARS} ký tự.`;
  } else if (titleLength > BUSINESS_RULES.STORY_TITLE_MAX_CHARS) {
    titleError = `Tiêu đề tối đa ${BUSINESS_RULES.STORY_TITLE_MAX_CHARS} ký tự.`;
  }

  const wordCount = countWords(bodyTrimmed);
  let bodyError: string | null = null;
  if (wordCount < BUSINESS_RULES.STORY_MIN_WORDS) {
    bodyError = `Câu chuyện cần tối thiểu ${BUSINESS_RULES.STORY_MIN_WORDS} từ (hiện có ${wordCount} từ).`;
  } else if (wordCount > BUSINESS_RULES.STORY_MAX_WORDS) {
    bodyError = `Câu chuyện tối đa ${BUSINESS_RULES.STORY_MAX_WORDS} từ (hiện có ${wordCount} từ).`;
  }

  // Chạy luật cứng Tầng 1 giống phía server (gộp nội dung, địa danh, phường/xã và nguồn tham khảo)
  const moderationBody = [bodyTrimmed, wardTrimmed, placeTrimmed, sourceTrimmed]
    .filter((part) => part.length > 0)
    .join("\n");
  const tier1Issues = checkTier1HardRules({
    title: titleTrimmed,
    body: moderationBody,
    locationType: draft.locationType,
  });

  const step3Valid = titleError === null && bodyError === null && tier1Issues.length === 0;

  return {
    step1Valid,
    step2Valid,
    step3Valid,
    wordCount,
    titleLength,
    titleError,
    bodyError,
    sourceNoteError,
    locationError,
    tier1Issues,
    canSubmit: step1Valid && step2Valid && step3Valid,
  };
}

export interface ComposeWizardProps {
  readonly draftStore: ComposeDraftStore;
  readonly ownerUserId: string | null;
  readonly phoneVerifiedNotice?: boolean;
  /** Trả `false` khi tạm dừng để mở `SignInSheet` cho khách (giữ nguyên nháp, không hiện lỗi). */
  readonly onSubmit: (payload: CreateStoryInput) => Promise<boolean | undefined>;
}

/**
 * Trình soạn thảo 3 bước của Nghe Kể (docs/15 S4-02):
 * - Bước 1: Chọn tỉnh/thành (34 tỉnh/thành, không còn cấp huyện), phường/xã, địa danh và `PUBLIC_LANDMARK` / `FUZZY_ZONE`.
 * - Bước 2: Chọn nhãn nguồn gốc (bắt buộc `source_note` với `REAL_HISTORICAL`).
 * - Bước 3: Tiêu đề `<= 120` ký tự, nội dung `250–2.500` từ, chạy luật cứng Tầng 1 tại chỗ và tô nổi cảnh báo trước khi gửi.
 * - Tự lưu nháp vào MMKV mỗi 5 giây và khi chuyển app xuống nền; đo `paste_ratio` không lưu phím gõ.
 */
export function ComposeWizard({
  draftStore,
  ownerUserId,
  phoneVerifiedNotice = false,
  onSubmit,
}: ComposeWizardProps) {
  const { colors, typography, isDark } = useTheme();
  const layers = isDark ? SURFACE_LAYERS.night : SURFACE_LAYERS.day;
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";

  const [draft, setDraft] = useState<StoryComposeDraftInput>(() => createEmptyComposeDraft());
  const [pendingSavedDraft, setPendingSavedDraft] = useState<StoryComposeDraft | null>(() =>
    draftStore.loadDraft(ownerUserId),
  );
  const [provinceQuery, setProvinceQuery] = useState("");
  const [fuzzyRadiusPreviewM, setFuzzyRadiusPreviewM] = useState<number>(
    BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
  );
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(false);

  const draftRef = useRef(draft);
  draftRef.current = draft;

  const telemetry = useEditorTelemetry({
    active: !submittedSuccess,
    initialLength: draft.bodyContent.length,
  });

  // Kiểm tra lại bản nháp khi đổi tài khoản đăng nhập
  useEffect(() => {
    setPendingSavedDraft(draftStore.loadDraft(ownerUserId));
  }, [draftStore, ownerUserId]);

  const persistDraftNow = useCallback(() => {
    const current = draftRef.current;
    if (!isDraftMeaningful(current)) return;
    const saved = draftStore.saveDraft(current, ownerUserId);
    const timePart = formatVietnamTimeHHMM(saved.updatedAt);
    setLastSavedLabel(timePart ? `Đã tự lưu nháp lúc ${timePart}` : "Đã tự lưu nháp");
  }, [draftStore, ownerUserId]);

  // Tự lưu nháp mỗi 5 giây (docs/15 S4-02)
  useEffect(() => {
    if (submittedSuccess) return;
    const timer = setInterval(() => {
      persistDraftNow();
    }, COMPOSE_DRAFT_AUTOSAVE_INTERVAL_MS);
    return () => {
      clearInterval(timer);
    };
  }, [persistDraftNow, submittedSuccess]);

  // Tự lưu nháp & tạm dừng đếm giờ soạn thảo khi app chuyển xuống nền
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active") {
        telemetry.startSession();
      } else {
        telemetry.pauseSession();
        persistDraftNow();
      }
    });
    return () => {
      sub.remove();
    };
  }, [persistDraftNow, telemetry]);

  const report = useMemo(() => evaluateComposeSubmission(draft), [draft]);

  const selectedProvince = useMemo<ProvinceInfo>(() => {
    const found = VIETNAM_PROVINCES.find((p) => p.code === draft.provinceCode);
    if (found !== undefined) return found;
    return (
      VIETNAM_PROVINCES[0] ?? {
        code: "01",
        name: "Hà Nội",
        unitType: "THANH_PHO",
        mergedFrom: null,
        centerLat: 21.0285,
        centerLng: 105.8542,
      }
    );
  }, [draft.provinceCode]);

  const keyedTier1Issues = useMemo(() => {
    const seen = new Map<string, number>();
    return report.tier1Issues.map((issue) => {
      const base = `${issue.code}-${issue.rule}-${issue.excerpt}`;
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      return { key: `${base}#${count}`, issue };
    });
  }, [report.tier1Issues]);

  const filteredProvinces = useMemo(() => {
    const q = provinceQuery.trim().toLocaleLowerCase("vi-VN");
    if (!q) return VIETNAM_PROVINCES;
    return VIETNAM_PROVINCES.filter((p) => {
      const nameMatch = p.name.toLocaleLowerCase("vi-VN").includes(q);
      const mergedMatch = p.mergedFrom
        ? p.mergedFrom.toLocaleLowerCase("vi-VN").includes(q)
        : false;
      return nameMatch || mergedMatch;
    });
  }, [provinceQuery]);

  const updateDraft = useCallback(
    (patch: Partial<StoryComposeDraftInput>) => {
      setDraft((prev) => ({ ...prev, ...patch }));
      setSubmitError(null);
      setSubmittedSuccess(false);
    },
    [],
  );

  const handleRestoreDraft = () => {
    if (pendingSavedDraft === null) return;
    const { version: _v, updatedAt: _u, ...restored } = pendingSavedDraft;
    setDraft(restored);
    telemetry.reset(restored.bodyContent.length);
    setPendingSavedDraft(null);
    setLastSavedLabel("Đã khôi phục bản nháp gần nhất");
  };

  const handleDiscardSavedDraft = () => {
    draftStore.clearDraft(ownerUserId);
    setPendingSavedDraft(null);
    setLastSavedLabel(null);
  };

  const handleSelectProvince = (province: ProvinceInfo) => {
    updateDraft({
      provinceCode: province.code,
      lat: province.centerLat,
      lng: province.centerLng,
    });
  };

  const handleBodyChange = (nextBody: string) => {
    telemetry.recordBodyChange(nextBody);
    updateDraft({ bodyContent: nextBody });
  };

  const handleSubmit = async () => {
    if (!report.canSubmit || submitting) return;

    const metrics = telemetry.getSnapshot();
    const isWardUrban = /^phường(?:\s|$)/iu.test(draft.wardDisplayName.trim());
    const payload: CreateStoryInput = {
      title: draft.title.trim(),
      category: draft.category,
      originDeclaration: draft.originDeclaration,
      sourceNote: draft.sourceNote.trim().length > 0 ? draft.sourceNote.trim() : undefined,
      locationType: draft.locationType,
      lat: draft.lat,
      lng: draft.lng,
      provinceCode: draft.provinceCode,
      wardDisplayName: draft.wardDisplayName.trim(),
      placeLabel: draft.placeLabel.trim(),
      isWardUrban,
      bodyContent: draft.bodyContent.trim(),
      pasteRatio: metrics.pasteRatio,
      composeSeconds: metrics.composeSeconds,
    };

    persistDraftNow();
    setSubmitting(true);
    setSubmitError(null);
    try {
      const outcome = await onSubmit(payload);
      if (outcome === false) {
        // Khách vừa được mở SignInSheet: giữ nguyên bản nháp và không hiện thông báo lỗi mạng
        return;
      }
      draftStore.clearDraft(ownerUserId);
      setPendingSavedDraft(null);
      setDraft(createEmptyComposeDraft());
      telemetry.reset(0);
      setLastSavedLabel(null);
      setSubmittedSuccess(true);
    } catch (error) {
      if (error instanceof ApiClientError) {
        setSubmitError(error.userMessage);
      } else {
        setSubmitError("Chưa gửi được bài viết lúc này. Bản nháp của bạn vẫn đã được lưu an toàn.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const setStep = (step: ComposeStep) => {
    persistDraftNow();
    updateDraft({ step });
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerBlock}>
            <Text style={[typography.caption, { color: colors.primaryAccessible }]}>
              BIÊN TẬP THỰC ĐỊA
            </Text>
            <Text style={[typography.heading, { color: colors.textPrimary }]}>Kể Chuyện Mới</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>
              {lastSavedLabel ?? "Tự động lưu nháp mỗi 5 giây trên thiết bị của bạn."}
            </Text>
          </View>

          {phoneVerifiedNotice ? (
            <View
              style={[
                styles.noticeCard,
                { backgroundColor: layers.amberTint, borderColor: layers.amberBorder },
              ]}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>
                Lưu ý trước khi gửi duyệt
              </Text>
              <Text style={[typography.caption, { color: colors.textPrimary }]}>
                Theo quy định về mạng xã hội tại Việt Nam, bạn cần xác thực số điện thoại để đăng
                truyện. Bạn vẫn có thể soạn và lưu nháp trước tại đây.
              </Text>
            </View>
          ) : null}

          {pendingSavedDraft !== null ? (
            <View
              style={[
                styles.restoreCard,
                ELEVATION.card,
                { backgroundColor: colors.surface, borderColor: layers.amberBorder },
              ]}
            >
              <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                Bạn có một bản nháp chưa gửi
              </Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {pendingSavedDraft.title.trim()
                  ? `Tiêu đề: “${pendingSavedDraft.title.trim()}”`
                  : `Đang viết dở tại Bước ${pendingSavedDraft.step}/3`}
              </Text>
              <View style={styles.rowActions}>
                <TactilePressable
                  accessibilityLabel="Khôi phục bản nháp"
                  accessibilityRole="button"
                  onPress={handleRestoreDraft}
                  style={[styles.primarySmallButton, { backgroundColor: colors.primaryAccessible }]}
                >
                  <Text style={[typography.label, { color: primaryButtonTextColor }]}>
                    Khôi phục
                  </Text>
                </TactilePressable>
                <TactilePressable
                  accessibilityLabel="Xóa bản nháp cũ và viết mới"
                  accessibilityRole="button"
                  onPress={handleDiscardSavedDraft}
                  style={[
                    styles.secondarySmallButton,
                    { backgroundColor: colors.background, borderColor: layers.hairline },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.textPrimary }]}>Viết mới</Text>
                </TactilePressable>
              </View>
            </View>
          ) : null}

          {submittedSuccess ? (
            <View
              style={[
                styles.noticeCard,
                { backgroundColor: layers.jadeTint, borderColor: layers.jadeBorder },
              ]}
            >
              <Text style={[typography.subheading, { color: colors.secondaryField }]}>
                Đã gửi câu chuyện thành công
              </Text>
              <Text style={[typography.body, { color: colors.textPrimary }]}>
                Cảm ơn bạn đã góp một lát cắt ký ức cho vùng đất này. Bài viết đang chờ kiểm duyệt,
                thường trong vòng {BUSINESS_RULES.MODERATION_SLA_HOURS} giờ.
              </Text>
            </View>
          ) : null}

          <View
            style={[
              styles.stepperBar,
              { backgroundColor: colors.surface, borderColor: layers.amberBorder },
            ]}
          >
            {(
              [
                { id: 1 as ComposeStep, label: "1. Vùng mờ", done: report.step1Valid },
                { id: 2 as ComposeStep, label: "2. Khai nguồn", done: report.step2Valid },
                { id: 3 as ComposeStep, label: "3. Kể & Gửi", done: report.step3Valid },
              ] as const
            ).map((item) => {
              const active = draft.step === item.id;
              return (
                <TactilePressable
                  accessibilityLabel={`Chuyển sang bước ${item.label}`}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  key={item.id}
                  onPress={() => setStep(item.id)}
                  style={[
                    styles.stepTab,
                    {
                      backgroundColor: active
                        ? colors.primaryAccessible
                        : item.done
                          ? layers.jadeTint
                          : "transparent",
                    },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      typography.caption,
                      {
                        color: active
                          ? primaryButtonTextColor
                          : item.done
                            ? colors.secondaryField
                            : colors.textPrimary,
                      },
                    ]}
                  >
                    {item.done && !active ? `${item.label} ✓` : item.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </View>

          {draft.step === 1 ? (
            <View style={styles.stepBody}>
              <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                Bước 1 · Chọn vị trí câu chuyện
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  Tỉnh / Thành phố ({VIETNAM_PROVINCES.length} đơn vị hành chính)
                </Text>
                <TextInput
                  accessibilityLabel="Tìm tỉnh hoặc thành phố"
                  onChangeText={setProvinceQuery}
                  placeholder="Tìm tên tỉnh/thành hiện hành..."
                  placeholderTextColor={colors.textMuted}
                  style={[
                    typography.body,
                    styles.input,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  value={provinceQuery}
                />

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipRow}
                >
                  {filteredProvinces.map((province) => {
                    const selected = province.code === draft.provinceCode;
                    return (
                      <TactilePressable
                        accessibilityLabel={`Chọn ${province.name}`}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={province.code}
                        onPress={() => handleSelectProvince(province)}
                        style={[
                          styles.choiceChip,
                          {
                            backgroundColor: selected ? colors.primaryAccessible : colors.surface,
                            borderColor: selected ? colors.primaryAccessible : layers.hairline,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.label,
                            { color: selected ? primaryButtonTextColor : colors.textPrimary },
                          ]}
                        >
                          {province.name}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </ScrollView>

                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  Đang chọn: {selectedProvince.name}
                  {selectedProvince.mergedFrom ? ` (gồm ${selectedProvince.mergedFrom})` : ""}
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  Phường / Xã / Đặc khu
                </Text>
                <TextInput
                  accessibilityLabel="Phường, xã hoặc đặc khu"
                  onChangeText={(text) => updateDraft({ wardDisplayName: text })}
                  placeholder="Ví dụ: Phường Hội An hoặc Xã Cẩm Thanh"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    typography.body,
                    styles.input,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  value={draft.wardDisplayName}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  Tên địa danh gợi nhớ
                </Text>
                <TextInput
                  accessibilityLabel="Tên địa danh gợi nhớ"
                  onChangeText={(text) => updateDraft({ placeLabel: text })}
                  placeholder="Ví dụ: Khu vực Chùa Cầu, bờ sông Hoài"
                  placeholderTextColor={colors.textMuted}
                  style={[
                    typography.body,
                    styles.input,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                    },
                  ]}
                  value={draft.placeLabel}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[typography.label, { color: colors.textPrimary }]}>
                  Kiểu hiển thị trên bản đồ
                </Text>

                {(
                  [
                    {
                      type: "PUBLIC_LANDMARK" as LocationType,
                      title: "Địa danh công cộng",
                      desc: `Phù hợp di tích, công viên, quảng trường (bán kính mở khóa ${BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_WARD_M}–${BUSINESS_RULES.PUBLIC_LANDMARK_RADIUS_COMMUNE_M} m).`,
                    },
                    {
                      type: "FUZZY_ZONE" as LocationType,
                      title: "Vùng mờ bảo vệ riêng tư",
                      desc: `Tự động làm mờ điểm thật trong vòng tròn bán kính ${BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M} m để không lộ nhà riêng hay con hẻm cụ thể.`,
                    },
                  ] as const
                ).map((opt) => {
                  const selected = draft.locationType === opt.type;
                  return (
                    <TactilePressable
                      accessibilityLabel={opt.title}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      feedback="tint"
                      key={opt.type}
                      onPress={() => updateDraft({ locationType: opt.type })}
                      style={[
                        styles.optionCard,
                        ELEVATION.card,
                        {
                          backgroundColor: selected ? layers.amberTint : colors.surface,
                          borderColor: selected ? layers.amberBorder : layers.hairline,
                        },
                      ]}
                    >
                      <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                        {selected ? "● " : "○ "}
                        {opt.title}
                      </Text>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>
                        {opt.desc}
                      </Text>
                    </TactilePressable>
                  );
                })}

                {draft.locationType === "FUZZY_ZONE" ? (
                  <View
                    style={[
                      styles.fuzzyPreviewCard,
                      { backgroundColor: layers.jadeTint, borderColor: layers.jadeBorder },
                    ]}
                  >
                    <View
                      style={[
                        styles.fuzzyCircle,
                        { backgroundColor: colors.surface, borderColor: layers.jadeBorder },
                      ]}
                    >
                      <Text style={[typography.caption, styles.tabularNums, { color: colors.secondaryField }]}>
                        Vùng mờ ~{fuzzyRadiusPreviewM}m
                      </Text>
                    </View>
                    <View style={styles.fuzzyRightCol}>
                      <Text style={[typography.caption, { color: colors.textPrimary }]}>
                        Độc giả chỉ thấy vòng tròn khu vực này; điểm gốc câu chuyện không bao giờ
                        hiển thị công khai.
                      </Text>
                      <View style={styles.radiusChipsRow}>
                        {([
                          BUSINESS_RULES.FUZZY_RADIUS_DEFAULT_M,
                          400,
                          BUSINESS_RULES.FUZZY_RADIUS_MAX_M,
                        ] as const).map((radiusOpt) => {
                          const selectedRadius = fuzzyRadiusPreviewM === radiusOpt;
                          return (
                            <TactilePressable
                              accessibilityLabel={`Chọn bán kính vùng mờ ${radiusOpt} mét`}
                              accessibilityRole="button"
                              accessibilityState={{ selected: selectedRadius }}
                              key={radiusOpt}
                              onPress={() => setFuzzyRadiusPreviewM(radiusOpt)}
                              style={[
                                styles.radiusChip,
                                {
                                  backgroundColor: selectedRadius
                                    ? colors.secondaryField
                                    : colors.surface,
                                  borderColor: selectedRadius
                                    ? colors.secondaryField
                                    : layers.jadeBorder,
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  typography.caption,
                                  styles.tabularNums,
                                  {
                                    color: selectedRadius ? "#FFFFFF" : colors.secondaryField,
                                  },
                                ]}
                              >
                                {radiusOpt}m
                              </Text>
                            </TactilePressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>

              {report.locationError !== null ? (
                <Text style={[typography.caption, { color: colors.alertMystery }]}>
                  {report.locationError}
                </Text>
              ) : null}

              <TactilePressable
                accessibilityLabel="Sang bước 2 chọn nguồn gốc câu chuyện"
                accessibilityRole="button"
                disabled={!report.step1Valid}
                onPress={() => setStep(2)}
                style={[
                  styles.primaryButton,
                  {
                    backgroundColor: colors.primaryAccessible,
                  },
                ]}
              >
                <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                  Tiếp tục · Nguồn gốc
                </Text>
              </TactilePressable>
            </View>
          ) : draft.step === 2 ? (
            <View style={styles.stepBody}>
              <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                Bước 2 · Khai báo nguồn gốc câu chuyện
              </Text>

              {ORIGIN_OPTIONS.map((opt) => {
                const selected = draft.originDeclaration === opt.value;
                return (
                  <TactilePressable
                    accessibilityLabel={opt.title}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    feedback="tint"
                    key={opt.value}
                    onPress={() => updateDraft({ originDeclaration: opt.value })}
                    style={[
                      styles.optionCard,
                      ELEVATION.card,
                      {
                        backgroundColor: selected ? layers.amberTint : colors.surface,
                        borderColor: selected ? layers.amberBorder : layers.hairline,
                      },
                    ]}
                  >
                    <Text style={[typography.bodySemiBold, { color: colors.textPrimary }]}>
                      {selected ? "● " : "○ "}
                      {opt.title}
                    </Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      {opt.description}
                    </Text>
                  </TactilePressable>
                );
              })}

              {draft.originDeclaration === "REAL_HISTORICAL" ? (
                <View style={styles.fieldGroup}>
                  <View style={styles.labelRow}>
                    <Text style={[typography.label, { color: colors.textPrimary }]}>
                      Nguồn tham khảo (bắt buộc)
                    </Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      {draft.sourceNote.trim().length}/{SOURCE_NOTE_MAX_CHARS}
                    </Text>
                  </View>
                  <TextInput
                    accessibilityLabel="Nguồn tham khảo cho truyện tư liệu"
                    maxLength={SOURCE_NOTE_MAX_CHARS + 20}
                    multiline
                    numberOfLines={3}
                    onChangeText={(text) => updateDraft({ sourceNote: text })}
                    placeholder="Ví dụ: Địa chí địa phương, bia di tích, sách lịch sử hoặc ghi chép của nhân chứng..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      typography.body,
                      styles.multilineSmall,
                      {
                        color: colors.textPrimary,
                        backgroundColor: colors.surface,
                        borderColor:
                          report.sourceNoteError !== null ? colors.alertMystery : colors.border,
                      },
                    ]}
                    textAlignVertical="top"
                    value={draft.sourceNote}
                  />
                  {report.sourceNoteError !== null ? (
                    <Text style={[typography.caption, { color: colors.alertMystery }]}>
                      {report.sourceNoteError}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.rowActions}>
                <TactilePressable
                  accessibilityLabel="Quay lại bước 1"
                  accessibilityRole="button"
                  onPress={() => setStep(1)}
                  style={[
                    styles.secondaryButton,
                    { backgroundColor: colors.surface, borderColor: layers.hairline },
                  ]}
                >
                  <Text style={[typography.button, { color: colors.textPrimary }]}>Quay lại</Text>
                </TactilePressable>
                <TactilePressable
                  accessibilityLabel="Sang bước 3 viết nội dung"
                  accessibilityRole="button"
                  disabled={!report.step2Valid}
                  onPress={() => setStep(3)}
                  style={[
                    styles.primaryButtonFlex,
                    {
                      backgroundColor: colors.primaryAccessible,
                    },
                  ]}
                >
                  <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                    Tiếp tục · Viết bài
                  </Text>
                </TactilePressable>
              </View>
            </View>
          ) : (
            <View style={styles.stepBody}>
              <Text style={[typography.subheading, { color: colors.textPrimary }]}>
                Bước 3 · Viết câu chuyện của bạn
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={[typography.label, { color: colors.textPrimary }]}>Thể loại</Text>
                <View style={styles.categoryWrap}>
                  {CATEGORY_OPTIONS.map((cat) => {
                    const selected = draft.category === cat.value;
                    return (
                      <TactilePressable
                        accessibilityLabel={cat.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        key={cat.value}
                        onPress={() => updateDraft({ category: cat.value })}
                        style={[
                          styles.choiceChip,
                          {
                            backgroundColor: selected ? colors.primaryAccessible : colors.surface,
                            borderColor: selected ? colors.primaryAccessible : layers.hairline,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.label,
                            { color: selected ? primaryButtonTextColor : colors.textPrimary },
                          ]}
                        >
                          {cat.label}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={[typography.label, { color: colors.textPrimary }]}>
                    Tiêu đề câu chuyện
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      styles.tabularNums,
                      {
                        color:
                          report.titleLength > BUSINESS_RULES.STORY_TITLE_MAX_CHARS
                            ? colors.alertMystery
                            : colors.textMuted,
                      },
                    ]}
                  >
                    {report.titleLength}/{BUSINESS_RULES.STORY_TITLE_MAX_CHARS} ký tự
                  </Text>
                </View>
                <TextInput
                  accessibilityLabel="Tiêu đề câu chuyện"
                  maxLength={BUSINESS_RULES.STORY_TITLE_MAX_CHARS + 20}
                  onChangeText={(text) => updateDraft({ title: text })}
                  placeholder="Đặt một tiêu đề gợi cảm xúc cho vùng đất này..."
                  placeholderTextColor={colors.textMuted}
                  style={[
                    typography.subheading,
                    styles.input,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surface,
                      borderColor: report.titleError !== null ? colors.alertMystery : layers.hairline,
                    },
                  ]}
                  value={draft.title}
                />
                {report.titleError !== null ? (
                  <Text style={[typography.caption, { color: colors.alertMystery }]}>
                    {report.titleError}
                  </Text>
                ) : null}
              </View>

              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={[typography.label, { color: colors.textPrimary }]}>
                    Nội dung câu chuyện
                  </Text>
                  <Text
                    style={[
                      typography.caption,
                      styles.tabularNums,
                      {
                        color:
                          report.bodyError !== null
                            ? colors.alertMystery
                            : colors.secondaryField,
                      },
                    ]}
                  >
                    {report.wordCount} / {BUSINESS_RULES.STORY_MIN_WORDS}–
                    {BUSINESS_RULES.STORY_MAX_WORDS} từ
                  </Text>
                </View>
                <AnimatedProgressBar
                  fillColor={
                    report.wordCount >= BUSINESS_RULES.STORY_MIN_WORDS &&
                    report.wordCount <= BUSINESS_RULES.STORY_MAX_WORDS
                      ? colors.secondaryField
                      : report.wordCount > BUSINESS_RULES.STORY_MAX_WORDS
                        ? colors.alertMystery
                        : colors.primaryAccessible
                  }
                  height={6}
                  progress={Math.min(1, report.wordCount / BUSINESS_RULES.STORY_MIN_WORDS)}
                  trackColor={layers.hairline}
                />
                <TextInput
                  accessibilityLabel="Nội dung câu chuyện"
                  multiline
                  numberOfLines={12}
                  onChangeText={handleBodyChange}
                  placeholder="Kể lại câu chuyện như đang ngồi bên hiên trà trò chuyện cùng một người bạn phương xa..."
                  placeholderTextColor={colors.textMuted}
                  style={[
                    typography.storyBody,
                    styles.storyBodyInput,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surface,
                      borderColor:
                        report.tier1Issues.length > 0 || report.bodyError !== null
                          ? colors.alertMystery
                          : layers.hairline,
                    },
                  ]}
                  textAlignVertical="top"
                  value={draft.bodyContent}
                />
                {report.bodyError !== null ? (
                  <Text style={[typography.caption, { color: colors.alertMystery }]}>
                    {report.bodyError}
                  </Text>
                ) : null}
              </View>

              {report.tier1Issues.length > 0 ? (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.tier1AlertBox,
                    {
                      backgroundColor: layers.crimsonTint,
                      borderColor: layers.crimsonBorder,
                    },
                  ]}
                >
                  <Text style={[typography.label, { color: colors.alertMystery }]}>
                    Cần chỉnh {report.tier1Issues.length} chi tiết trước khi gửi duyệt
                  </Text>
                  {keyedTier1Issues.map(({ key, issue }) => (
                    <View
                      key={key}
                      style={[
                        styles.tier1IssueRow,
                        { borderColor: layers.hairline, backgroundColor: colors.background },
                      ]}
                    >
                      <Text style={[typography.bodySemiBold, { color: colors.alertMystery }]}>
                        Đoạn cần sửa: “{issue.excerpt}”
                      </Text>
                      <Text style={[typography.caption, { color: colors.textPrimary }]}>
                        {issue.suggestionVi}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              {submitError !== null ? (
                <Text
                  accessibilityRole="alert"
                  style={[typography.caption, { color: colors.alertMystery }]}
                >
                  {submitError}
                </Text>
              ) : null}

              <View style={styles.rowActions}>
                <TactilePressable
                  accessibilityLabel="Quay lại bước 2"
                  accessibilityRole="button"
                  disabled={submitting}
                  onPress={() => setStep(2)}
                  style={[
                    styles.secondaryButton,
                    { backgroundColor: colors.surface, borderColor: layers.hairline },
                  ]}
                >
                  <Text style={[typography.button, { color: colors.textPrimary }]}>Quay lại</Text>
                </TactilePressable>

                <TactilePressable
                  accessibilityLabel="Gửi duyệt câu chuyện"
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !report.canSubmit || submitting, busy: submitting }}
                  disabled={!report.canSubmit || submitting}
                  onPress={() => {
                    void handleSubmit();
                  }}
                  style={[
                    styles.primaryButtonFlex,
                    {
                      backgroundColor: colors.primaryAccessible,
                    },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color={primaryButtonTextColor} size="small" />
                  ) : (
                    <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                      Gửi duyệt
                    </Text>
                  )}
                </TactilePressable>
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 104,
    gap: 16,
  },
  headerBlock: {
    gap: 4,
  },
  noticeCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  restoreCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  stepperBar: {
    flexDirection: "row",
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: HAIRLINE_WIDTH,
    padding: 4,
    gap: 4,
  },
  stepTab: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  tabularNums: {
    fontVariant: ["tabular-nums"],
  },
  wordMeterTrack: {
    height: 4,
    borderRadius: RADII.full,
    overflow: "hidden",
  },
  wordMeterFill: {
    height: "100%",
    borderRadius: RADII.full,
  },
  stepBody: {
    gap: 14,
  },
  fieldGroup: {
    gap: 8,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  input: {
    minHeight: 46,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  multilineSmall: {
    minHeight: 96,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  storyBodyInput: {
    minHeight: 240,
    borderRadius: RADII.md,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  chipRow: {
    gap: 8,
    paddingVertical: 2,
  },
  categoryWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  choiceChip: {
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  optionCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  fuzzyPreviewCard: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  fuzzyCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
  },
  fuzzyRightCol: {
    flex: 1,
    gap: 8,
  },
  radiusChipsRow: {
    flexDirection: "row",
    gap: 6,
  },
  radiusChip: {
    minHeight: 34,
    borderRadius: RADII.full,
    borderWidth: 1,
    paddingHorizontal: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  tier1AlertBox: {
    borderRadius: RADII.lg,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  tier1IssueRow: {
    borderRadius: RADII.sm,
    borderCurve: "continuous",
    borderWidth: 1,
    padding: 10,
    gap: 4,
  },
  rowActions: {
    flexDirection: "row",
    gap: 10,
  },
  primaryButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  primaryButtonFlex: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryButton: {
    minHeight: 48,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
  },
  primarySmallButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  secondarySmallButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADII.full,
    borderCurve: "continuous",
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
});
