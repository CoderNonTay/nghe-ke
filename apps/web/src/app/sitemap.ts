import { VIETNAM_PROVINCES } from "@nghe-ke/shared";
import type { MetadataRoute } from "next";
import {
  buildWardSlug,
  fetchPlaceStories,
  getApiBaseUrl,
  getSiteUrl,
  provinceToSlug,
} from "../lib/public-api";

export const revalidate = 3600;

const SITEMAP_PROVINCE_BATCH_SIZE = 6;
const SITEMAP_STORIES_PER_PROVINCE_LIMIT = 100;

const STATIC_LEGAL_AND_COMPLIANCE_PATHS = [
  "/phap-ly/chinh-sach-quyen-rieng-tu",
  "/phap-ly/dieu-khoan-su-dung",
  "/phap-ly/quy-tac-cong-dong",
  "/gioi-thieu",
  "/xoa-tai-khoan",
  "/lien-he-khan",
] as const;

function parsePublishedDate(raw: string | null | undefined, fallback: Date): Date {
  if (!raw) return fallback;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const generatedAt = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified: generatedAt,
      changeFrequency: "daily",
      priority: 1,
    },
    ...STATIC_LEGAL_AND_COMPLIANCE_PATHS.map((path) => ({
      url: `${siteUrl}${path}`,
      lastModified: generatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...VIETNAM_PROVINCES.map((province) => ({
      url: `${siteUrl}/tinh/${provinceToSlug(province)}`,
      lastModified: generatedAt,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];

  // SEO Đợt A (0 endpoint mới, 0 migration): khi API sẵn sàng, lập chỉ mục thêm /truyen/[slug] & ward có bài.
  const apiBase = getApiBaseUrl();
  if (!apiBase) {
    return entries;
  }

  const seenStoryUrls = new Set<string>();
  const seenWardUrls = new Set<string>();

  for (let i = 0; i < VIETNAM_PROVINCES.length; i += SITEMAP_PROVINCE_BATCH_SIZE) {
    const batch = VIETNAM_PROVINCES.slice(i, i + SITEMAP_PROVINCE_BATCH_SIZE);
    const pages = await Promise.all(
      batch.map((province) =>
        fetchPlaceStories(province.code, {
          apiBaseUrl: apiBase,
          limit: SITEMAP_STORIES_PER_PROVINCE_LIMIT,
        }),
      ),
    );

    for (let idx = 0; idx < batch.length; idx += 1) {
      const province = batch[idx];
      const page = pages[idx];
      if (!province || !page || page.is_sample || page.items.length === 0) continue;

      const provinceSlug = provinceToSlug(province);
      for (const story of page.items) {
        const storyUrl = `${siteUrl}/truyen/${encodeURIComponent(story.slug)}`;
        const lastMod = parsePublishedDate(story.published_at, generatedAt);
        if (!seenStoryUrls.has(storyUrl)) {
          seenStoryUrls.add(storyUrl);
          entries.push({
            url: storyUrl,
            lastModified: lastMod,
            changeFrequency: "weekly",
            priority: 0.7,
          });
        }

        const wardSlug = buildWardSlug(story.ward_display_name, story.ward_code);
        const wardUrl = `${siteUrl}/tinh/${provinceSlug}/${wardSlug}`;
        if (!seenWardUrls.has(wardUrl)) {
          seenWardUrls.add(wardUrl);
          entries.push({
            url: wardUrl,
            lastModified: lastMod,
            changeFrequency: "weekly",
            priority: 0.65,
          });
        }
      }
    }
  }

  return entries;
}
