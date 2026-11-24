export const dynamic = "force-dynamic";

const ANDROID_SHA256_FINGERPRINT_PATTERN = /^[0-9A-F]{2}(?::[0-9A-F]{2}){31}$/i;

/**
 * Tệp Android Digital Asset Links cho App Links (docs/15 S6-02).
 * Đọc `ANDROID_APP_PACKAGE` và `ANDROID_SHA256_CERT_FINGERPRINTS` (phân tách bằng dấu phẩy) từ biến môi trường.
 */
export async function GET(): Promise<Response> {
  const packageName = process.env.ANDROID_APP_PACKAGE?.trim() || "vn.ngheke.app";
  const rawFingerprints = process.env.ANDROID_SHA256_CERT_FINGERPRINTS?.trim() || "";
  const parsedFingerprints = rawFingerprints
    ? rawFingerprints
        .split(",")
        .map((fp) => fp.trim())
        .filter(Boolean)
    : [];

  const validFingerprints = parsedFingerprints
    .filter((fp) => ANDROID_SHA256_FINGERPRINT_PATTERN.test(fp))
    .map((fp) => fp.toUpperCase());

  const isConfigured =
    parsedFingerprints.length > 0 && validFingerprints.length === parsedFingerprints.length;

  const payload = [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName,
        sha256_cert_fingerprints: validFingerprints,
      },
    },
  ];

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": isConfigured ? "public, max-age=3600" : "no-store",
    },
  });
}
