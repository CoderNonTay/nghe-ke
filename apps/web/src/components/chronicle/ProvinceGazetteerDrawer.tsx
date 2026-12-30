"use client";

import {
  type ElevationBand,
  type FeedStory,
  type FogLightingState,
  getProvinceGazetteer,
  type PassportResponse,
  PROVINCE_GAZETTEER_CATALOG,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useMemo } from "react";
import { CloseIcon, MapPinIcon } from "../demo/DemoIcons";
import { Medallion3DWeb } from "./Medallion3DWeb";
import type { DemoTheme, PostcardPayload } from "./types";
import { useEdgeFadeScroll } from "./useEdgeFadeScroll";

export interface ProvinceGazetteerDrawerProps {
  readonly open: boolean;
  readonly provinceCode: string;
  readonly theme: DemoTheme;
  readonly stories: readonly FeedStory[];
  readonly passport: PassportResponse | null;
  readonly fogLighting?: FogLightingState;
  readonly reducedMotion?: boolean;
  readonly onClose: () => void;
  readonly onSelectProvinceCode: (code: string) => void;
  readonly onFlyToLandmark: (provinceCode: string, lat: number, lng: number) => void;
  readonly onSelectStory: (story: FeedStory) => void;
  readonly onOpenPostcard?: (payload: PostcardPayload) => void;
}

const ELEVATION_LABELS: Readonly<Record<ElevationBand, string>> = {
  coastal: "Duyên hải · Biển đảo",
  delta: "Đồng bằng châu thổ",
  midland: "Trung du bán sơn địa",
  highland: "Miền núi · Cao nguyên",
};

export function ProvinceGazetteerDrawer({
  open,
  provinceCode,
  theme,
  stories,
  passport,
  fogLighting,
  reducedMotion = false,
  onClose,
  onSelectProvinceCode,
  onFlyToLandmark,
  onSelectStory,
  onOpenPostcard,
}: ProvinceGazetteerDrawerProps) {
  const stripEdgeFade = useEdgeFadeScroll<HTMLElement>();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const entry = useMemo(
    () => getProvinceGazetteer(provinceCode) ?? PROVINCE_GAZETTEER_CATALOG[0],
    [provinceCode],
  );

  const provinceStories = useMemo(
    () => stories.filter((s) => s.province_code === (entry?.code ?? provinceCode)),
    [stories, entry?.code, provinceCode],
  );

  if (!open || !entry) return null;

  const passportRow = passport?.provinces.find((p) => p.province_code === entry.code);
  const stamped = Boolean(passportRow?.stamped);
  const remoteIlluminated =
    !stamped && Boolean(fogLighting?.remoteIlluminatedProvinces.includes(entry.code));
  const visitedAtLabel = stamped
    ? passportRow?.first_stamped_at
      ? `Đóng triện ${passportRow.first_stamped_at.slice(0, 10)}`
      : `${Math.max(1, passportRow?.count ?? 1)} lượt thực địa`
    : remoteIlluminated
      ? "Đã thắp từ xa"
      : "Chưa đặt chân";

  return (
    <div className="chr-ritual-layer chr-gazetteer-layer" data-theme={theme}>
      <button
        type="button"
        className="chr-ritual__scrim"
        aria-label="Đóng Hồ Sơ Dư Địa Chí"
        tabIndex={-1}
        onClick={onClose}
      />

      <aside
        className="chr-gazetteer chr-glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chr-gazetteer-title"
      >
        <header className="chr-gazetteer__head">
          <div>
            <p className="chr-gazetteer__kicker chr-t-micro">
              Dư Địa Chí 34 Tỉnh/Thành · {entry.regionLabel} · {ELEVATION_LABELS[entry.elevationBand]}
            </p>
            <h2 id="chr-gazetteer-title" className="chr-gazetteer__title">
              {entry.name}
            </h2>
            {entry.mergedFrom && (
              <p className="chr-gazetteer__merged chr-t-micro">
                Hợp nhất địa giới: {entry.mergedFrom}
              </p>
            )}
          </div>
          <button
            type="button"
            className="chr-ritual__close"
            onClick={onClose}
            aria-label="Đóng Dư Địa Chí"
          >
            <CloseIcon size={18} />
          </button>
        </header>

        <nav
          ref={stripEdgeFade.ref}
          className="chr-gazetteer__province-strip"
          style={stripEdgeFade.style}
          onScroll={stripEdgeFade.onScroll}
          aria-label="Chọn 34 tỉnh thành"
        >
          {PROVINCE_GAZETTEER_CATALOG.map((item) => (
            <button
              key={item.code}
              type="button"
              className="chr-gazetteer__prov-pill chr-t-micro chr-tabular"
              aria-pressed={item.code === entry.code}
              onClick={() => onSelectProvinceCode(item.code)}
            >
              {item.code} · {item.name.replace(/^(Thành phố|TP\.?|Tỉnh)\s+/i, "")}
            </button>
          ))}
        </nav>

        <div className="chr-gazetteer__body">
          <div className="chr-gazetteer__hero-grid">
            <div className="chr-gazetteer__medallion-box">
              <Medallion3DWeb
                provinceCode={entry.code}
                provinceName={entry.name}
                stamped={stamped}
                remoteIlluminated={remoteIlluminated}
                visitedAtLabel={visitedAtLabel}
                storyCount={provinceStories.length}
                reducedMotion={reducedMotion}
                onOpenPostcard={
                  onOpenPostcard
                    ? () =>
                        onOpenPostcard({
                          kind: "province",
                          title: `Dư Địa Chí · ${entry.name}`,
                          quote: entry.culturalHeritage,
                          placeLabel: entry.name,
                          provinceCode: entry.code,
                          provinceName: entry.name,
                          categoryLabel: entry.regionLabel,
                          visitedAtLabel,
                        })
                    : undefined
                }
              />
            </div>

            <div className="chr-gazetteer__dossier">
              {entry.archipelagoNote && (
                <div className="chr-gazetteer__sovereignty" role="note">
                  <strong className="chr-t-micro">Chủ quyền Biển Đảo Việt Nam</strong>
                  <p className="chr-t-body">{entry.archipelagoNote}</p>
                </div>
              )}

              <section className="chr-gazetteer__section">
                <h3 className="chr-t-micro">Địa hình &amp; Khí hậu</h3>
                <p className="chr-t-body">{entry.terrainClimate}</p>
              </section>

              <section className="chr-gazetteer__section">
                <h3 className="chr-t-micro">Di sản văn hóa</h3>
                <p className="chr-t-body">{entry.culturalHeritage}</p>
              </section>

              <section className="chr-gazetteer__section">
                <h3 className="chr-t-micro">Truyền thuyết &amp; Ký ức</h3>
                <p className="chr-t-body">{entry.folkloreNotes}</p>
              </section>

              <section className="chr-gazetteer__section">
                <h3 className="chr-t-micro">Làng nghề &amp; Phương ngữ</h3>
                <p className="chr-t-body">{entry.craftAndDialect}</p>
              </section>
            </div>
          </div>

          <section className="chr-gazetteer__landmarks">
            <h3 className="chr-t-card">Địa danh tiêu biểu (chạm để bay 3D tới nơi)</h3>
            <div className="chr-gazetteer__landmark-grid">
              {entry.landmarks.map((lm) => (
                <button
                  key={lm.name}
                  type="button"
                  className="chr-gazetteer__landmark-card"
                  onClick={() => onFlyToLandmark(entry.code, lm.lat, lm.lng)}
                >
                  <span className="chr-gazetteer__landmark-title chr-t-label">
                    <MapPinIcon size={14} />
                    <span>{lm.name}</span>
                  </span>
                  <span className="chr-gazetteer__landmark-desc chr-t-micro">{lm.summary}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="chr-gazetteer__stories">
            <h3 className="chr-t-card">
              Câu chuyện tại {entry.name} ({provinceStories.length})
            </h3>
            {provinceStories.length === 0 ? (
              <p className="chr-t-label chr-gazetteer__empty">
                Vùng đất này đang chờ câu chuyện tiếp theo của lữ khách.
              </p>
            ) : (
              <div className="chr-gazetteer__story-list">
                {provinceStories.slice(0, 4).map((story) => (
                  <button
                    key={story.id}
                    type="button"
                    className="chr-gazetteer__story-item"
                    onClick={() => onSelectStory(story)}
                  >
                    <span className="chr-t-label">{story.title}</span>
                    <span className="chr-t-micro">
                      {story.place_label} ·{" "}
                      {story.viewer.unlock_state === "LOCKED" ? "Đọc thử 20%" : "Đã mở"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
