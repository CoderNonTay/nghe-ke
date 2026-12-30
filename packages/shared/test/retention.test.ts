import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  ARTIFACT_CATALOG,
  buildJourneyNotebook,
  buildLanternTrails,
  buildReaderMarginalia,
  computeArtifactUnlockStates,
  computeCompassBearingDeg,
  computeCanonicalPassportSummary,
  computeFogLightingState,
  computeTrailBounds,
  computeTrailProgress,
  DEFAULT_MAP_LAYER_VISIBILITY,
  type FeedStory,
  findNextStoryClues,
  formatCompassDirectionVi,
  formatDistanceVi,
  formatMapAwakeSubtitle,
  formatTrailStopRoman,
  getProvinceGazetteer,
  getProvinceSealMotifDescription,
  getProvinceSealMotifId,
  getProvinceSealMotifName,
  getRegionalSealEntry,
  getVietnamCanhInfo,
  type MapPin,
  ORACLE_SLIP_LABELS,
  type PassportProvince,
  type PostcardArchiveItem,
  PROVINCE_GAZETTEER_CATALOG,
  pickOracleCards,
  pickOracleStories,
  REGIONAL_SEAL_CATALOG,
  REGIONAL_SEAL_MOTIF_IDS,
  REGIONAL_SEAL_MOTIFS,
  type RetentionPassportEntry,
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
    title: overrides.title ?? `Câu chuyện ${id}`,
    category: overrides.category ?? "CULTURE_HISTORY",
    province_code: provinceCode,
    province_name: overrides.province_name,
    ward_display_name: overrides.ward_display_name ?? "Phường Trung Tâm",
    place_label: overrides.place_label ?? "Địa danh cổ",
    lat,
    lng,
    unlock_radius_m: overrides.unlock_radius_m ?? 300,
    trending_score: overrides.trending_score ?? 80,
    unlock_state: overrides.unlock_state,
    viewer: overrides.viewer,
    ...overrides,
  };
}

describe("@nghe-ke/shared — Retention Core (M2)", () => {
  it("kiểm tra tương thích kiểu cấu trúc cho FeedStory, MapPin và PassportProvince", () => {
    const sampleFeed: FeedStory = {
      id: "11111111-1111-4111-8111-111111111111",
      slug: "cau-chuyen-ho-guom",
      title: "Tiếng mõ cửa ô",
      category: "CULTURE_HISTORY",
      origin_declaration: "REAL_HISTORICAL",
      location_type: "PUBLIC_LANDMARK",
      lat: 21.0285,
      lng: 105.8542,
      unlock_radius_m: 100,
      province_code: "01",
      province_name: "Hà Nội",
      ward_display_name: "Phường Hoàn Kiếm",
      place_label: "Hồ Gươm",
      hook_preview_content: "Đêm sương xuống quanh mặt hồ...",
      word_count: 500,
      reading_time_sec: 150,
      cover_image_url: null,
      author: {
        id: "22222222-2222-4222-8222-222222222222",
        username: "lu_khach",
        display_name: "Lữ Khách",
        avatar_url: null,
        is_system_account: false,
        is_founding_creator: true,
        is_deleted: false,
      },
      reaction_count: 10,
      comment_count: 2,
      trending_score: 95,
      published_at: "2026-12-01T12:00:00.000Z",
      viewer: {
        unlock_state: "LOCKED",
        my_reaction: null,
        bookmarked: false,
        following_author: false,
      },
    };

    const samplePin: MapPin = {
      id: "11111111-1111-4111-8111-111111111112",
      slug: "pin-song-huong",
      title: "Đò đêm sông Hương",
      category: "LEGEND_MYSTERY",
      origin_declaration: "ORAL_FOLKLORE",
      location_type: "FUZZY_ZONE",
      lat: 16.4637,
      lng: 107.5909,
      unlock_radius_m: 300,
      place_label: "Cầu Trường Tiền",
      ward_display_name: "Phường Phú Hội",
      province_code: "46",
      unlock_state: "UNLOCKED",
    };

    const samplePassport: PassportProvince = {
      province_code: "01",
      name: "Hà Nội",
      stamped: true,
      count: 2,
      first_stamped_at: "2026-12-01T12:00:00.000Z",
    };

    const inputs: RetentionStoryInput[] = [sampleFeed, samplePin];
    const passportInputs: RetentionPassportEntry[] = [samplePassport];
    expect(inputs).toHaveLength(2);
    expect(passportInputs).toHaveLength(1);
  });

  describe("regional-seals: 34 tỉnh/thành & 8 họa tiết khắc gỗ", () => {
    it("bao phủ đủ 34 tỉnh/thành trong VIETNAM_PROVINCES và không chứa '63 tỉnh' hay 'quận/huyện'", () => {
      expect(REGIONAL_SEAL_MOTIF_IDS).toHaveLength(8);
      expect(Object.keys(REGIONAL_SEAL_MOTIFS)).toHaveLength(8);
      expect(REGIONAL_SEAL_CATALOG).toHaveLength(34);

      const expectedCodes = new Set(VIETNAM_PROVINCES.map((p) => p.code));
      const actualCodes = new Set(REGIONAL_SEAL_CATALOG.map((e) => e.code));
      expect(actualCodes).toEqual(expectedCodes);

      const forbiddenPattern = /63\s*tỉnh|quận|huyện/i;
      for (const entry of REGIONAL_SEAL_CATALOG) {
        expect(REGIONAL_SEAL_MOTIFS[entry.motif]).toBeDefined();
        expect(entry.name.trim().length).toBeGreaterThan(0);
        expect(entry.sealTitle.trim().length).toBeGreaterThan(0);
        expect(entry.loreSummary.trim().length).toBeGreaterThan(20);
        expect(forbiddenPattern.test(entry.sealTitle)).toBe(false);
        expect(forbiddenPattern.test(entry.loreSummary)).toBe(false);
        expect(getRegionalSealEntry(entry.code)).toEqual(entry);
        expect(getProvinceSealMotifId(entry.code)).toBe(entry.motif);
        expect(getProvinceSealMotifName(entry.code).length).toBeGreaterThan(0);
        expect(getProvinceSealMotifDescription(entry.code).length).toBeGreaterThan(0);
      }

      // Kiểm tra đặc khu Hoàng Sa (Đà Nẵng 48) và Trường Sa (Khánh Hòa 56) trong ghi chú văn hóa
      expect(getRegionalSealEntry("48")?.loreSummary).toContain("Hoàng Sa");
      expect(getRegionalSealEntry("56")?.loreSummary).toContain("Trường Sa");
    });
  });

  describe("lantern-trails: 5 cung đường đèn lồng (kể cả dữ liệu thưa & biển đảo)", () => {
    it("dựng đủ 5 cung đường khi dữ liệu đầy đủ, bao gồm Hoàng Sa & Trường Sa", () => {
      const richStories: RetentionStoryInput[] = [
        // Hà Nội (01)
        makeStory("hn-1", "01", 21.0285, 105.8542, { trending_score: 99 }),
        makeStory("hn-2", "01", 21.0315, 105.8525, { trending_score: 95 }),
        makeStory("hn-3", "01", 21.0365, 105.8529, { trending_score: 92 }),
        makeStory("hn-4", "01", 21.025, 105.857, { trending_score: 88 }),
        // Huế (46)
        makeStory("hue-1", "46", 16.4637, 107.5909, { trending_score: 96 }),
        makeStory("hue-2", "46", 16.469, 107.5892, { trending_score: 91 }),
        makeStory("hue-3", "46", 16.4535, 107.545, { trending_score: 87 }),
        // Đà Lạt / Lâm Đồng (68)
        makeStory("dl-1", "68", 11.9404, 108.4583, { trending_score: 94 }),
        makeStory("dl-2", "68", 11.9465, 108.442, { trending_score: 90 }),
        makeStory("dl-3", "68", 11.932, 108.436, { trending_score: 86 }),
        // Sài Gòn / TP.HCM (79)
        makeStory("sg-1", "79", 10.7769, 106.7009, { trending_score: 97 }),
        makeStory("sg-2", "79", 10.7681, 106.7038, { trending_score: 93 }),
        makeStory("sg-3", "79", 10.7798, 106.699, { trending_score: 89 }),
        // Hải trình biển đảo: Hoàng Sa (48), Trường Sa (56), Côn Đảo (79)
        makeStory("hs-1", "48", 16.5333, 111.6167, {
          title: "Nhật ký hải đăng Hoàng Sa",
          place_label: "Quần đảo Hoàng Sa (Việt Nam)",
          ward_display_name: "Đặc khu Hoàng Sa",
          trending_score: 100,
        }),
        makeStory("ts-1", "56", 9.65, 114.25, {
          title: "Cây phong ba đảo Sinh Tồn Trường Sa",
          place_label: "Quần đảo Trường Sa (Việt Nam)",
          ward_display_name: "Đặc khu Trường Sa",
          trending_score: 98,
        }),
        makeStory("cd-1", "79", 8.6833, 106.6, {
          title: "Đèn biển Côn Đảo đêm gió chướng",
          place_label: "Đặc khu Côn Đảo",
          ward_display_name: "Đặc khu Côn Đảo",
          trending_score: 90,
        }),
      ];

      const unlockedIds = new Set(["hn-1", "hs-1"]);
      const trails = buildLanternTrails(richStories, unlockedIds);

      expect(trails.map((t) => t.id)).toEqual([
        "thang-long-ho-guom",
        "dau-xua-song-huong",
        "da-lat-man-suong",
        "sai-gon-dem-mua",
        "hai-trinh-bien-dao",
      ]);

      for (const trail of trails) {
        expect(trail.stops.length).toBeGreaterThanOrEqual(3);
        expect(trail.stops.length).toBeLessThanOrEqual(5);
        expect(trail.totalDistanceKm).toBeGreaterThan(0);
        expect(computeTrailBounds(trail)).not.toBeNull();
      }

      const hanoiTrail = trails.find((t) => t.id === "thang-long-ho-guom");
      expect(hanoiTrail?.stops.some((s) => s.story.id === "hn-1" && s.unlocked)).toBe(true);

      const maritimeTrail = trails.find((t) => t.id === "hai-trinh-bien-dao");
      const maritimeIds = new Set(maritimeTrail?.stops.map((s) => s.story.id));
      expect(maritimeIds.has("hs-1")).toBe(true);
      expect(maritimeIds.has("ts-1")).toBe(true);
      expect(formatTrailStopRoman(1)).toBe("I");
      expect(formatTrailStopRoman(5)).toBe("V");
    });

    it("hoạt động an toàn trên dữ liệu sandbox/thưa (mỗi cung đường 1-2 truyện)", () => {
      const sparseStories: RetentionStoryInput[] = [
        makeStory("s-hn", "01", 21.03, 105.85),
        makeStory("s-hue", "46", 16.46, 107.59),
        makeStory("s-dl", "68", 11.94, 108.45),
        makeStory("s-sg", "79", 10.77, 106.7),
        makeStory("s-hs", "48", 16.5333, 111.6167, {
          place_label: "Quần đảo Hoàng Sa (Việt Nam)",
        }),
        makeStory("s-ts", "56", 9.65, 114.25, {
          place_label: "Quần đảo Trường Sa (Việt Nam)",
        }),
      ];

      const trails = buildLanternTrails(sparseStories);
      expect(trails).toHaveLength(5);
      for (const trail of trails) {
        expect(trail.stops.length).toBeGreaterThanOrEqual(1);
        expect(computeTrailBounds(trail)).not.toBeNull();
      }
      expect(buildLanternTrails([])).toEqual([]);
    });
  });

  describe("night-oracle: gieo 3 quẻ đêm tất định, đa tỉnh & không lộ toàn văn", () => {
    it("chọn 3 truyện từ 3 tỉnh khác nhau, ưu tiên truyện chưa đọc và tất định theo seed", () => {
      const stories: RetentionStoryInput[] = [
        makeStory("read-hn", "01", 21.03, 105.85, { viewer: { unlock_state: "UNLOCKED" } }),
        makeStory("unread-hn", "01", 21.04, 105.86, { viewer: { unlock_state: "LOCKED" } }),
        makeStory("unread-hue", "46", 16.46, 107.59, { viewer: { unlock_state: "LOCKED" } }),
        makeStory("unread-sg", "79", 10.77, 106.7, { viewer: { unlock_state: "LOCKED" } }),
        makeStory("unread-cm", "96", 9.18, 105.15, { viewer: { unlock_state: "LOCKED" } }),
      ];

      const pickA = pickOracleStories(stories, 42);
      const pickB = pickOracleStories(stories, 42);
      expect(pickA.map((s) => s.id)).toEqual(pickB.map((s) => s.id));
      expect(pickA).toHaveLength(3);
      expect(new Set(pickA.map((s) => s.province_code)).size).toBe(3);
      expect(pickA.some((s) => s.id === "read-hn")).toBe(false);

      // Truyền unlockedIds bên ngoài để đánh dấu các truyện đã mở
      const unlockedIds = new Set(["unread-hn", "unread-hue", "unread-sg"]);
      const pickPreferUnread = pickOracleStories(stories, 7, undefined, unlockedIds);
      expect(pickPreferUnread.some((s) => s.id === "unread-cm")).toBe(true);

      // Tôn trọng excludeIds khi còn phương án thay thế
      const excluded = new Set(pickA.map((s) => s.id));
      const reshuffled = pickOracleStories(stories, 43, excluded);
      expect(reshuffled.some((s) => !excluded.has(s.id))).toBe(true);

      // Nhãn Quẻ I, II, III khớp chuẩn
      const cards = pickOracleCards(stories, 42);
      expect(cards.map((c) => c.slipLabel)).toEqual([...ORACLE_SLIP_LABELS]);
    });

    it("loại bỏ hoàn toàn trường toàn văn/tọa độ gốc nếu vô tình có trên đối tượng đầu vào", () => {
      const dirtyStory = {
        ...makeStory("dirty-1", "01", 21.03, 105.85),
        body: "TOÀN VĂN BÍ MẬT KHÔNG ĐƯỢC LỘ",
        bodyContent: "BÍ MẬT",
        raw_submitted_geog: "POINT(105.85 21.03)",
      } as unknown as RetentionStoryInput;

      const picked = pickOracleStories([dirtyStory], 1);
      expect(picked).toHaveLength(1);
      const first = picked[0] as unknown as Record<string, unknown>;
      expect("body" in first).toBe(false);
      expect("bodyContent" in first).toBe(false);
      expect("raw_submitted_geog" in first).toBe(false);
    });
  });

  describe("fog-and-clues: sương mù 34 tỉnh, manh mối la bàn & 10 canh giờ", () => {
    it("tách biệt tỉnh thực địa (passport) và tỉnh mở từ xa (unlockedStoryIds), không lưu lịch sử GPS", () => {
      const stories: RetentionStoryInput[] = [
        makeStory("s1", "01", 21.03, 105.85, { unlock_radius_m: 100 }),
        makeStory("s2", "46", 16.46, 107.59, { unlock_radius_m: 300 }),
        makeStory("s3", "79", 10.77, 106.7, { unlock_radius_m: 250 }),
      ];

      // Khách vãng lai (chưa đăng nhập) -> 0 tỉnh sáng đèn, 0 vệt sáng
      const guestFog = computeFogLightingState(stories, new Set(), []);
      expect(guestFog.totalProvinces).toBe(34);
      expect(guestFog.illuminatedCount).toBe(0);
      expect(guestFog.unlockedPools).toHaveLength(0);

      // Mở thực địa Hà Nội (01) + mở từ xa Huế (46); TP.HCM (79) vẫn trong sương mù
      const passport: RetentionPassportEntry[] = [
        { province_code: "01", stamped: true, count: 1 },
        { province_code: "46", stamped: false, count: 0 },
      ];
      const fog = computeFogLightingState(stories, new Set(["s1", "s2"]), passport);

      expect(fog.totalProvinces).toBe(34);
      expect(fog.fieldStampedProvinces).toEqual(["01"]);
      expect(fog.remoteIlluminatedProvinces).toEqual(["46"]);
      expect(fog.illuminatedProvinces).toEqual(["01", "46"]);
      expect(fog.illuminatedCount).toBe(2);
      expect(fog.unlockedPools).toHaveLength(2);
      expect(fog.unlockedPools.map((p) => p.storyId)).toEqual(["s1", "s2"]);
    });

    it("tính đúng hướng la bàn 8 phương, khoảng cách, ưu tiên chặng kế tiếp & tỉnh chưa sáng đèn", () => {
      const anchor = makeStory("stop-1", "01", 21.0, 105.8);
      const nextStop = makeStory("stop-2", "01", 21.01, 105.81, {
        viewer: { unlock_state: "LOCKED" },
      }); // Đông Bắc, ~1.5 km
      const closerSameProvince = makeStory("near-hn", "01", 21.002, 105.8, {
        viewer: { unlock_state: "LOCKED" },
      }); // Bắc, ~220 m
      const unilluminatedNeighbor = makeStory("bn-1", "24", 21.0, 105.85, {
        viewer: { unlock_state: "LOCKED" },
      }); // Đông, ~5.2 km, Bắc Ninh chưa sáng đèn

      const trail = {
        id: "thang-long-ho-guom",
        title: "Đêm Thăng Long Quanh Hồ Gươm",
        subtitle: "Demo",
        provinceCode: "01",
        provinceName: "TP. Hà Nội",
        totalDistanceKm: 1.5,
        stops: [
          { story: anchor, order: 1, unlocked: true },
          { story: nextStop, order: 2, unlocked: false },
        ],
      };

      const clues = findNextStoryClues(
        anchor,
        [closerSameProvince, unilluminatedNeighbor, nextStop],
        trail,
        3,
        ["01"],
      );

      expect(clues).toHaveLength(3);
      // Chặng kế tiếp trên cung đường được ưu tiên lên đầu
      expect(clues[0]?.story.id).toBe("stop-2");
      expect(clues[0]?.isNextTrailStop).toBe(true);
      expect(clues[0]?.compassDirectionVi).toBe("Đông Bắc");
      expect(clues[0]?.isUnilluminatedProvince).toBe(false);

      // Các truyện còn lại xếp theo khoảng cách tăng dần
      expect(clues[1]?.story.id).toBe("near-hn");
      expect(clues[1]?.compassDirectionVi).toBe("Bắc");
      expect(clues[1]?.distanceMeters).toBeGreaterThan(150);
      expect(clues[1]?.distanceMeters).toBeLessThan(300);

      expect(clues[2]?.story.id).toBe("bn-1");
      expect(clues[2]?.compassDirectionVi).toBe("Đông");
      expect(clues[2]?.isUnilluminatedProvince).toBe(true);

      // Kiểm tra 8 hướng la bàn chuẩn
      expect(formatCompassDirectionVi(computeCompassBearingDeg(21, 105, 22, 105))).toBe("Bắc");
      expect(formatCompassDirectionVi(computeCompassBearingDeg(21, 105, 21, 106))).toBe("Đông");
      expect(formatCompassDirectionVi(computeCompassBearingDeg(21, 105, 20, 105))).toBe("Nam");
      expect(formatCompassDirectionVi(computeCompassBearingDeg(21, 105, 21, 104))).toBe("Tây");
      expect(formatCompassDirectionVi(225)).toBe("Tây Nam");
      expect(formatCompassDirectionVi(315)).toBe("Tây Bắc");
      expect(formatDistanceVi(320)).toBe("320 m");
      expect(formatDistanceVi(1450)).toBe("1,5 km");
    });

    it("tính đúng đủ 10 canh giờ truyền thống Việt Nam theo UTC+7", () => {
      const vnHoursAndExpected: ReadonlyArray<readonly [number, string, boolean]> = [
        [19, "Canh Một", true],
        [21, "Canh Hai", true],
        [23, "Canh Ba", true],
        [0, "Canh Ba", true],
        [1, "Canh Tư", true],
        [3, "Canh Năm", true],
        [5, "Rạng Đông", false],
        [8, "Sớm Mai", false],
        [12, "Chính Ngọ", false],
        [15, "Xế Chiều", false],
        [18, "Hoàng Hôn", false],
      ];

      for (const [vnHour, expectedLabel, expectedNight] of vnHoursAndExpected) {
        const utcHour = (vnHour - 7 + 24) % 24;
        const sample = new Date(Date.UTC(2026, 11, 26, utcHour, 30, 0));
        const info = getVietnamCanhInfo(sample);
        expect(info.canhLabel).toBe(expectedLabel);
        expect(info.isNightHour).toBe(expectedNight);
      }

      const nightSample = new Date(Date.UTC(2026, 11, 26, 14, 0, 0)); // 21:00 UTC+7
      const daySample = new Date(Date.UTC(2026, 11, 26, 3, 0, 0)); // 10:00 UTC+7
      expect(formatMapAwakeSubtitle(5, nightSample)).toBe("5 câu chuyện đang thức quanh bạn");
      expect(formatMapAwakeSubtitle(5, daySample)).toBe("5 câu chuyện đang chờ quanh bạn");
    });
  });

  describe("gazetteer: hồ sơ dư địa chí đủ 34 tỉnh/thành & chủ quyền biển đảo", () => {
    it("bao phủ đủ 34 tỉnh/thành (15 Bắc · 11 Trung · 8 Nam), đầy đủ địa danh & không chứa từ cấm", () => {
      expect(PROVINCE_GAZETTEER_CATALOG).toHaveLength(34);
      const expectedCodes = new Set(VIETNAM_PROVINCES.map((p) => p.code));
      const actualCodes = new Set(PROVINCE_GAZETTEER_CATALOG.map((g) => g.code));
      expect(actualCodes).toEqual(expectedCodes);

      const regionCounts = { BAC: 0, TRUNG: 0, NAM: 0 };
      const forbiddenPattern =
        /(?:^|[^\p{L}])(?:quận|huyện)(?=[^\p{L}]|$)|63\s*tỉnh|xu\s*vàng|\bvip\b|ngọc\s*kể|quảng\s*cáo|rewarded_ad/iu;

      for (const entry of PROVINCE_GAZETTEER_CATALOG) {
        regionCounts[entry.region] += 1;
        expect(getProvinceGazetteer(entry.code)).toEqual(entry);
        expect(entry.terrainClimate.length).toBeGreaterThan(25);
        expect(entry.culturalHeritage.length).toBeGreaterThan(25);
        expect(entry.folkloreNotes.length).toBeGreaterThan(25);
        expect(entry.craftAndDialect.length).toBeGreaterThan(25);
        expect(entry.landmarks.length).toBeGreaterThanOrEqual(3);

        const joined = [
          entry.name,
          entry.mergedFrom ?? "",
          entry.terrainClimate,
          entry.culturalHeritage,
          entry.folkloreNotes,
          entry.craftAndDialect,
          entry.archipelagoNote ?? "",
          ...entry.landmarks.map((l) => `${l.name} ${l.summary}`),
        ].join(" ");
        expect(forbiddenPattern.test(joined)).toBe(false);

        for (const landmark of entry.landmarks) {
          expect(Number.isFinite(landmark.lat)).toBe(true);
          expect(Number.isFinite(landmark.lng)).toBe(true);
          expect(landmark.summary.length).toBeGreaterThan(10);
        }
      }

      expect(regionCounts).toEqual({ BAC: 15, TRUNG: 11, NAM: 8 });
      expect(getProvinceGazetteer("99")).toBeUndefined();
      expect(getProvinceGazetteer("48")?.archipelagoNote).toContain(
        "Quần đảo Hoàng Sa (Việt Nam)",
      );
      expect(getProvinceGazetteer("56")?.archipelagoNote).toContain(
        "Quần đảo Trường Sa (Việt Nam)",
      );
    });
  });

  describe("lantern-trails progress: tiến trình đa chặng, manh mối tuần tự & ấn hoàn thành", () => {
    it("hé lộ manh mối tuần tự theo từng chặng và hoàn thành cung đường khi mở đủ tất cả chặng", () => {
      const stories: RetentionStoryInput[] = [
        makeStory("t1", "01", 21.0285, 105.8542, {
          title: "Cổng Tháp Bút",
          place_label: "Đền Ngọc Sơn",
          ward_display_name: "Phường Hoàn Kiếm",
          trending_score: 99,
        }),
        makeStory("t2", "01", 21.0315, 105.8525, {
          title: "Tiếng mõ cửa ô",
          place_label: "Ô Quan Chưởng",
          ward_display_name: "Phường Hàng Buồm",
          trending_score: 95,
        }),
        makeStory("t3", "01", 21.0365, 105.8529, {
          title: "Gác chuông phố cổ",
          place_label: "Hàng Ngang",
          ward_display_name: "Phường Hàng Đào",
          trending_score: 90,
        }),
      ];

      const trailsPartial = buildLanternTrails(stories, new Set(["t1"]));
      const hanoiPartial = trailsPartial.find((t) => t.id === "thang-long-ho-guom");
      expect(hanoiPartial).toBeDefined();
      if (!hanoiPartial) return;

      const progressPartial = computeTrailProgress(hanoiPartial);
      expect(progressPartial.completedCount).toBe(1);
      expect(progressPartial.totalCount).toBe(3);
      expect(progressPartial.isCompleted).toBe(false);
      expect(progressPartial.completionSealTitle).toBe("Ấn Đèn Thăng Long");
      expect(progressPartial.rewardArtifactId).toBe("khue-van-cac");
      expect(progressPartial.stages).toHaveLength(3);
      // Chặng 1 đã mở, Chặng 2 hé lộ manh mối nhờ Chặng 1 đã mở, Chặng 3 vẫn niêm phong
      expect(progressPartial.stages[0]?.cluePrompt).toContain("Đã khai ấn");
      expect(progressPartial.stages[1]?.cluePrompt).toContain("Manh mối Chặng II");
      expect(progressPartial.stages[2]?.cluePrompt).toContain("Hoàn thành Chặng II");
      expect(progressPartial.stages[1]?.directionalHint).toContain("Từ Chặng I đi hướng");

      const trailsFull = buildLanternTrails(stories, new Set(["t1", "t2", "t3"]));
      const hanoiFull = trailsFull.find((t) => t.id === "thang-long-ho-guom");
      expect(hanoiFull).toBeDefined();
      if (!hanoiFull) return;
      const progressFull = computeTrailProgress(hanoiFull);
      expect(progressFull.completedCount).toBe(3);
      expect(progressFull.isCompleted).toBe(true);
    });
  });

  describe("artifacts: tủ 12 hiện vật 3D văn hóa phi tiền tệ Phase 1A", () => {
    it("khai báo đủ 12 hiện vật 3D và tính đúng điều kiện mở khóa phi tiền tệ", () => {
      expect(ARTIFACT_CATALOG).toHaveLength(12);
      const uniqueIds = new Set(ARTIFACT_CATALOG.map((a) => a.id));
      expect(uniqueIds.size).toBe(12);

      const forbiddenPattern =
        /(?:^|[^\p{L}])(?:quận|huyện)(?=[^\p{L}]|$)|63\s*tỉnh|xu\s*vàng|\bvip\b|ngọc\s*kể|quảng\s*cáo|rewarded_ad/iu;
      for (const item of ARTIFACT_CATALOG) {
        expect(item.meshKind).toBe(item.id);
        expect(item.arScaleDefault).toBeGreaterThan(0);
        expect(forbiddenPattern.test(`${item.title} ${item.unlockRuleLabel} ${item.loreSummary}`)).toBe(false);
      }

      const stories: RetentionStoryInput[] = [
        makeStory("a-hn", "01", 21.0285, 105.8542),
        makeStory("a-hue", "46", 16.4637, 107.5909),
        makeStory("a-dl", "68", 11.9404, 108.4583),
        makeStory("a-sg", "79", 10.7769, 106.7009),
        makeStory("a-ct", "92", 10.0452, 105.7469),
        makeStory("a-cm", "96", 9.1768, 105.1524),
        makeStory("a-lc", "15", 22.4856, 103.9707),
        makeStory("a-hs", "48", 16.5333, 111.6167, {
          place_label: "Quần đảo Hoàng Sa (Việt Nam)",
        }),
        makeStory("a-ts", "56", 9.65, 114.25, {
          place_label: "Quần đảo Trường Sa (Việt Nam)",
        }),
        makeStory("a-cb", "04", 22.6657, 106.2579),
      ];

      const unlockedIds = new Set(stories.map((s) => s.id));
      const trails = buildLanternTrails(stories, unlockedIds);
      const states = computeArtifactUnlockStates({
        stories,
        unlockedStoryIds: unlockedIds,
        passportEntries: [{ province_code: "01", stamped: true, count: 1 }],
        trails,
        streakDays: 3,
      });

      expect(states).toHaveLength(12);
      // Cả 12 hiện vật đều mở khóa với tập 10 truyện đa vùng + 1 thực địa + 3 ngày + hải trình hoàn thành
      for (const state of states) {
        expect(state.unlocked, `${state.artifact.id} phải mở khóa`).toBe(true);
        expect(state.progressCurrent).toBe(state.progressTarget);
      }

      // Khi chưa mở truyện nào và chuỗi = 0 -> 0 hiện vật mở khóa
      const emptyStates = computeArtifactUnlockStates({
        stories,
        unlockedStoryIds: new Set(),
        passportEntries: [],
        trails: buildLanternTrails(stories, new Set()),
        streakDays: 0,
      });
      expect(emptyStates.every((s) => !s.unlocked)).toBe(true);
    });
  });

  describe("journey-notebook & reader-layers: sổ tay hành trình + lề sách không lộ toàn văn", () => {
    it("tổng hợp chính xác danh hiệu, dấu mộc 4 vùng, nhật ký manh mối và postcardArchive", () => {
      const stories: RetentionStoryInput[] = [
        makeStory("n-1", "01", 21.0285, 105.8542, { place_label: "Hồ Gươm" }),
        makeStory("n-2", "01", 21.0365, 105.8529, { place_label: "Ô Quan Chưởng" }),
        makeStory("n-3", "48", 16.5333, 111.6167, {
          place_label: "Quần đảo Hoàng Sa (Việt Nam)",
        }),
      ];
      const unlockedIds = new Set(["n-1", "n-3"]);
      const trails = buildLanternTrails(stories, unlockedIds);
      const postcards: PostcardArchiveItem[] = [
        {
          id: "pc-1",
          kind: "story",
          title: "Đêm Thăng Long",
          provinceCode: "01",
          provinceName: "Hà Nội",
          quote: "Mặt hồ giữ lại nhịp chuông cổ.",
          createdAt: "2026-12-26T14:00:00.000Z",
        },
      ];

      const notebook = buildJourneyNotebook({
        stories,
        unlockedStoryIds: unlockedIds,
        passportEntries: [{ province_code: "01", stamped: true, count: 1 }],
        trails,
        streakDays: 4,
        postcards,
      });

      expect(notebook.travelerRankTitle).toBe("Sứ Giả Ký Ức");
      expect(notebook.illuminatedProvincesCount).toBe(2);
      expect(notebook.fieldStampedProvincesCount).toBe(1);
      expect(notebook.unlockedStoriesCount).toBe(2);
      expect(notebook.streakDays).toBe(4);
      expect(notebook.milestones.length).toBeGreaterThanOrEqual(4);
      expect(notebook.regionalStamps).toHaveLength(4);
      expect(notebook.regionalStamps.find((r) => r.region === "BIEN_DAO")?.stampedCount).toBe(1);
      expect(notebook.unlockedClueLog.length).toBeGreaterThanOrEqual(2);
      expect(notebook.postcardArchive).toEqual(postcards);
      expect(DEFAULT_MAP_LAYER_VISIBILITY).toEqual({
        terrain3d: true,
        fogOfWar: true,
        lanternTrails: true,
        landmarks3d: true,
        sovereigntyLabels: true,
      });
    });

    it("buildReaderMarginalia chỉ dùng metadata công khai và KHÔNG bao giờ làm lộ toàn văn khi LOCKED", () => {
      const secretBody = "DOAN_TOAN_VAN_BI_MAT_80_PHAN_TRAM_TUYET_DOI_KHONG_DUOC_LO";
      const secretHook = "DOAN_MO_DAU_KHONG_NEN_DOC_TU_MARGINALIA";
      const dirtyLockedStory = {
        ...makeStory("locked-48", "48", 16.0544, 108.2022, {
          title: "Ký ức cửa biển Đà Nẵng",
          place_label: "Bán đảo Sơn Trà",
          ward_display_name: "Phường Thọ Quang",
          category: "CULTURE_HISTORY",
          origin_declaration: "REAL_HISTORICAL",
          viewer: { unlock_state: "LOCKED" },
        }),
        body: secretBody,
        body_content: secretBody,
        bodyContent: secretBody,
        hook_preview: secretHook,
        hook_preview_content: secretHook,
        preview_excerpt: secretHook,
      } as unknown as RetentionStoryInput;

      const trails = buildLanternTrails([dirtyLockedStory]);
      const notes = buildReaderMarginalia({
        story: dirtyLockedStory,
        trails,
      });

      expect(notes.length).toBeGreaterThanOrEqual(3);
      expect(notes.some((n) => n.kind === "heritage")).toBe(true);
      expect(notes.some((n) => n.kind === "dialect")).toBe(true);
      expect(notes.some((n) => n.kind === "geography")).toBe(true);
      expect(notes.some((n) => n.kind === "trail")).toBe(true);

      const serialized = notes.map((n) => `${n.title} ${n.body}`).join(" ");
      expect(serialized).not.toContain(secretBody);
      expect(serialized).not.toContain(secretHook);
      expect(serialized).toContain("Quần đảo Hoàng Sa (Việt Nam)");
    });
  });

  it("computeCanonicalPassportSummary hợp nhất field + remote + extraUnlockedProvinceCodes (đồng bộ 100% Túi Ký Ức vs Hồ Sơ)", () => {
    const stories = [makeStory("s1", "01", 21.03, 105.85), makeStory("s2", "46", 16.46, 107.59)];
    const summary = computeCanonicalPassportSummary({
      stories,
      unlockedStoryIds: new Set(["s1", "s2"]),
      passportEntries: [{ province_code: "01", stamped: true, count: 1 }],
      extraUnlockedProvinceCodes: ["79", "48", "01", "99"],
    });
    expect(summary.totalProvinces).toBe(34);
    expect(summary.fieldStampedCount).toBe(1);
    expect(summary.fieldStampedProvinces).toEqual(["01"]);
    expect(summary.remoteUnlockedCount).toBe(3); // 46, 48, 79 (01 đã thực địa, 99 không hợp lệ)
    expect(summary.illuminatedCount).toBe(4);
    expect(summary.illuminatedProvinces).toEqual(["01", "46", "48", "79"]);
  });

  describe("static checks: retention modules sạch bảng cấm, Phase 1B, địa danh cũ & dữ liệu DEM", () => {
    it("không chứa từ cấm hay màu #22C55E/#166534 trong packages/shared/src/retention", () => {
      const testDir = fileURLToPath(new URL(".", import.meta.url));
      const retentionDir = join(testDir, "../src/retention");
      const files = readdirSync(retentionDir).filter((f) => f.endsWith(".ts"));
      expect(files.length).toBeGreaterThanOrEqual(8);

      const bannedPattern =
        /(?:^|[^\p{L}])(?:quận|huyện)(?=[^\p{L}]|$)|63\s*tỉnh|xu\s*vàng|\bvip\b|ngọc\s*kể|quảng\s*cáo|rewarded_ad|#22c55e|#166534/iu;
      for (const file of files) {
        const content = readFileSync(join(retentionDir, file), "utf8");
        expect(bannedPattern.test(content), `${file} chứa chuỗi cấm`).toBe(false);
      }

      const mobileDemPath = join(
        testDir,
        "../../../apps/mobile/src/features/map/cartography/vietnam-dem-grid.json",
      );
      const webDemPath = join(testDir, "../../../apps/web/public/maps/vietnam-dem-grid.json");
      expect(existsSync(mobileDemPath)).toBe(true);
      expect(existsSync(webDemPath)).toBe(true);
      const dem = JSON.parse(readFileSync(mobileDemPath, "utf8")) as {
        cols: number;
        rows: number;
        elevations: number[];
        maxElevationM: number;
        minElevationM: number;
      };
      expect(dem.cols).toBe(80);
      expect(dem.rows).toBe(108);
      expect(dem.elevations).toHaveLength(8640);
      expect(dem.maxElevationM).toBe(3143);
      expect(dem.minElevationM).toBeLessThan(0);
    });
  });
});
