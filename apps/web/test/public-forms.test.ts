import { describe, expect, it } from "vitest";
import { readPublicForms } from "../src/lib/public-forms";

describe("@nghe-ke/web — cấu hình biểu mẫu trang đích (S0-06)", () => {
  it("chưa cấu hình → null để trang hiện 'sắp mở' thay vì giả vờ đã nhận dữ liệu", () => {
    expect(readPublicForms({})).toEqual({ waitlistUrl: null, storyUrl: null, contactEmail: null });
  });

  it("nhận URL https và email hợp lệ", () => {
    expect(
      readPublicForms({
        NEXT_PUBLIC_WAITLIST_FORM_URL: " https://forms.example.com/a ",
        NEXT_PUBLIC_STORY_FORM_URL: "https://forms.example.com/b?x=1",
        NEXT_PUBLIC_CONTACT_EMAIL: "lienhe@ngheke.example",
      }),
    ).toEqual({
      waitlistUrl: "https://forms.example.com/a",
      storyUrl: "https://forms.example.com/b?x=1",
      contactEmail: "lienhe@ngheke.example",
    });
  });

  it.each(["http://forms.example.com/a", "javascript:alert(1)", "forms.example.com", "  "])(
    "từ chối URL không an toàn hoặc sai dạng: %s",
    (value) => {
      expect(readPublicForms({ NEXT_PUBLIC_WAITLIST_FORM_URL: value }).waitlistUrl).toBeNull();
    },
  );

  it("từ chối email sai dạng", () => {
    expect(readPublicForms({ NEXT_PUBLIC_CONTACT_EMAIL: "khong-phai-email" }).contactEmail).toBeNull();
  });
});
