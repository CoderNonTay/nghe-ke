import { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TactilePressable } from "../../components/TactilePressable";
import { ApiClientError, type UpdateMePayload } from "../../lib/api-client";
import type { MeProfile } from "../../lib/auth-store";
import { HAIRLINE_WIDTH, RADII, SURFACE_LAYERS } from "../../theme/design-system";
import { useTheme } from "../../theme/ThemeProvider";
import { SealAvatar } from "./SealAvatar";

const DISPLAY_NAME_MIN_CHARS = 2;
const DISPLAY_NAME_MAX_CHARS = 60;
const BIO_MAX_CHARS = 300;

export interface EditProfileScreenProps {
  readonly user: MeProfile;
  readonly onSave: (payload: UpdateMePayload) => Promise<void>;
  readonly onCancel: () => void;
}

export interface ProfileValidationResult {
  readonly displayNameError: string | null;
  readonly bioError: string | null;
  readonly isValid: boolean;
}

/** Kiểm tra dữ liệu sửa hồ sơ khớp giới hạn `PATCH /me` (docs/15 S1-03). */
export function validateProfileDraft(displayName: string, bio: string): ProfileValidationResult {
  const trimmedName = displayName.trim();
  const trimmedBio = bio.trim();

  let displayNameError: string | null = null;
  if (trimmedName.length < DISPLAY_NAME_MIN_CHARS) {
    displayNameError = `Tên hiển thị cần ít nhất ${DISPLAY_NAME_MIN_CHARS} ký tự.`;
  } else if (trimmedName.length > DISPLAY_NAME_MAX_CHARS) {
    displayNameError = `Tên hiển thị tối đa ${DISPLAY_NAME_MAX_CHARS} ký tự.`;
  }

  let bioError: string | null = null;
  if (trimmedBio.length > BIO_MAX_CHARS) {
    bioError = `Lời giới thiệu tối đa ${BIO_MAX_CHARS} ký tự.`;
  }

  return {
    displayNameError,
    bioError,
    isValid: displayNameError === null && bioError === null,
  };
}

/**
 * Màn hình chỉnh sửa hồ sơ tối thiểu (tên hiển thị & lời giới thiệu) — docs/15 S1-06.
 * Ảnh đại diện dùng con dấu `SealAvatar` tự sinh; tải ảnh tùy chọn dời sang S5-05.
 */
export function EditProfileScreen({ user, onSave, onCancel }: EditProfileScreenProps) {
  const { colors, typography, isDark } = useTheme();
  const [displayName, setDisplayName] = useState(user.display_name);
  const [bio, setBio] = useState(user.bio ?? "");
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const validation = validateProfileDraft(displayName, bio);
  const primaryButtonTextColor = isDark ? colors.background : "#FFFFFF";
  const canSave = validation.isValid && !saving;

  const handleSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setSubmitError(null);

    try {
      await onSave({
        display_name: displayName.trim(),
        bio: bio.trim(),
      });
    } catch (error) {
      if (error instanceof ApiClientError) {
        setSubmitError(error.userMessage);
      } else {
        setSubmitError("Chưa lưu được thay đổi lúc này. Bạn vui lòng thử lại nhé.");
      }
    } finally {
      setSaving(false);
    }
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
          <View style={styles.headerRow}>
            <TactilePressable
              accessibilityLabel="Quay lại hồ sơ"
              accessibilityRole="button"
              disabled={saving}
              onPress={onCancel}
              style={styles.backButton}
            >
              <Text style={[typography.label, { color: colors.primaryAccessible }]}>← Quay lại</Text>
            </TactilePressable>
            <Text style={[typography.heading, { color: colors.textPrimary }]}>
              Chỉnh sửa hồ sơ
            </Text>
          </View>

          <View style={styles.previewRow}>
            <SealAvatar displayName={displayName.trim() || user.display_name} size={76} />
            <Text style={[typography.caption, styles.avatarHint, { color: colors.textMuted }]}>
              Con dấu đại diện được tạo tự động từ chữ cái đầu tên hiển thị của bạn.
            </Text>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={[typography.label, { color: colors.textPrimary }]}>Tên hiển thị</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {displayName.trim().length}/{DISPLAY_NAME_MAX_CHARS}
              </Text>
            </View>
            <TextInput
              accessibilityLabel="Tên hiển thị"
              editable={!saving}
              maxLength={DISPLAY_NAME_MAX_CHARS + 10}
              onChangeText={setDisplayName}
              placeholder="Ví dụ: Minh Anh"
              placeholderTextColor={colors.textMuted}
              style={[
                typography.body,
                styles.input,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surface,
                  borderColor:
                    validation.displayNameError !== null ? colors.alertMystery : colors.border,
                },
              ]}
              value={displayName}
            />
            {validation.displayNameError !== null ? (
              <Text style={[typography.caption, { color: colors.alertMystery }]}>
                {validation.displayNameError}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={[typography.label, { color: colors.textPrimary }]}>
                Lời giới thiệu ngắn
              </Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {bio.trim().length}/{BIO_MAX_CHARS}
              </Text>
            </View>
            <TextInput
              accessibilityLabel="Lời giới thiệu ngắn"
              editable={!saving}
              maxLength={BIO_MAX_CHARS + 20}
              multiline
              numberOfLines={4}
              onChangeText={setBio}
              placeholder="Vài dòng về bạn và những vùng đất bạn yêu thích..."
              placeholderTextColor={colors.textMuted}
              style={[
                typography.body,
                styles.multilineInput,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surface,
                  borderColor: validation.bioError !== null ? colors.alertMystery : colors.border,
                },
              ]}
              textAlignVertical="top"
              value={bio}
            />
            {validation.bioError !== null ? (
              <Text style={[typography.caption, { color: colors.alertMystery }]}>
                {validation.bioError}
              </Text>
            ) : null}
          </View>

          {submitError !== null ? (
            <Text
              accessibilityRole="alert"
              style={[typography.caption, { color: colors.alertMystery }]}
            >
              {submitError}
            </Text>
          ) : null}

          <View style={styles.actions}>
            <TactilePressable
              accessibilityLabel="Hủy chỉnh sửa"
              accessibilityRole="button"
              disabled={saving}
              onPress={onCancel}
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surface,
                  borderColor: SURFACE_LAYERS.day.hairline,
                  borderWidth: HAIRLINE_WIDTH,
                  borderRadius: RADII.md,
                  borderCurve: "continuous",
                },
              ]}
            >
              <Text style={[typography.button, { color: colors.textPrimary }]}>Hủy</Text>
            </TactilePressable>

            <TactilePressable
              accessibilityLabel="Lưu hồ sơ"
              accessibilityRole="button"
              accessibilityState={{ disabled: !canSave, busy: saving }}
              disabled={!canSave}
              onPress={() => {
                void handleSave();
              }}
              style={[
                styles.primaryButton,
                {
                  backgroundColor: colors.primaryAccessible,
                  borderRadius: RADII.md,
                  borderCurve: "continuous",
                  opacity: canSave ? 1 : 0.45,
                },
              ]}
            >
              {saving ? (
                <ActivityIndicator color={primaryButtonTextColor} size="small" />
              ) : (
                <Text style={[typography.button, { color: primaryButtonTextColor }]}>
                  Lưu thay đổi
                </Text>
              )}
            </TactilePressable>
          </View>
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
    gap: 18,
  },
  headerRow: {
    gap: 6,
  },
  backButton: {
    minHeight: 44,
    justifyContent: "center",
    alignSelf: "flex-start",
    paddingRight: 12,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatarHint: {
    flex: 1,
  },
  fieldGroup: {
    gap: 6,
  },
  labelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  input: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  multilineInput: {
    minHeight: 112,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryButton: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
});
