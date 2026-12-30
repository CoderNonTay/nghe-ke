import {
  getProvinceRegionCode,
  getProvinceSealMotifDescription,
  getProvinceSealMotifId,
  getProvinceSealMotifName,
  getRegionalSealEntry,
  PROVINCE_SEAL_MOTIF_MAP,
  REGIONAL_SEAL_BY_CODE,
  REGIONAL_SEAL_CATALOG,
  REGIONAL_SEAL_MOTIF_IDS,
  REGIONAL_SEAL_MOTIFS,
  type RegionalSealCatalogEntry,
  type RegionalSealMotifId,
  type RegionalSealMotifMeta,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";

export {
  getProvinceRegionCode,
  getProvinceSealMotifDescription,
  getProvinceSealMotifId,
  getProvinceSealMotifName,
  getRegionalSealEntry,
  PROVINCE_SEAL_MOTIF_MAP,
  REGIONAL_SEAL_BY_CODE,
  REGIONAL_SEAL_CATALOG,
  REGIONAL_SEAL_MOTIF_IDS,
  REGIONAL_SEAL_MOTIFS,
  type RegionalSealCatalogEntry,
  type RegionalSealMotifId,
  type RegionalSealMotifMeta,
};

export interface RegionalSealGlyphProps {
  provinceCode: string;
  size?: number;
  className?: string;
}

const STROKE = 1.35;

export function RegionalSealGlyph({
  provinceCode,
  size = 28,
  className,
}: RegionalSealGlyphProps) {
  const motif = getProvinceSealMotifId(provinceCode);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
      data-seal-motif={motif}
    >
      {motif === "thap-rua" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 4.4V6.4" />
          <path d="M10.4 10.2Q11.5 11.1 12.6 10.4Q18 6.4 23.4 10.4Q24.5 11.1 25.6 10.2" />
          <path d="M6.2 16Q7.5 17 8.9 16.2Q18 11.6 27.1 16.2Q28.5 17 29.8 16" />
          <circle cx="18" cy="12.8" r="2" />
          <path d="M18 9.6V10.8M18 14.8V15.8M14.8 12.8H16M20 12.8H21.2" strokeWidth="1.1" />
          <path d="M10.8 16.2V26.6M15 16.2V26.6M21 16.2V26.6M25.2 16.2V26.6" />
          <path d="M15 26.6V21.8A3 3 0 0 1 21 21.8V26.6" />
          <path d="M8.2 26.6H27.8" />
          <path d="M6.4 30Q12.2 28.5 18 30T29.6 30" />
          <path d="M11 32.4Q18 31.2 25 32.4" strokeWidth="1.1" />
        </g>
      )}

      {motif === "mai-dinh" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.2 10.8A3.8 3.8 0 0 1 21.8 10.8" />
          <circle cx="18" cy="10" r="0.95" fill="currentColor" stroke="none" />
          <path
            d="M18 5.2V4M14.5 6.4L13.6 5.4M21.5 6.4L22.4 5.4M12.1 8.8L10.9 8.4M23.9 8.8L25.1 8.4"
            strokeWidth="1.1"
          />
          <path d="M10.6 12.6Q11.4 13.6 12.4 13.6H23.6Q24.6 13.6 25.4 12.6" />
          <path d="M5.4 19.6C9.6 19.4 11.4 16.5 12.4 13.6" />
          <path d="M30.6 19.6C26.4 19.4 24.6 16.5 23.6 13.6" />
          <path d="M4.8 18.7Q6.4 21.1 9.5 20.6H26.5Q29.6 21.1 31.2 18.7" />
          <path d="M15.2 13.8L14.2 20.4M18 13.6V20.4M20.8 13.8L21.8 20.4" strokeWidth="1.05" />
          <path d="M10.8 20.6V28.2M15.4 20.6V28.2M20.6 20.6V28.2M25.2 20.6V28.2" />
          <path d="M10.8 23.4H25.2" />
          <path d="M8.2 28.2H27.8M6.4 31H29.6" />
        </g>
      )}

      {motif === "non-cao" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9.2" cy="8.8" r="2.1" />
          <path d="M10.4 26.6L18 7.4L25.6 26.6" />
          <path d="M18 7.4L16.3 14.4L19.1 19.4" strokeWidth="1.1" />
          <path d="M4.6 27.4L10.2 14.6L14.2 21.2" />
          <path d="M22 20L26.2 13.2L31.4 27.4" />
          <path d="M5.6 22.8C8.6 21.1 11.2 21.3 13.6 22.6C16 23.9 19.4 23.9 22.4 22.2C25.2 20.8 28 21.1 30.6 22.6" />
          <path d="M8.4 27.6Q18 25.5 27.6 27.6" />
          <path d="M6 31Q18 28.9 30 31" strokeWidth="1.15" />
        </g>
      )}

      {motif === "hai-dang" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M18 4.4V6.2M12.2 6.8L13.9 8.1M23.8 6.8L22.1 8.1M10.2 10.6H12.5M23.5 10.6H25.8"
            strokeWidth="1.15"
          />
          <path d="M15.4 9.2A2.6 2.6 0 0 1 20.6 9.2" />
          <path d="M14.4 9.4H21.6M15.6 9.4V13.2H20.4V9.4M14 13.2H22" />
          <circle cx="18" cy="11.3" r="1" fill="currentColor" stroke="none" />
          <path d="M15.4 13.2L13.5 24.4M20.6 13.2L22.5 24.4" />
          <path d="M14.8 17.2H21.2M14.2 21H21.8" strokeWidth="1.1" />
          <path d="M5.4 25.8Q9.6 22.4 13.8 25.8Q18 22.4 22.2 25.8Q26.4 22.4 30.6 25.8" />
          <path d="M4.6 29.6Q8.6 26.5 12.6 29.6Q16.6 26.5 20.6 29.6Q24.6 26.5 28.6 29.6Q30.2 28.4 31.4 29.3" />
          <path d="M9.4 32.3Q18 30.4 26.6 32.3" strokeWidth="1.1" />
        </g>
      )}

      {motif === "ngo-mon" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path d="M11.6 10.4Q18 6.2 24.4 10.4" />
          <path d="M10.4 13.8Q18 10.2 25.6 13.8" />
          <path d="M14.2 10.4V13.8M21.8 10.4V13.8" />
          <path d="M6 15.2Q8.8 12.6 11.4 14.4M30 15.2Q27.2 12.6 24.6 14.4" />
          <path d="M6.6 15.8H29.4V26H6.6Z" />
          <path d="M15 26V20.8A3 3 0 0 1 21 20.8V26" />
          <path d="M9 26V22.2A1.8 1.8 0 0 1 12.6 22.2V26" />
          <path d="M23.4 26V22.2A1.8 1.8 0 0 1 27 22.2V26" />
          <path d="M5.6 29.2Q11.8 27.6 18 29.2T30.4 29.2" />
          <path d="M10.2 32Q18 30.8 25.8 32" strokeWidth="1.1" />
        </g>
      )}

      {motif === "rung-thong" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path d="M16.8 6.4L18 4.2L19.2 6.4" strokeWidth="1.15" />
          <path d="M18 5.4C16.7 11.4 14.2 16.8 11.8 21.6H24.2C21.8 16.8 19.3 11.4 18 5.4Z" />
          <path d="M15.2 15.4H20.8M13.6 18.8H22.4" strokeWidth="1.05" />
          <path d="M13 21.6V28.6M16.4 21.6V28.6M19.6 21.6V28.6M23 21.6V28.6" />
          <path d="M12.2 25H23.8" />
          <path d="M7.6 14.4L5 20H10.2Z" />
          <path d="M7.6 18.6L4.6 24.2H10.6Z" />
          <path d="M7.6 24.2V28.6" />
          <path d="M28.4 15.6L26 21H30.8Z" />
          <path d="M28.4 19.6L25.6 24.8H31.2Z" />
          <path d="M28.4 24.8V28.6" />
          <path d="M4.6 29.2Q18 27.6 31.4 29.2" />
          <path d="M9.6 32Q18 30.8 26.4 32" strokeWidth="1.1" />
        </g>
      )}

      {motif === "cau-vong" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path d="M15.2 14.8V10.4L18 7.4L20.8 10.4V14.8" />
          <circle cx="18" cy="11.6" r="1.1" strokeWidth="1.1" />
          <path d="M9.6 16.4V12.6L12.4 11L15.2 12.6" />
          <path d="M20.8 12.6L23.6 11L26.4 12.6V16.4" />
          <path d="M5.2 24.2Q18 11.4 30.8 24.2" />
          <path d="M7.6 24.2Q18 14.2 28.4 24.2" strokeWidth="1.15" />
          <path d="M4.4 24.2H31.6" />
          <path d="M12 19.8V24.2M15 17.6V24.2M18 16.9V24.2M21 17.6V24.2M24 19.8V24.2" strokeWidth="1.05" />
          <path d="M6.4 27.8Q12.2 26.6 18 27.8T29.6 27.8" />
          <path d="M10.4 30.8Q18 29.6 25.6 30.8" strokeWidth="1.1" />
        </g>
      )}

      {motif === "song-nuoc" && (
        <g stroke="currentColor" strokeWidth={STROKE} strokeLinecap="round" strokeLinejoin="round">
          <path d="M19.8 6.8A2.8 2.8 0 1 0 22.8 10.4A2.2 2.2 0 0 1 19.8 6.8Z" />
          <path d="M8.6 21.4V11.6M12 20.4V13.8" strokeWidth="1.15" />
          <path d="M5.6 13Q8.6 9.2 11.6 13M9.6 14.8Q12 11.8 14.4 14.8" />
          <path d="M27.2 21V11.2" strokeWidth="1.15" />
          <path d="M24.2 12.6Q27.2 8.6 30.2 12.6M25.4 15.8Q27.8 13.8 30.2 15.8" />
          <path d="M7.2 23.6Q18 29.2 28.8 23.6Q24.4 25.3 18 25.3Q11.6 25.3 7.2 23.6Z" />
          <path d="M20.2 21.3L22.4 19.1L24.6 21.3Z" />
          <path d="M20.8 24.3Q22.4 22.3 24 24.3" />
          <path d="M21.4 23.2L16.4 28.6" />
          <path d="M10.4 23.4V21.3" strokeWidth="1.15" />
          <circle cx="10.4" cy="20.4" r="1" fill="currentColor" stroke="none" />
          <path d="M6 29.4Q12 28.2 18 29.4T30 29.4" />
          <path d="M10.8 32Q18 30.9 25.2 32" strokeWidth="1.1" />
        </g>
      )}
    </svg>
  );
}
