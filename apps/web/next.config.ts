import type { NextConfig } from "next";

/**
 * Bật `output: "standalone"` cho container production/Linux (TECH-P0-14).
 * Trên Windows chưa bật Developer Mode, bước `copyTracedFiles` của Next.js gặp `EPERM` khi tạo
 * symlink pnpm; vì vậy mặc định bật `standalone` trên mọi nền tảng non-win32 và khi đặt
 * `NEXT_BUILD_STANDALONE=1` (đã ghim cứng trong `apps/web/Dockerfile`).
 */
export function resolveNextConfig(
  env: Record<string, string | undefined> = process.env,
  platform: NodeJS.Platform = process.platform,
): NextConfig {
  const isStandaloneEnabled =
    env.NEXT_BUILD_STANDALONE === "1" ||
    env.NEXT_BUILD_STANDALONE === "true" ||
    (env.NEXT_BUILD_STANDALONE !== "0" && platform !== "win32");

  return {
    ...(isStandaloneEnabled ? { output: "standalone" } : {}),
    cacheMaxMemorySize: 20_971_520,
    images: {
      unoptimized: true,
    },
    poweredByHeader: false,
    webpack: (config) => {
      config.resolve.extensionAlias = {
        ".js": [".ts", ".tsx", ".js"],
      };
      return config;
    },
  };
}

const nextConfig: NextConfig = resolveNextConfig();

export default nextConfig;
