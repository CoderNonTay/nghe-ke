import { describe, expect, it } from "vitest";
import {
  ARTIFACT_CATALOG,
  type ArtifactId,
  buildJourneyNotebook,
  buildLanternTrails,
  buildReaderMarginalia,
  computeArtifactUnlockStates,
  computeTrailProgress,
  getProvinceGazetteer,
  type PostcardArchiveItem,
  PROVINCE_GAZETTEER_CATALOG,
  type RetentionStoryInput,
  VIETNAM_PROVINCES,
} from "../src/index.js";

function makeStory(
  id: string,
  provinceCode: string,
  lat: number,
  lng: number,
  overrides: Partial<RetentionStoryInput> = {},
): RetentionStoryInput {
  return {
    id,
    slug: `slug-${id}`,
    title: overrides.title ?? `Truyện ${id}`,
    category: overrides.category ?? "CULTURE_HISTORY",
    province_code: provinceCode,
    province_name: overrides.province_name,
    ward_display_name: overrides.ward_display_name ?? "Phường Trung Tâm",
    place_label: overrides.place_label ?? "Địa danh cổ",
    lat,
    lng,
    unlock_radius_m: overrides.unlock_radius_m ?? 250,
    trending_score: overrides.trending_score ?? 80,
    origin_declaration: overrides.origin_declaration ?? "REAL_HISTORICAL",
    ...overrides,
  };
}

function makeRichCanonicalStories(): RetentionStoryInput[] {
  return [
    // Hà Nội (01) - 3 chặng
    makeStory("hn-1", "01", 21.0285, 105.8542, { place_label: "Hồ Gươm", trending_score: 99 }),
    makeStory("hn-2", "01", 21.0315, 105.8525, { place_label: "Ô Quan Chưởng", trending_score: 95 }),
    makeStory("hn-3", "01", 21.0365, 105.8529, { place_label: "Hàng Ngang", trending_score: 91 }),
    // Huế (46) - 3 chặng
    makeStory("hue-1", "46", 16.4637, 107.5909, { place_label: "Cầu Trường Tiền", trending_score: 96 }),
    makeStory("hue-2", "46", 16.469, 107.5892, { place_label: "Ngọ Môn", trending_score: 92 }),
    makeStory("hue-3", "46", 16.4535, 107.545, { place_label: "Chùa Thiên Mụ", trending_score: 88 }),
    // Đà Lạt / Lâm Đồng (68) - 3 chặng
    makeStory("dl-1", "68", 11.9404, 108.4583, { place_label: "Hồ Xuân Hương", trending_score: 94 }),
    makeStory("dl-2", "68", 11.9465, 108.442, { place_label: "Ga Đà Lạt", trending_score: 90 }),
    makeStory("dl-3", "68", 11.932, 108.436, { place_label: "Đồi Thông", trending_score: 86 }),
    // TP.HCM (79) - 3 chặng
    makeStory("sg-1", "79", 10.7769, 106.7009, { place_label: "Bến Bạch Đằng", trending_score: 97 }),
    makeStory("sg-2", "79", 10.7681, 106.7038, { place_label: "Bến Nhà Rồng", trending_score: 93 }),
    makeStory("sg-3", "79", 10.7798, 106.699, { place_label: "Nhà thờ Đức Bà", trending_score: 89 }),
    // Hải Trình Biển Đảo: Hoàng Sa (48), Trường Sa (56), Côn Đảo (79)
    makeStory("hs-1", "48", 16.5333, 111.6167, {
      title: "Hải đăng Hoàng Sa",
      place_label: "Quần đảo Hoàng Sa (Việt Nam)",
      ward_display_name: "Đặc khu Hoàng Sa",
      trending_score: 100,
    }),
    makeStory("ts-1", "56", 9.65, 114.25, {
      title: "Đảo Sinh Tồn Trường Sa",
      place_label: "Quần đảo Trường Sa (Việt Nam)",
      ward_display_name: "Đặc khu Trường Sa",
      trending_score: 98,
    }),
    makeStory("cd-1", "79", 8.6833, 106.6, {
      title: "Đèn biển Côn Đảo",
      place_label: "Đặc khu Côn Đảo",
      ward_display_name: "Đặc khu Côn Đảo",
      trending_score: 90,
    }),
  ];
}

const BANNED_PHASE_AND_GEO_REGEX =
  /(?:^|[^\p{L}])(?:quận|huyện)(?=[^\p{L}]|$)|63\s*tỉnh|xu\s*vàng|\bvip\b|ngọc\s*kể/iu;

describe("TD-59 Black-Box Acceptance — @nghe-ke/shared (M1)", () => {
  it("PROVINCE_GAZETTEER_CATALOG phủ đủ 34 tỉnh/thành (15 BAC · 11 TRUNG · 8 NAM), ghi chú Hoàng Sa (48) & Trường Sa (56), không chứa chuỗi cấm", () => {
    expect(PROVINCE_GAZETTEER_CATALOG).toHaveLength(34);

    const provinceCodes = new Set(VIETNAM_PROVINCES.map((p) => p.code));
    const gazetteerCodes = new Set(PROVINCE_GAZETTEER_CATALOG.map((g) => g.code));
    expect(gazetteerCodes).toEqual(provinceCodes);

    const regionTotals = { BAC: 0, TRUNG: 0, NAM: 0 };
    for (const entry of PROVINCE_GAZETTEER_CATALOG) {
      regionTotals[entry.region] += 1;
      expect(getProvinceGazetteer(entry.code)).toEqual(entry);
      expect(entry.terrainClimate.trim().length).toBeGreaterThan(0);
      expect(entry.culturalHeritage.trim().length).toBeGreaterThan(0);
      expect(entry.folkloreNotes.trim().length).toBeGreaterThan(0);
      expect(entry.craftAndDialect.trim().length).toBeGreaterThan(0);
      expect(entry.landmarks.length).toBeGreaterThanOrEqual(1);

      const textBlob = [
        entry.name,
        entry.regionLabel,
        entry.mergedFrom ?? "",
        entry.terrainClimate,
        entry.culturalHeritage,
        entry.folkloreNotes,
        entry.craftAndDialect,
        entry.archipelagoNote ?? "",
        ...entry.landmarks.map((l) => `${l.name} ${l.summary}`),
      ].join(" ");
      expect(BANNED_PHASE_AND_GEO_REGEX.test(textBlob)).toBe(false);
    }

    expect(regionTotals).toEqual({ BAC: 15, TRUNG: 11, NAM: 8 });
    expect(getProvinceGazetteer("48")?.archipelagoNote).toContain("Hoàng Sa");
    expect(getProvinceGazetteer("56")?.archipelagoNote).toContain("Trường Sa");
  });

  it("computeTrailProgress xử lý chuẩn cả 5 cung đường đèn lồng (kể cả Hoàng Sa/Trường Sa), mở Chặng I và khóa tuần tự manh mối chặng sau", () => {
    const stories = makeRichCanonicalStories();
    const lockedTrails = buildLanternTrails(stories, new Set());
    const expectedIds = [
      "thang-long-ho-guom",
      "dau-xua-song-huong",
      "da-lat-man-suong",
      "sai-gon-dem-mua",
      "hai-trinh-bien-dao",
    ];
    expect(lockedTrails.map((t) => t.id)).toEqual(expectedIds);

    for (const trail of lockedTrails) {
      const progress = computeTrailProgress(trail);
      expect(progress.trailId).toBe(trail.id);
      expect(progress.completedCount).toBe(0);
      expect(progress.totalCount).toBe(trail.stops.length);
      expect(progress.isCompleted).toBe(false);
      expect(progress.stages).toHaveLength(trail.stops.length);

      // Chặng I luôn mở lối ngay cả khi chưa mở khóa truyện nào
      expect(progress.stages[0]?.cluePrompt).toContain("Điểm khởi hành");
      // Chặng II trở đi bị niêm phong manh mối khi chặng trước chưa mở
      for (let idx = 1; idx < progress.stages.length; idx += 1) {
        expect(progress.stages[idx]?.cluePrompt).toContain("Hoàn thành Chặng");
      }
    }

    // Kiểm tra Hải Trình Biển Đảo có Hoàng Sa (48) & Trường Sa (56) và mở tuần tự
    const maritimeLocked = lockedTrails.find((t) => t.id === "hai-trinh-bien-dao");
    expect(maritimeLocked).toBeDefined();
    if (!maritimeLocked) return;
    const maritimeCodes = new Set(maritimeLocked.stops.map((s) => s.story.province_code));
    expect(maritimeCodes.has("48")).toBe(true);
    expect(maritimeCodes.has("56")).toBe(true);

    const firstStopId = maritimeLocked.stops[0]?.story.id;
    expect(firstStopId).toBeDefined();
    if (!firstStopId) return;

    const step1Trails = buildLanternTrails(stories, new Set([firstStopId]));
    const maritimeStep1 = step1Trails.find((t) => t.id === "hai-trinh-bien-dao");
    expect(maritimeStep1).toBeDefined();
    if (!maritimeStep1) return;

    const step1Progress = computeTrailProgress(maritimeStep1);
    expect(step1Progress.completedCount).toBe(1);
    expect(step1Progress.isCompleted).toBe(false);
    expect(step1Progress.stages[0]?.cluePrompt).toContain("Đã khai ấn");
    expect(step1Progress.stages[1]?.cluePrompt).toContain("Manh mối Chặng II");
    if (step1Progress.stages.length >= 3) {
      expect(step1Progress.stages[2]?.cluePrompt).toContain("Hoàn thành Chặng II");
    }

    // Mở khóa toàn bộ điểm dừng -> hoàn thành cung đường
    const allMaritimeIds = new Set(maritimeLocked.stops.map((s) => s.story.id));
    const fullTrails = buildLanternTrails(stories, allMaritimeIds);
    const maritimeFull = fullTrails.find((t) => t.id === "hai-trinh-bien-dao");
    expect(maritimeFull).toBeDefined();
    if (!maritimeFull) return;
    const fullProgress = computeTrailProgress(maritimeFull);
    expect(fullProgress.isCompleted).toBe(true);
    expect(fullProgress.completedCount).toBe(fullProgress.totalCount);
  });

  it("ARTIFACT_CATALOG có đúng 12 hiện vật phi tiền tệ Phase 1A và computeArtifactUnlockStates tính mở khóa tất định", () => {
    expect(ARTIFACT_CATALOG).toHaveLength(12);
    const ids = new Set<ArtifactId>(ARTIFACT_CATALOG.map((a) => a.id));
    expect(ids.size).toBe(12);

    for (const item of ARTIFACT_CATALOG) {
      const blob = `${item.title} ${item.originRegion} ${item.unlockRuleLabel} ${item.loreSummary}`;
      expect(BANNED_PHASE_AND_GEO_REGEX.test(blob)).toBe(false);
      expect(blob).not.toMatch(
        /tiền\s*thật|nạp\s*tiền|thanh\s*toán|mua\s*gói|\bvnd\b|\busd\b|\bcoin\b|\bgem\b|rewarded_ad|quảng\s*cáo/iu,
      );
    }

    const stories = makeRichCanonicalStories();
    const emptyStates = computeArtifactUnlockStates({
      stories,
      unlockedStoryIds: new Set(),
      passportEntries: [],
      trails: buildLanternTrails(stories, new Set()),
      streakDays: 0,
    });
    expect(emptyStates).toHaveLength(12);
    expect(emptyStates.every((s) => !s.unlocked)).toBe(true);

    // Mở 1 truyện Hà Nội + 1 truyện Huế + chuỗi 3 đêm -> chỉ mở đúng các hiện vật tương ứng
    const partialUnlocked = new Set(["hn-1", "hue-1"]);
    const partialStates = computeArtifactUnlockStates({
      stories,
      unlockedStoryIds: partialUnlocked,
      passportEntries: [],
      trails: buildLanternTrails(stories, partialUnlocked),
      streakDays: 3,
    });
    const byId = new Map(partialStates.map((s) => [s.artifact.id, s]));
    expect(byId.get("khue-van-cac")?.unlocked).toBe(true);
    expect(byId.get("non-la-bai-tho")?.unlocked).toBe(true);
    expect(byId.get("den-long-hoi-an")?.unlocked).toBe(true);
    expect(byId.get("an-trien-hoang-thanh")?.unlocked).toBe(false);
    expect(byId.get("trong-dong-co")?.unlocked).toBe(false);

    // Lặp lại cùng đầu vào phải cho kết quả giống hệt (tất định)
    const repeatStates = computeArtifactUnlockStates({
      stories,
      unlockedStoryIds: partialUnlocked,
      passportEntries: [],
      trails: buildLanternTrails(stories, partialUnlocked),
      streakDays: 3,
    });
    expect(repeatStates).toEqual(partialStates);
  });

  it("buildJourneyNotebook tính đúng cấp bậc lữ khách, 4 dấu mộc vùng miền, nhật ký manh mối và postcardArchive", () => {
    const baseStories = makeRichCanonicalStories();
    const emptyTrails = buildLanternTrails(baseStories, new Set());
    const novice = buildJourneyNotebook({
      stories: baseStories,
      unlockedStoryIds: new Set(),
      passportEntries: [],
      trails: emptyTrails,
      streakDays: 0,
      postcards: [],
    });
    expect(novice.travelerRankTitle).toBe("Lữ Khách Khai Lối");
    expect(novice.regionalStamps).toHaveLength(4);
    expect(novice.regionalStamps.map((r) => r.region)).toEqual(["BAC", "TRUNG", "NAM", "BIEN_DAO"]);
    expect(novice.postcardArchive).toEqual([]);

    // Nâng lên Sứ Giả Ký Ức / Chưởng Ấn Dư Địa Chí với 15+ tỉnh hoặc 3+ cung đường
    const unlockedAll = new Set(baseStories.map((s) => s.id));
    const fullTrails = buildLanternTrails(baseStories, unlockedAll);
    const postcards: PostcardArchiveItem[] = [
      {
        id: "pc-accept-1",
        kind: "province",
        title: "Dư Địa Chí · Hoàng Sa",
        provinceCode: "48",
        provinceName: "Thành phố Đà Nẵng",
        quote: "Ngọn hải đăng giữ nhịp biển Đông.",
        createdAt: "2026-12-26T10:00:00.000Z",
      },
    ];
    const veteran = buildJourneyNotebook({
      stories: baseStories,
      unlockedStoryIds: unlockedAll,
      passportEntries: [
        { province_code: "01", stamped: true, count: 2 },
        { province_code: "48", stamped: true, count: 1 },
      ],
      trails: fullTrails,
      streakDays: 7,
      postcards,
    });
    expect(veteran.travelerRankTitle).toBe("Chưởng Ấn Dư Địa Chí");
    expect(veteran.completedTrailsCount).toBeGreaterThanOrEqual(3);
    expect(veteran.regionalStamps).toHaveLength(4);
    expect(veteran.regionalStamps.find((r) => r.region === "BIEN_DAO")?.stampedCount).toBe(2);
    expect(veteran.unlockedClueLog.length).toBeGreaterThan(0);
    expect(veteran.postcardArchive).toEqual(postcards);
  });

  it("buildReaderMarginalia tuyệt đối không làm lộ nội dung bị khóa và chỉ phụ thuộc metadata công khai + gazetteer", () => {
    const sentinelBody = "SENTINEL_SECRET_FULL_STORY_80_PERCENT_MUST_NEVER_LEAK";
    const sentinelHook = "SENTINEL_SECRET_HOOK_PREVIEW_NOT_FOR_MARGINALIA";
    const sentinelRawCoords = "SENTINEL_RAW_PRIVATE_COORDINATES_21_028512_105_854299";

    const lockedWithSecrets = {
      ...makeStory("secret-locked-01", "56", 12.2388, 109.1967, {
        title: "Ánh đèn đảo xa",
        place_label: "Quần đảo Trường Sa (Việt Nam)",
        ward_display_name: "Đặc khu Trường Sa",
        category: "LEGEND_MYSTERY",
        origin_declaration: "ORAL_FOLKLORE",
        viewer: { unlock_state: "LOCKED" },
      }),
      body: sentinelBody,
      body_content: sentinelBody,
      bodyContent: sentinelBody,
      content: sentinelBody,
      full_text: sentinelBody,
      hook_preview: sentinelHook,
      hook_preview_content: sentinelHook,
      preview_excerpt: sentinelHook,
      raw_coords: sentinelRawCoords,
    } as unknown as RetentionStoryInput;

    const trails = buildLanternTrails([lockedWithSecrets]);
    const notesA = buildReaderMarginalia({
      story: lockedWithSecrets,
      trails,
    });

    const cleanStory = makeStory("secret-locked-01", "56", 12.2388, 109.1967, {
      title: "Ánh đèn đảo xa",
      place_label: "Quần đảo Trường Sa (Việt Nam)",
      ward_display_name: "Đặc khu Trường Sa",
      category: "LEGEND_MYSTERY",
      origin_declaration: "ORAL_FOLKLORE",
      viewer: { unlock_state: "LOCKED" },
    });
    const notesB = buildReaderMarginalia({
      story: cleanStory,
      trails,
    });

    // Đầu ra giống hệt khi truyền các trường bí mật -> chứng minh không đọc các trường nhạy cảm
    expect(notesA).toEqual(notesB);
    const serialized = JSON.stringify(notesA);
    expect(serialized).not.toContain(sentinelBody);
    expect(serialized).not.toContain(sentinelHook);
    expect(serialized).not.toContain(sentinelRawCoords);
    expect(serialized).toContain("Trường Sa");
  });
});
