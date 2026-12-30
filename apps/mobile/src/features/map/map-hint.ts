import { storage } from "../../lib/storage";

export const FIRST_STORY_HINT_DISMISSED_KEY = "ngheke.onboarding.v1.hint_dismissed";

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
