import { describe, expect, it } from "vitest";
import { pickOracleCards, type RetentionStoryInput } from "../src/index.js";

describe("TD-59 Regression — @nghe-ke/shared Privacy & Edge Boundaries", () => {
  it("BUG-4: pickOracleCards không được giữ lại source_note hay trường nhạy cảm trên truyện đang bị khóa", () => {
    const secretSourceNote = "SECRET_SOURCE_NOTE_GATED_BEHIND_UNLOCK";
    const secretPhoneField = "0909998877_HASHED_OR_ENCRYPTED";

    const lockedStory = {
      id: "oracle-locked-1",
      slug: "oracle-locked-1",
      title: "Chuyện cổ bên sông",
      category: "CULTURE_HISTORY",
      province_code: "01",
      province_name: "TP. Hà Nội",
      lat: 21.0285,
      lng: 105.8542,
      hook_preview: "Đoạn đọc thử 20% hợp lệ.",
      unlock_state: "LOCKED",
      viewer: { unlock_state: "LOCKED" },
      body: "SECRET_BODY_SHOULD_STRIP",
      source_note: secretSourceNote,
      phone_encrypted: secretPhoneField,
      phone_hash: secretPhoneField,
    } as unknown as RetentionStoryInput;

    const cards = pickOracleCards([lockedStory], 7);
    expect(cards).toHaveLength(1);
    const serialized = JSON.stringify(cards[0]?.story);
    expect(serialized).not.toContain("SECRET_BODY_SHOULD_STRIP");
    expect(serialized).not.toContain(secretPhoneField);
    expect(serialized).not.toContain(secretSourceNote);
  });
});
