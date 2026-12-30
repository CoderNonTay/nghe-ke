import type { OriginDeclaration, StoryCategory } from "../schemas.js";
import { getProvinceGazetteer } from "./gazetteer.js";
import { computeTrailProgress, formatTrailStopRoman } from "./lantern-trails.js";
import type {
  LanternTrail,
  ProvinceGazetteerEntry,
  ReaderMarginaliaNote,
  RetentionStoryInput,
} from "./types.js";

export type { ReaderMarginaliaNote } from "./types.js";

export interface BuildReaderMarginaliaInput {
  readonly story: RetentionStoryInput;
  readonly gazetteer?: ProvinceGazetteerEntry;
  readonly trails?: readonly LanternTrail[];
}

const ORIGIN_MARGINALIA_LABEL: Readonly<Record<OriginDeclaration, string>> = {
  REAL_HISTORICAL: "Tư liệu & ký ức có thật",
  ORAL_FOLKLORE: "Truyền khẩu dân gian",
  INSPIRED_FICTION: "Sáng tác lấy cảm hứng từ địa danh",
};

const CATEGORY_MARGINALIA_LABEL: Readonly<Record<StoryCategory, string>> = {
  CULTURE_HISTORY: "Văn hóa · Lịch sử",
  STREET_LIFE: "Đời sống phố phường",
  LEGEND_MYSTERY: "Giai thoại · Huyền bí",
};

export function buildReaderMarginalia(
  input: BuildReaderMarginaliaInput,
): readonly ReaderMarginaliaNote[] {
  const { story } = input;
  const gazetteer = input.gazetteer ?? getProvinceGazetteer(story.province_code);
  const notes: ReaderMarginaliaNote[] = [];

  const provinceLabel = gazetteer?.name ?? story.province_name ?? `Mã ${story.province_code}`;
  const placeLabel =
    story.place_label?.trim() ||
    story.ward_display_name?.trim() ||
    story.ward_or_commune_name?.trim() ||
    provinceLabel;

  const originLabel = story.origin_declaration
    ? ORIGIN_MARGINALIA_LABEL[story.origin_declaration]
    : "Ký ức bản địa";
  const categoryLabel = CATEGORY_MARGINALIA_LABEL[story.category];

  notes.push({
    id: `marginalia-heritage-${story.id}`,
    kind: "heritage",
    title: `Mạch di sản · ${provinceLabel}`,
    body: gazetteer
      ? `${originLabel} (${categoryLabel}). ${
          story.category === "LEGEND_MYSTERY"
            ? gazetteer.folkloreNotes
            : gazetteer.culturalHeritage
        }`
      : `${originLabel} (${categoryLabel}) gắn với không gian ${placeLabel}.`,
  });

  if (gazetteer) {
    notes.push({
      id: `marginalia-dialect-${story.id}`,
      kind: "dialect",
      title: `Làng nghề & Phương ngữ · ${gazetteer.regionLabel}`,
      body: gazetteer.craftAndDialect,
    });

    const sovereigntySuffix = gazetteer.archipelagoNote
      ? ` ${gazetteer.archipelagoNote}`
      : "";
    notes.push({
      id: `marginalia-geography-${story.id}`,
      kind: "geography",
      title: `Không gian địa lý · ${placeLabel}`,
      body: `${gazetteer.terrainClimate}${sovereigntySuffix}`,
    });
  } else {
    notes.push({
      id: `marginalia-geography-${story.id}`,
      kind: "geography",
      title: `Không gian địa lý · ${placeLabel}`,
      body: `Câu chuyện neo trong vùng công khai quanh ${placeLabel}, ${provinceLabel}.`,
    });
  }

  if (input.trails && input.trails.length > 0) {
    for (const trail of input.trails) {
      const stopIdx = trail.stops.findIndex((stop) => stop.story.id === story.id);
      if (stopIdx < 0) continue;
      const stop = trail.stops[stopIdx];
      if (!stop) continue;
      const progress = computeTrailProgress(trail);
      const stageMeta = progress.stages[stopIdx];
      const roman = formatTrailStopRoman(stop.order);
      notes.push({
        id: `marginalia-trail-${trail.id}-${story.id}`,
        kind: "trail",
        title: `Cung đường · ${trail.title}`,
        body: `Chặng ${roman}/${trail.stops.length} (${progress.completionSealTitle}). ${
          stageMeta?.directionalHint ?? `Điểm dừng tại ${placeLabel}.`
        }`,
      });
      break;
    }
  }

  return notes;
}
