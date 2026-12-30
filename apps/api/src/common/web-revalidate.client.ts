import { Injectable, Logger, Optional } from "@nestjs/common";
import { VIETNAM_PROVINCES } from "@nghe-ke/shared";

const REVALIDATE_TIMEOUT_MS = 5_000;
const VALID_SLUG_REGEX = /^[a-z0-9-]+$/;

export interface WebRevalidateClientOptions {
  url?: string;
  secret?: string;
  fetchImpl?: typeof fetch;
  allowInTest?: boolean;
}

export interface RevalidateStoryTarget {
  slug: string;
  provinceCode?: string | null;
  provinceSlug?: string | null;
}

function isTestRuntime(): boolean {
  return process.env.NODE_ENV === "test" || Boolean(process.env.VITEST);
}

/** Chuẩn hóa chuỗi tiếng Việt sang slug đường dẫn web (`/tinh/<provinceSlug>`), khớp 100% `apps/web/src/lib/public-api.ts`. */
export function toVietnameseWebSlug(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const PROVINCE_SLUG_BY_CODE = new Map<string, string>(
  VIETNAM_PROVINCES.map((p) => [p.code, toVietnameseWebSlug(p.name)]),
);

export function resolveProvinceWebSlug(
  provinceCode?: string | null,
  explicitSlug?: string | null,
): string | null {
  if (explicitSlug) {
    const cleaned = toVietnameseWebSlug(explicitSlug.trim());
    return cleaned && VALID_SLUG_REGEX.test(cleaned) ? cleaned : null;
  }
  if (!provinceCode) return null;
  return PROVINCE_SLUG_BY_CODE.get(provinceCode.trim()) ?? null;
}

export function buildStoryRevalidatePaths(target: RevalidateStoryTarget): string[] {
  const slug = target.slug.trim().toLowerCase();
  if (!slug || !VALID_SLUG_REGEX.test(slug)) {
    return [];
  }
  const paths = [`/truyen/${slug}`, `/truyen/${slug}/opengraph-image`];
  const provinceSlug = resolveProvinceWebSlug(target.provinceCode, target.provinceSlug);
  if (provinceSlug) {
    paths.push(`/tinh/${provinceSlug}`);
  }
  return paths;
}

/**
 * Client nội bộ siêu nhẹ gọi `POST /api/revalidate` trên container `web` (TECH-P0-04).
 * - No-op êm khi thiếu `WEB_INTERNAL_REVALIDATE_URL` / `WEB_REVALIDATE_SECRET` hoặc trong môi trường test.
 * - Luôn làm mới đồng bộ 3 đường dẫn: `/truyen/<slug>`, `/truyen/<slug>/opengraph-image`, `/tinh/<provinceSlug>`.
 * - Không bao giờ ném lỗi ra ngoài luồng chính nếu `web` tạm thời không phản hồi.
 */
@Injectable()
export class WebRevalidateClient {
  private readonly logger = new Logger(WebRevalidateClient.name);
  private readonly options: WebRevalidateClientOptions;

  constructor(@Optional() options?: WebRevalidateClientOptions) {
    this.options = options ?? {};
  }

  async revalidateStory(target: RevalidateStoryTarget): Promise<boolean> {
    const paths = buildStoryRevalidatePaths(target);
    if (paths.length === 0) return false;
    return this.revalidatePaths(paths);
  }

  async revalidateStories(targets: readonly RevalidateStoryTarget[]): Promise<boolean> {
    const uniquePaths = Array.from(
      new Set(targets.flatMap((target) => buildStoryRevalidatePaths(target))),
    );
    if (uniquePaths.length === 0) return false;
    return this.revalidatePaths(uniquePaths);
  }

  async revalidatePaths(paths: readonly string[]): Promise<boolean> {
    if (paths.length === 0) return false;
    if (!this.options.allowInTest && isTestRuntime()) {
      return false;
    }

    const url = (this.options.url ?? process.env.WEB_INTERNAL_REVALIDATE_URL)?.trim();
    const secret = (this.options.secret ?? process.env.WEB_REVALIDATE_SECRET)?.trim();
    if (!url || !secret) {
      return false;
    }

    const fetchImpl = this.options.fetchImpl ?? fetch;
    try {
      const res = await fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-revalidate-secret": secret,
        },
        body: JSON.stringify({ paths }),
        signal: AbortSignal.timeout(REVALIDATE_TIMEOUT_MS),
      });
      if (!res.ok) {
        this.logger.warn(`Web revalidate trả HTTP ${res.status} cho ${paths.length} đường dẫn.`);
        return false;
      }
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Web revalidate không kết nối được (${paths.length} đường dẫn): ${msg}`);
      return false;
    }
  }
}
