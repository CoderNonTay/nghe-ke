/**
 * Vitest không chạy trình biên dịch của Next nên `next/font/google` không có sẵn hàm tải font.
 * Stub này trả về đúng hình dạng `{ className, style, variable }` để `app/demo/page.tsx` render được trong test.
 */
function fontStub(options?: { variable?: string }) {
  return {
    className: "lt-font-stub",
    style: { fontFamily: "serif" },
    variable: options?.variable ?? "",
  };
}

export const Newsreader = fontStub;
export const Literata = fontStub;
export const Be_Vietnam_Pro = fontStub;
