import { VIETNAM_PROVINCES } from "@nghe-ke/shared";
import type { MetadataRoute } from "next";
import { getSiteUrl, provinceToSlug } from "../lib/public-api";

export const dynamic = "force-dynamic";

const STATIC_LEGAL_AND_COMPLIANCE_PATHS = [
  "/phap-ly/chinh-sach-quyen-rieng-tu",
  "/phap-ly/dieu-khoan-su-dung",
  "/phap-ly/quy-tac-cong-dong",
  "/gioi-thieu",
  "/xoa-tai-khoan",
  "/lien-he-khan",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  const entries: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    ...STATIC_LEGAL_AND_COMPLIANCE_PATHS.map((path) => ({
      url: `${siteUrl}${path}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    ...VIETNAM_PROVINCES.map((province) => ({
      url: `${siteUrl}/tinh/${provinceToSlug(province)}`,
      lastModified,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
  ];

  return entries;
}
