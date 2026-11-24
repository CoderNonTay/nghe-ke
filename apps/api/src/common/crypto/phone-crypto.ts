import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const HEX_KEY_REGEX = /^[0-9a-f]{64}$/i;

// Khóa mặc định tất định CHỈ dùng trong môi trường test tự động (NODE_ENV=test hoặc VITEST=true).
const TEST_DEFAULT_KEY_HEX = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const TEST_DEFAULT_PEPPER = "nghe-ke-test-only-phone-hash-pepper-32chars";

function isTestEnvironment(): boolean {
  return process.env.NODE_ENV === "test" || process.env.VITEST === "true";
}

function resolveEncryptionKey(keyHex?: string): Buffer {
  const raw = keyHex !== undefined ? keyHex.trim() : process.env.PHONE_ENCRYPTION_KEY?.trim();
  const effectiveHex = raw || (isTestEnvironment() ? TEST_DEFAULT_KEY_HEX : "");
  if (!effectiveHex) {
    throw new Error("Thiếu biến môi trường PHONE_ENCRYPTION_KEY (64 ký tự hex / 32 byte).");
  }
  if (!HEX_KEY_REGEX.test(effectiveHex)) {
    throw new Error("PHONE_ENCRYPTION_KEY không hợp lệ: cần đúng 64 ký tự hex (32 byte).");
  }
  return Buffer.from(effectiveHex, "hex");
}

function resolveHashPepper(pepper?: string): string {
  const raw = pepper !== undefined ? pepper.trim() : process.env.PHONE_HASH_PEPPER?.trim();
  const effective = raw || (isTestEnvironment() ? TEST_DEFAULT_PEPPER : "");
  if (!effective) {
    throw new Error("Thiếu biến môi trường PHONE_HASH_PEPPER.");
  }
  return effective;
}

/**
 * Mã hóa chuỗi PII bằng AES-256-GCM với bố cục `[IV 12 byte | ciphertext | authTag 16 byte]`.
 */
export function encryptPii(plaintext: string, keyHex?: string): Buffer {
  const key = resolveEncryptionKey(keyHex);
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, ciphertext, authTag]);
}

/**
 * Giải mã dữ liệu PII từ bố cục `[IV 12 byte | ciphertext | authTag 16 byte]`.
 */
export function decryptPii(buf: Buffer | Uint8Array, keyHex?: string): string {
  const data = Buffer.isBuffer(buf) ? buf : Buffer.from(buf.buffer, buf.byteOffset, buf.byteLength);
  if (data.length < IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error("Dữ liệu mã hóa không hợp lệ: độ dài quá ngắn.");
  }
  const key = resolveEncryptionKey(keyHex);
  const iv = data.subarray(0, IV_LENGTH);
  const authTag = data.subarray(data.length - AUTH_TAG_LENGTH);
  const ciphertext = data.subarray(IV_LENGTH, data.length - AUTH_TAG_LENGTH);
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString("utf8");
}

export function encryptPhone(e164: string, keyHex?: string): Buffer {
  return encryptPii(e164, keyHex);
}

export function decryptPhone(buf: Buffer | Uint8Array, keyHex?: string): string {
  return decryptPii(buf, keyHex);
}

/**
 * Băm SĐT chuẩn E.164 bằng HMAC-SHA256 với `PHONE_HASH_PEPPER` (trả về 64 ký tự hex).
 */
export function hashPhone(e164: string, pepper?: string): string {
  const effectivePepper = resolveHashPepper(pepper);
  return createHmac("sha256", effectivePepper).update(e164, "utf8").digest("hex");
}
