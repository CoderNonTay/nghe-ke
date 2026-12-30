import { storage } from "../../lib/storage";

export const FIRST_STORY_HINT_DISMISSED_KEY = "ngheke.onboarding.v1.hint_dismissed";

let sessionHintDismissed = false;

export function hasDismissedFirstStepHint(): boolean {
  if (sessionHintDismissed) return true;
  try {
    const stored = storage.getBoolean(FIRST_STORY_HINT_DISMISSED_KEY) === true;
    if (stored) sessionHintDismissed = true;
    return stored;
  } catch {
    return sessionHintDismissed;
  }
}

export function markFirstStepHintDismissed(): void {
  sessionHintDismissed = true;
  try {
    storage.setBoolean(FIRST_STORY_HINT_DISMISSED_KEY, true);
  } catch {
    // Bỏ qua nếu bộ nhớ cục bộ tạm khóa
  }
}
