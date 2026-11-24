/**
 * Bộ sinh và kiểm tra UUID v4 chuẩn RFC 4122 cho header `Idempotency-Key`
 * (khớp kiểm tra UUID phía API cho mở khóa, gửi truyện, nhận nhiệm vụ và bình luận).
 */

export const UUID_V4_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuidV4(value: string): boolean {
  return UUID_V4_PATTERN.test(value);
}

export function generateUuidV4(): string {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj !== undefined && typeof cryptoObj.randomUUID === "function") {
    const candidate = cryptoObj.randomUUID();
    if (UUID_V4_PATTERN.test(candidate)) {
      return candidate;
    }
  }

  const bytes = new Uint8Array(16);
  if (cryptoObj !== undefined && typeof cryptoObj.getRandomValues === "function") {
    cryptoObj.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }

  // Đặt version = 4 (0100) và variant RFC 4122 (10xx)
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
