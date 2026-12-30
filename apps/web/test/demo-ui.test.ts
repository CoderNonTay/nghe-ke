import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import {
  BUSINESS_RULES,
  checkTier1HardRules,
  countWords,
  SOVEREIGNTY_LABELS,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { GET as getDemoAudio } from "../src/app/api/demo-audio/[id]/route";
import { POST as postDemoStoryAssist } from "../src/app/api/demo-story-assist/route";
import DemoPage from "../src/app/demo/page";
import LandingPage from "../src/app/page";
import { CreateStoryModal } from "../src/components/demo/CreateStoryModal";
import {
  clearCachedDemoSession,
  DEMO_SESSION_STORAGE_KEY,
  getOrCreateDemoSession,
} from "../src/components/demo/demo-api";
import {
  DEMO_AUDIO_ALLOWLIST,
  DEMO_V6_STORY_VOICE_ALLOWLIST,
  DEMO_VOICE_CAST_ALLOWLIST,
  DEMO_WSP_AB_ALLOWLIST,
  DEMO_WSP_CAST_ALLOWLIST,
  DEMO_WSP_HORROR_ALLOWLIST,
} from "../src/components/demo/demo-audio-allowlist";
import {
  buildFuzzyCircleGeoJson,
  buildSovereigntyGeoJson,
  DEMO_HOTSPOTS,
  DEMO_SAMPLE_STORY_DRAFT,
  matchRadioEpisodeForStory,
  RADIO_MA_EPISODES,
  resolveStoryAudioForStory,
  resolveStoryVoiceUrl,
  STORY_NARRATOR_VOICES,
  VOICE_CAST_SAMPLES,
  WSP_AB_COMPARISONS,
  WSP_HORROR_EPISODES,
  WSP_REGIONAL_CAST_SAMPLES,
} from "../src/components/demo/demo-data";
import {
  RadioMiniDock,
  RadioPlaylistPanel,
  StoryRadioPlayerCard,
} from "../src/components/demo/RadioAudioPlayer";
import { StoryBrowseModal } from "../src/components/demo/StoryBrowseModal";
import {
  buildSelfHostedVietnamStyle,
  LOCAL_GEOGRAPHY_GEOJSON_URL,
  LOCAL_MAPLIBRE_CSS_URL,
  LOCAL_MAPLIBRE_JS_URL,
  LOCAL_NEIGHBORS_GEOJSON_URL,
  LOCAL_PROVINCES_GEOJSON_URL,
  LOCAL_RELIEF_DAY_URL,
  LOCAL_RELIEF_NIGHT_URL,
} from "../src/components/demo/VietnamMapCanvas";
import { WalletPassportModal } from "../src/components/demo/WalletPassportModal";

const ORIGINAL_ENV = { ...process.env };
const FORBIDDEN_PHASE1A_PATTERNS = [/Xu Vàng/i, /Ngọc Kể/i, /63 tỉnh/i, /quận\/huyện/i, /\bVIP\b/];
const FORBIDDEN_DEV_JARGON_PATTERNS = [/reviewer@ngheke\.vn/i, /FUZZY_ZONE/, /HTTP 403/];
const FORBIDDEN_EXTERNAL_MAP_PATTERNS = [
  /cartocdn/i,
  /unpkg\.com/i,
  /protomaps/i,
  /openstreetmap\.org/i,
  /mapbox\.com/i,
];

function expectPhase1ACompliant(text: string) {
  for (const pattern of FORBIDDEN_PHASE1A_PATTERNS) {
    expect(text).not.toMatch(pattern);
  }
}

afterEach(() => {
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

describe("@nghe-ke/web — Redesigned Consumer Demo (/demo & Self-Hosted Vector Map)", () => {
  it("GET /api/demo-audio/[id] hỗ trợ allowlist 01..08 + 6 giọng kể (cast-*), chặn traversal (400), hỗ trợ Range 206 và tắt ở production (404)", async () => {
    const maliciousIds = [
      "../secret",
      "..\\..\\Windows\\win.ini",
      "01.m4a",
      "00",
      "09",
      "1",
      "01/../02",
      "%2e%2e",
      "01\x00.m4a",
      "cast-unknown",
      "cast-thien-minh/../01",
    ];
    for (const badId of maliciousIds) {
      const res = await getDemoAudio(
        new Request(`http://localhost:3000/api/demo-audio/${encodeURIComponent(badId)}`),
        { params: Promise.resolve({ id: badId }) },
      );
      expect(res.status).toBe(400);
    }

    const tempDir = await mkdtemp(join(tmpdir(), "ngheke-demo-audio-"));
    try {
      const sampleBytes = new Uint8Array([
        0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20,
      ]);
      await writeFile(join(tempDir, DEMO_AUDIO_ALLOWLIST["02"]), sampleBytes);
      await writeFile(join(tempDir, DEMO_VOICE_CAST_ALLOWLIST["cast-thien-minh"]), sampleBytes);
      process.env.DEMO_AUDIO_DIR = tempDir;

      // Tập 02 -> 200 OK
      const okRes = await getDemoAudio(new Request("http://localhost:3000/api/demo-audio/02"), {
        params: Promise.resolve({ id: "02" }),
      });
      expect(okRes.status).toBe(200);
      expect(okRes.headers.get("content-type")).toBe("audio/mp4");
      expect(okRes.headers.get("accept-ranges")).toBe("bytes");
      expect(new Uint8Array(await okRes.arrayBuffer())).toEqual(sampleBytes);

      // Giọng kể Thiện Minh -> 200 OK
      const castRes = await getDemoAudio(
        new Request("http://localhost:3000/api/demo-audio/cast-thien-minh"),
        { params: Promise.resolve({ id: "cast-thien-minh" }) },
      );
      expect(castRes.status).toBe(200);
      expect(castRes.headers.get("content-type")).toBe("audio/mp4");
      expect(new Uint8Array(await castRes.arrayBuffer())).toEqual(sampleBytes);

      // Range 206 seeking
      const rangeRes = await getDemoAudio(
        new Request("http://localhost:3000/api/demo-audio/02", {
          headers: { Range: "bytes=0-3" },
        }),
        { params: Promise.resolve({ id: "02" }) },
      );
      expect(rangeRes.status).toBe(206);
      expect(rangeRes.headers.get("content-range")).toBe(`bytes 0-3/${sampleBytes.byteLength}`);
      expect(new Uint8Array(await rangeRes.arrayBuffer())).toEqual(sampleBytes.subarray(0, 4));

      // Tập 03 chưa có trên đĩa -> 404 sạch
      const missingRes = await getDemoAudio(
        new Request("http://localhost:3000/api/demo-audio/03"),
        { params: Promise.resolve({ id: "03" }) },
      );
      expect(missingRes.status).toBe(404);

      // Ở production mà không bật ENABLE_DEMO_AUDIO=true -> luôn trả 404
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ENABLE_DEMO_AUDIO;
      const prodBlocked = await getDemoAudio(
        new Request("http://localhost:3000/api/demo-audio/cast-thien-minh"),
        { params: Promise.resolve({ id: "cast-thien-minh" }) },
      );
      expect(prodBlocked.status).toBe(404);
    } finally {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("bản đồ vector nội bộ 100% không gọi API/CDN bản đồ bên ngoài (0 cartocdn / unpkg.com / external glyphs)", async () => {
    expect(LOCAL_MAPLIBRE_CSS_URL).toBe("/vendor/maplibre/maplibre-gl.css");
    expect(LOCAL_MAPLIBRE_JS_URL).toBe("/vendor/maplibre/maplibre-gl.js");
    expect(LOCAL_PROVINCES_GEOJSON_URL).toBe("/maps/vietnam-34.geojson");
    expect(LOCAL_GEOGRAPHY_GEOJSON_URL).toBe("/maps/vietnam-geography.geojson");
    expect(LOCAL_NEIGHBORS_GEOJSON_URL).toBe("/maps/vietnam-neighbors.geojson");
    expect(LOCAL_RELIEF_NIGHT_URL).toBe("/maps/vietnam-relief-night.webp");
    expect(LOCAL_RELIEF_DAY_URL).toBe("/maps/vietnam-relief-day.webp");

    for (const theme of ["night", "day"] as const) {
      const style = buildSelfHostedVietnamStyle(theme);
      expect(style.version).toBe(8);
      expect("glyphs" in style).toBe(false);
      expect(style.sources["vietnam-relief"].url).toBe(
        theme === "night" ? "/maps/vietnam-relief-night.webp" : "/maps/vietnam-relief-day.webp",
      );
      expect(style.sources["vietnam-neighbors"].data).toBe("/maps/vietnam-neighbors.geojson");
      expect(style.sources["vietnam-provinces"].data).toBe("/maps/vietnam-34.geojson");
      expect(style.sources["vietnam-geo"].data).toBe("/maps/vietnam-geography.geojson");
      // Đảm bảo không bao giờ đặt thuộc tính layout (line-cap / line-join) nhầm vào paint gây lỗi MapLibre
      for (const layer of style.layers) {
        if ("paint" in layer && layer.paint) {
          expect("line-cap" in layer.paint, `Layer ${layer.id} sai line-cap trong paint`).toBe(false);
          expect("line-join" in layer.paint, `Layer ${layer.id} sai line-join trong paint`).toBe(false);
        }
      }
    }

    // Quét toàn bộ mã nguồn trong apps/web/src/components/demo/** đảm bảo 0 URL map API ngoài
    const demoDir = resolve(process.cwd(), "src/components/demo");
    const entries = await readdir(demoDir);
    for (const entry of entries) {
      if (!entry.endsWith(".ts") && !entry.endsWith(".tsx")) continue;
      const content = await readFile(join(demoDir, entry), "utf8");
      for (const forbidden of FORBIDDEN_EXTERNAL_MAP_PATTERNS) {
        expect(content, `Phát hiện URL bản đồ bên ngoài trong ${entry}`).not.toMatch(forbidden);
      }
    }
  });

  it("luôn hiển thị nhãn chủ quyền Quần đảo Hoàng Sa & Quần đảo Trường Sa (Việt Nam), đủ 34 tỉnh/thành và sạch thuật ngữ kỹ thuật", () => {
    const sovGeo = buildSovereigntyGeoJson();
    expect(sovGeo.features).toHaveLength(2);
    const names = sovGeo.features.map((f) => f.properties.name_vi);
    expect(names).toContain("Quần đảo Hoàng Sa (Việt Nam)");
    expect(names).toContain("Quần đảo Trường Sa (Việt Nam)");
    expect(sovGeo.features[0]?.geometry.coordinates).toEqual([
      SOVEREIGNTY_LABELS[0].lng,
      SOVEREIGNTY_LABELS[0].lat,
    ]);
    expect(sovGeo.features[1]?.geometry.coordinates).toEqual([
      SOVEREIGNTY_LABELS[1].lng,
      SOVEREIGNTY_LABELS[1].lat,
    ]);

    const circle = buildFuzzyCircleGeoJson(21.0285, 105.8542, 300, 36);
    const ring = circle.features[0]?.geometry.coordinates[0] ?? [];
    expect(ring).toHaveLength(37);
    expect(ring[0]).toEqual(ring[ring.length - 1]);

    // SSR DemoPage sạch thuật ngữ lập trình, đủ Hoàng Sa, Trường Sa, 34 tỉnh/thành và 0 chuỗi cấm Phase 1B
    const demoHtml = renderToStaticMarkup(React.createElement(DemoPage));
    expect(demoHtml).toContain("Quần đảo Hoàng Sa (Việt Nam)");
    expect(demoHtml).toContain("Quần đảo Trường Sa (Việt Nam)");
    // TD-69 R2.1: ẩn MiniDock ở trạng thái idle ban đầu, chỉ mount khi kích hoạt audio
    expect(demoHtml).not.toContain("Bản đồ vector nội bộ");
    expect(demoHtml).toContain('data-mini-dock="false"');
    expect(demoHtml).not.toContain("nk-radio-mini-pill");
    const miniDockHtml = renderToStaticMarkup(
      React.createElement(RadioMiniDock, {
        open: true,
        activeTab: "horror",
        selectedVoiceId: "bac-nam",
        onChangeVoice: () => {},
        onToggleOpen: () => {},
        onChangeTab: () => {},
        onClose: () => {},
        onDismiss: () => {},
      }),
    );
    expect(miniDockHtml).toContain("Đài Nghe Kể");
    expect(miniDockHtml).toContain("5 giọng");
    expect(demoHtml).toContain("Câu chuyện quanh bạn");
    expect(demoHtml).toContain("Điều hướng 5 tab chính Nghe Kể");
    expectPhase1ACompliant(demoHtml);
    for (const jargon of FORBIDDEN_DEV_JARGON_PATTERNS) {
      expect(demoHtml).not.toMatch(jargon);
    }

    const validCodes = new Set(VIETNAM_PROVINCES.map((p) => p.code));
    for (const spot of DEMO_HOTSPOTS) {
      expect(validCodes.has(spot.provinceCode)).toBe(true);
    }
  });

  it("không chứa chuỗi cấm Phase 1B trên mọi modal, hỗ trợ đủ 8 tập Radio + 6 giọng kể và truyện mẫu vượt luật cứng Tầng 1", () => {
    // 1. Trang chủ /
    const landingHtml = renderToStaticMarkup(React.createElement(LandingPage));
    expect(landingHtml).toContain('href="/demo"');
    expect(landingHtml).toContain("34 tỉnh/thành");
    expectPhase1ACompliant(landingHtml);

    // 2. Modal Hộ chiếu 34 tỉnh & Ví Đốm Lửa
    const passportHtml = renderToStaticMarkup(
      React.createElement(WalletPassportModal, {
        open: true,
        activeTab: "passport",
        onChangeTab: () => {},
        onClose: () => {},
        passport: null,
        wallet: { dom_lua_balance: 200, dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP },
        ledger: [],
        questsData: null,
        loading: false,
        claimingQuestCode: null,
        onClaimQuest: () => {},
        onSelectProvince: () => {},
        onRefresh: () => {},
      }),
    );
    expect(passportHtml).toContain("34 Tỉnh/Thành");
    expectPhase1ACompliant(passportHtml);

    const walletHtml = renderToStaticMarkup(
      React.createElement(WalletPassportModal, {
        open: true,
        activeTab: "wallet",
        onChangeTab: () => {},
        onClose: () => {},
        passport: null,
        wallet: { dom_lua_balance: 200, dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP },
        ledger: [],
        questsData: null,
        loading: false,
        claimingQuestCode: null,
        onClaimQuest: () => {},
        onSelectProvince: () => {},
        onRefresh: () => {},
      }),
    );
    expect(walletHtml).toContain("Ví Đốm Lửa");
    expectPhase1ACompliant(walletHtml);

    // 3. Modal Xem tất cả truyện & Modal Kể chuyện mới
    const browseHtml = renderToStaticMarkup(
      React.createElement(StoryBrowseModal, {
        open: true,
        stories: [],
        selectedStoryId: null,
        onSelectStory: () => {},
        onClose: () => {},
      }),
    );
    expect(browseHtml).toContain("Tất cả câu chuyện");
    expectPhase1ACompliant(browseHtml);

    const composeHtml = renderToStaticMarkup(
      React.createElement(CreateStoryModal, {
        open: true,
        isAuthenticated: true,
        defaultProvinceCode: "01",
        onClose: () => {},
        onSubmitStory: async () => ({ id: "id", job_id: null, status: "PENDING_MODERATION" }),
      }),
    );
    expect(composeHtml).toContain("Điền nhanh truyện mẫu");
    expectPhase1ACompliant(composeHtml);

    const sampleWords = countWords(DEMO_SAMPLE_STORY_DRAFT.bodyContent);
    expect(sampleWords).toBeGreaterThanOrEqual(BUSINESS_RULES.STORY_MIN_WORDS);
    const tier1 = checkTier1HardRules({
      title: DEMO_SAMPLE_STORY_DRAFT.title,
      body: DEMO_SAMPLE_STORY_DRAFT.bodyContent,
      locationType: DEMO_SAMPLE_STORY_DRAFT.locationType,
    });
    expect(tier1).toEqual([]);

    // 4. Radio Đêm Khuya (8 tập) & 6 giọng kể thử nghiệm (A/B Voice Casting) với đúng thời lượng v4
    expect(RADIO_MA_EPISODES).toHaveLength(8);
    expect(RADIO_MA_EPISODES.map((ep) => ep.durationHint)).toEqual([
      "0:11",
      "0:37",
      "0:41",
      "0:37",
      "0:41",
      "2:43",
      "0:54",
      "0:33",
    ]);
    expect(VOICE_CAST_SAMPLES).toHaveLength(6);
    for (const voice of VOICE_CAST_SAMPLES) {
      expect(Object.hasOwn(DEMO_VOICE_CAST_ALLOWLIST, voice.id)).toBe(true);
      expect(voice.durationHint).toMatch(/^\d+:\d{2}$/);
    }

    // Khớp tập Radio đúng vùng (không ghép nhầm "giai thoai" sang Hội An do chứa chuỗi con "hoai")
    const kimMaEp = matchRadioEpisodeForStory({
      slug: "giai-thoai-dinh-thu-300-kim-ma-va-gan-ba-thap-ky-cua-dong-then-cai-001",
      title: "Giai Thoại Dinh Thự 300 Kim Mã Và Gần Ba Thập Kỷ Cửa Đóng Then Cài",
      place_label: "Khu biệt thự ngoại giao cổ trên trục đường Kim Mã",
      province_code: "01",
    });
    expect(kimMaEp?.id).toBe("02");

    expect(
      matchRadioEpisodeForStory({
        slug: "chuyen-o-quan-chuong",
        title: "Ô Quan Chưởng",
        province_code: "01",
      })?.id,
    ).toBe("02");
    expect(
      matchRadioEpisodeForStory({
        slug: "hai-dang-song-tu-tay-truong-sa",
        title: "Trường Sa",
        province_code: "56",
      })?.id,
    ).toBe("07");

    const radioEpisodesHtml = renderToStaticMarkup(
      React.createElement(RadioPlaylistPanel, { initialTab: "episodes" }),
    );
    expect(radioEpisodesHtml).toContain("Đài Nghe Kể");
    expectPhase1ACompliant(radioEpisodesHtml);

    const radioVoicesHtml = renderToStaticMarkup(
      React.createElement(RadioPlaylistPanel, { initialTab: "voices" }),
    );
    expect(radioVoicesHtml).toContain("Thiện Minh");
    expect(radioVoicesHtml).toContain("Thái Sơn");
    expect(radioVoicesHtml).toContain("Quang Sơn");
    expect(radioVoicesHtml).toContain("Ngọc Linh");
    expect(radioVoicesHtml).toContain("Thục Đoan");
    expect(radioVoicesHtml).toContain("Đức Trí");
    expect(radioVoicesHtml).toContain("Thiền Tâm Đức");
    expect(radioVoicesHtml).toContain("Quỳnh Anh");
    expect(radioVoicesHtml).toContain("Ngọc Trân");
    expect(radioVoicesHtml).toContain("Mỹ Duyên");
    expect(radioVoicesHtml).toContain("Kim Thanh");
    expect(radioVoicesHtml).toContain("Lão Trầm Đêm Khuya");
    expectPhase1ACompliant(radioVoicesHtml);

    // 5. Bộ Kinh dị 5 miền & 11 giọng toàn quốc (WSP v5) gắn đủ mã 34 tỉnh/thành & allowlist tĩnh
    const validProvinceCodes = new Set(VIETNAM_PROVINCES.map((p) => p.code));
    expect(WSP_HORROR_EPISODES).toHaveLength(5);
    for (const ep of WSP_HORROR_EPISODES) {
      expect(Object.hasOwn(DEMO_WSP_HORROR_ALLOWLIST, ep.id)).toBe(true);
      expect(ep.provinceCode && validProvinceCodes.has(ep.provinceCode)).toBe(true);
      expect(ep.durationHint).toMatch(/^\d+:\d{2}$/);
    }
    expect(WSP_REGIONAL_CAST_SAMPLES).toHaveLength(11);
    for (const v of WSP_REGIONAL_CAST_SAMPLES) {
      expect(Object.hasOwn(DEMO_WSP_CAST_ALLOWLIST, v.id)).toBe(true);
      expect(v.durationHint).toMatch(/^\d+:\d{2}$/);
    }
    expect(WSP_AB_COMPARISONS).toHaveLength(3);
    for (const pair of WSP_AB_COMPARISONS) {
      expect(Object.hasOwn(DEMO_WSP_AB_ALLOWLIST, pair.beforeId)).toBe(true);
      expect(Object.hasOwn(DEMO_WSP_AB_ALLOWLIST, pair.afterId)).toBe(true);
    }

    const radioHorrorHtml = renderToStaticMarkup(
      React.createElement(RadioPlaylistPanel, { initialTab: "horror" }),
    );
    expect(radioHorrorHtml).toContain("300 Kim Mã");
    expect(radioHorrorHtml).toContain("Trường Tiền");
    expect(radioHorrorHtml).toContain("Đà Lạt");
    expect(radioHorrorHtml).toContain("Bến Nghé");
    expect(radioHorrorHtml).toContain("Cà Mau");
    expect(radioHorrorHtml).toContain("So sánh trực tiếp giọng kể mới");
    expectPhase1ACompliant(radioHorrorHtml);
    for (const jargon of FORBIDDEN_DEV_JARGON_PATTERNS) {
      expect(radioHorrorHtml).not.toMatch(jargon);
    }
  });

  it("GET /api/demo-audio/[id] phát được allowlist WSP v5 (wsp-h01..05, wsp-cast-01..11, wsp-ab-*) và chặn mã ngoài danh sách", async () => {
    for (const badId of ["wsp-h00", "wsp-h06", "wsp-cast-00", "wsp-cast-12", "wsp-ab-c-nam", "wsp-h01/../01"]) {
      const res = await getDemoAudio(
        new Request(`http://localhost:3000/api/demo-audio/${encodeURIComponent(badId)}`),
        { params: Promise.resolve({ id: badId }) },
      );
      expect(res.status).toBe(400);
    }

    const tempWspDir = await mkdtemp(join(tmpdir(), "ngheke-demo-wsp-"));
    try {
      const sampleBytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);
      await writeFile(join(tempWspDir, DEMO_WSP_HORROR_ALLOWLIST["wsp-h01"]), sampleBytes);
      await writeFile(join(tempWspDir, DEMO_WSP_CAST_ALLOWLIST["wsp-cast-11"]), sampleBytes);
      await writeFile(join(tempWspDir, DEMO_WSP_AB_ALLOWLIST["wsp-ab-b-nam"]), sampleBytes);
      process.env.DEMO_WSP_AUDIO_DIR = tempWspDir;

      for (const okId of ["wsp-h01", "wsp-cast-11", "wsp-ab-b-nam"]) {
        const okRes = await getDemoAudio(new Request(`http://localhost:3000/api/demo-audio/${okId}`), {
          params: Promise.resolve({ id: okId }),
        });
        expect(okRes.status).toBe(200);
        expect(okRes.headers.get("content-type")).toBe("audio/mp4");
        expect(new Uint8Array(await okRes.arrayBuffer())).toEqual(sampleBytes);
      }

      const rangeRes = await getDemoAudio(
        new Request("http://localhost:3000/api/demo-audio/wsp-h01", { headers: { Range: "bytes=0-3" } }),
        { params: Promise.resolve({ id: "wsp-h01" }) },
      );
      expect(rangeRes.status).toBe(206);
      expect(rangeRes.headers.get("content-range")).toBe(`bytes 0-3/${sampleBytes.byteLength}`);
    } finally {
      await rm(tempWspDir, { recursive: true, force: true });
    }

    // Ưu tiên thư mục V7 (không robotic DSP) cho wsp-cast / wsp-ab-b / tập 01 & 08 khi DEMO_V7_AUDIO_DIR được cấu hình
    const tempV7Dir = await mkdtemp(join(tmpdir(), "ngheke-demo-v7-"));
    try {
      const v7Bytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x56, 0x37, 0x20, 0x20]);
      await writeFile(join(tempV7Dir, DEMO_WSP_CAST_ALLOWLIST["wsp-cast-01"]), v7Bytes);
      await writeFile(join(tempV7Dir, DEMO_WSP_AB_ALLOWLIST["wsp-ab-b-bac"]), v7Bytes);
      await writeFile(join(tempV7Dir, DEMO_AUDIO_ALLOWLIST["01"]), v7Bytes);
      delete process.env.DEMO_WSP_AUDIO_DIR;
      delete process.env.DEMO_AUDIO_DIR;
      delete process.env.DEMO_V6_AUDIO_DIR;
      process.env.DEMO_V7_AUDIO_DIR = tempV7Dir;

      for (const v7Id of ["wsp-cast-01", "wsp-ab-b-bac", "01"]) {
        const res = await getDemoAudio(new Request(`http://localhost:3000/api/demo-audio/${v7Id}`), {
          params: Promise.resolve({ id: v7Id }),
        });
        expect(res.status).toBe(200);
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(v7Bytes);
      }
    } finally {
      await rm(tempV7Dir, { recursive: true, force: true });
    }

    // Ưu tiên thư mục V8 (mô hình mở rộng 32+7 tầng kể chuyện ma đêm khuya) khi DEMO_V8_AUDIO_DIR được cấu hình
    const tempV8Dir = await mkdtemp(join(tmpdir(), "ngheke-demo-v8-"));
    try {
      const v8Bytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x56, 0x38, 0x20, 0x20]);
      await writeFile(join(tempV8Dir, DEMO_V6_STORY_VOICE_ALLOWLIST["v6-s01-bac-nam"]), v8Bytes);
      await writeFile(join(tempV8Dir, DEMO_WSP_CAST_ALLOWLIST["wsp-cast-01"]), v8Bytes);
      await writeFile(join(tempV8Dir, DEMO_AUDIO_ALLOWLIST["01"]), v8Bytes);
      delete process.env.DEMO_WSP_AUDIO_DIR;
      delete process.env.DEMO_AUDIO_DIR;
      delete process.env.DEMO_V6_AUDIO_DIR;
      delete process.env.DEMO_V7_AUDIO_DIR;
      process.env.DEMO_V8_AUDIO_DIR = tempV8Dir;

      for (const v8Id of ["v6-s01-bac-nam", "wsp-cast-01", "01"]) {
        const res = await getDemoAudio(new Request(`http://localhost:3000/api/demo-audio/${v8Id}`), {
          params: Promise.resolve({ id: v8Id }),
        });
        expect(res.status).toBe(200);
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(v8Bytes);
      }
    } finally {
      await rm(tempV8Dir, { recursive: true, force: true });
    }

    // Ưu tiên cao nhất cho bản V9 (2.11B Peer-ICL studio-dry) khi không ép override V7/V8
    const tempV9Dir = await mkdtemp(join(tmpdir(), "ngheke-demo-v9-"));
    try {
      const v9Bytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x56, 0x39, 0x20, 0x20]);
      await writeFile(join(tempV9Dir, DEMO_V6_STORY_VOICE_ALLOWLIST["v6-s02-trung"]), v9Bytes);
      await writeFile(join(tempV9Dir, DEMO_WSP_AB_ALLOWLIST["wsp-ab-b-nam"]), v9Bytes);
      await writeFile(join(tempV9Dir, DEMO_AUDIO_ALLOWLIST["08"]), v9Bytes);
      delete process.env.DEMO_WSP_AUDIO_DIR;
      delete process.env.DEMO_AUDIO_DIR;
      delete process.env.DEMO_V6_AUDIO_DIR;
      delete process.env.DEMO_V7_AUDIO_DIR;
      delete process.env.DEMO_V8_AUDIO_DIR;
      process.env.DEMO_V9_AUDIO_DIR = tempV9Dir;

      for (const v9Id of ["v6-s02-trung", "wsp-ab-b-nam", "08"]) {
        const res = await getDemoAudio(new Request(`http://localhost:3000/api/demo-audio/${v9Id}`), {
          params: Promise.resolve({ id: v9Id }),
        });
        expect(res.status).toBe(200);
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(v9Bytes);
      }
    } finally {
      await rm(tempV9Dir, { recursive: true, force: true });
    }
  });

  it("trình phát âm thanh tích hợp sẵn bộ đổi 5 giọng vùng miền (v6-s01..05 x 5 giọng) ngay bên trong trang đọc & Radio", async () => {
    expect(STORY_NARRATOR_VOICES).toHaveLength(5);
    expect(Object.keys(DEMO_V6_STORY_VOICE_ALLOWLIST)).toHaveLength(25);
    expect(resolveStoryVoiceUrl("s01", "trung")).toBe("/api/demo-audio/v6-s01-trung");

    // Chặn ID v6 sai định dạng
    for (const badId of ["v6-s00-bac-nam", "v6-s06-bac-nam", "v6-s01-fake", "v6-s01-trung/../01"]) {
      const res = await getDemoAudio(
        new Request(`http://localhost:3000/api/demo-audio/${encodeURIComponent(badId)}`),
        { params: Promise.resolve({ id: badId }) },
      );
      expect(res.status).toBe(400);
    }

    // Kiểm tra phục vụ tệp v6 và Range 206
    const tempV6Dir = await mkdtemp(join(tmpdir(), "ngheke-demo-v6-"));
    try {
      const sampleBytes = new Uint8Array([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x41, 0x20]);
      await writeFile(join(tempV6Dir, DEMO_V6_STORY_VOICE_ALLOWLIST["v6-s01-bac-nam"]), sampleBytes);
      await writeFile(join(tempV6Dir, DEMO_V6_STORY_VOICE_ALLOWLIST["v6-s02-trung"]), sampleBytes);
      process.env.DEMO_V6_AUDIO_DIR = tempV6Dir;

      for (const okId of ["v6-s01-bac-nam", "v6-s02-trung"]) {
        const res = await getDemoAudio(new Request(`http://localhost:3000/api/demo-audio/${okId}`), {
          params: Promise.resolve({ id: okId }),
        });
        expect(res.status).toBe(200);
        expect(res.headers.get("content-type")).toBe("audio/mp4");
        expect(new Uint8Array(await res.arrayBuffer())).toEqual(sampleBytes);
      }

      const rangeRes = await getDemoAudio(
        new Request("http://localhost:3000/api/demo-audio/v6-s02-trung", {
          headers: { Range: "bytes=0-3" },
        }),
        { params: Promise.resolve({ id: "v6-s02-trung" }) },
      );
      expect(rangeRes.status).toBe(206);
      expect(rangeRes.headers.get("content-range")).toBe(`bytes 0-3/${sampleBytes.byteLength}`);
    } finally {
      await rm(tempV6Dir, { recursive: true, force: true });
    }

    // Bộ đổi 5 giọng hiển thị gọn dạng trigger popover trên trình phát đọc truyện & đầy đủ trong RadioPlaylistPanel
    const inlinePlayerHtml = renderToStaticMarkup(
      React.createElement(StoryRadioPlayerCard, {
        episode: WSP_HORROR_EPISODES[0],
        selectedVoiceId: "trung",
      }),
    );
    expect(inlinePlayerHtml).toContain("nk-voice-trigger");
    expect(inlinePlayerHtml).toContain("Đổi giọng đọc");
    expect(inlinePlayerHtml).toContain("Trung");
    expect(STORY_NARRATOR_VOICES.map((v) => v.shortLabel)).toEqual(
      expect.arrayContaining(["Bắc Nam", "Bắc Nữ", "Trung", "Nam Trầm", "Miền Tây"]),
    );
    expectPhase1ACompliant(inlinePlayerHtml);

    const radioPanelHtml = renderToStaticMarkup(
      React.createElement(RadioPlaylistPanel, { initialTab: "horror", selectedVoiceId: "mientay-nu" }),
    );
    expect(radioPanelHtml).toContain("Đổi giọng đọc");
    expect(radioPanelHtml).toContain("Mỹ Duyên");
    expectPhase1ACompliant(radioPanelHtml);

    // Mọi tỉnh trên toàn quốc 34 tỉnh/thành đều ghép được audio đa giọng
    for (const province of VIETNAM_PROVINCES) {
      const resolved = resolveStoryAudioForStory({
        slug: `chuyen-${province.code}`,
        title: `Giai thoại ${province.name}`,
        province_code: province.code,
      });
      expect(resolved.episode.voiceStoryKey).toBeTruthy();
    }
  });

  it("tái sử dụng phiên demo trong sessionStorage khi tải lại trang để không gọi lặp /auth/reviewer-login (tránh 429)", async () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as { window?: unknown }).window;
    const prevFetch = globalThis.fetch;
    let loginCalls = 0;

    try {
      (globalThis as { window?: unknown }).window = {
        sessionStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      };
      globalThis.fetch = (async () => {
        loginCalls += 1;
        return new Response(
          JSON.stringify({
            access_token: `tok-${loginCalls}`,
            refresh_token: "ref-1",
            user: {
              id: "u-1",
              username: "reviewer",
              display_name: "Người trải nghiệm",
              role: "app_reviewer",
              wallet: { dom_lua_balance: 200, dom_lua_cap: 500 },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }) as typeof fetch;

      clearCachedDemoSession();
      const first = await getOrCreateDemoSession();
      expect(loginCalls).toBe(1);
      expect(first.access_token).toBe("tok-1");
      expect(store.has(DEMO_SESSION_STORAGE_KEY)).toBe(true);

      // Giả lập tải lại trang 5 lần liên tiếp -> 0 lần gọi lại /auth/reviewer-login
      for (let i = 0; i < 5; i += 1) {
        const reused = await getOrCreateDemoSession();
        expect(reused.access_token).toBe("tok-1");
      }
      expect(loginCalls).toBe(1);

      // forceRefresh = true (khi người dùng bấm "Kết nối lại") -> gọi cấp phiên mới
      const refreshed = await getOrCreateDemoSession({ forceRefresh: true });
      expect(loginCalls).toBe(2);
      expect(refreshed.access_token).toBe("tok-2");
    } finally {
      clearCachedDemoSession();
      globalThis.fetch = prevFetch;
      if (prevWindow === undefined) {
        delete (globalThis as { window?: unknown }).window;
      } else {
        (globalThis as { window?: unknown }).window = prevWindow;
      }
    }
  });

  it("POST /api/demo-story-assist hỗ trợ 3 chế độ (expand_draft, podcast_polish, title_and_audit), chặn Tầng 1 & hậu kiểm Phase 1B, tắt ở production (404)", async () => {
    // 1. CreateStoryModal hiển thị bảng Trợ lý viết truyện AI sạch chuỗi cấm Phase 1B
    const composeHtml = renderToStaticMarkup(
      React.createElement(CreateStoryModal, {
        open: true,
        isAuthenticated: true,
        defaultProvinceCode: "01",
        onClose: () => {},
        onSubmitStory: async () => ({ id: "id", job_id: null, status: "PENDING_MODERATION" }),
      }),
    );
    expect(composeHtml).toContain("Trợ lý viết truyện AI");
    expect(composeHtml).toContain("Mở rộng từ ý thô");
    expect(composeHtml).toContain("Chuốt nhịp Podcast");
    expect(composeHtml).toContain("Gợi ý tiêu đề &amp; rà luật");
    expectPhase1ACompliant(composeHtml);

    // 2. Thiếu ý thô / mã tỉnh sai -> 400
    const badProvinceRes = await postDemoStoryAssist(
      new Request("http://localhost:3000/api/demo-story-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "expand_draft",
          provinceCode: "99",
          draftText: "Giai thoại đêm đông dưới vòm gạch cổ Hà Nội.",
        }),
      }),
    );
    expect(badProvinceRes.status).toBe(400);

    const shortDraftRes = await postDemoStoryAssist(
      new Request("http://localhost:3000/api/demo-story-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "expand_draft",
          provinceCode: "01",
          draftText: "Ngắn quá",
        }),
      }),
    );
    expect(shortDraftRes.status).toBe(400);

    // 3. Tiền kiểm luật cứng Tầng 1: lộ số điện thoại + nhà ma ám -> REFUSED tức thì không cần gọi Ollama
    const tier1RefusedRes = await postDemoStoryAssist(
      new Request("http://localhost:3000/api/demo-story-assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "expand_draft",
          provinceCode: "01",
          wardDisplayName: "Phường Hoàn Kiếm",
          placeLabel: "Phố cổ",
          category: "LEGEND_MYSTERY",
          originDeclaration: "ORAL_FOLKLORE",
          draftText:
            "Kể chuyện ma ám tại số nhà 42 đường Nguyễn Trãi, gọi ngay 0912 345 678 để hỏi nhân chứng.",
        }),
      }),
    );
    expect(tier1RefusedRes.status).toBe(200);
    const tier1Json = (await tier1RefusedRes.json()) as {
      status: string;
      source: string;
      safety_notes: string[];
      body: string;
    };
    expect(tier1Json.status).toBe("REFUSED");
    expect(tier1Json.source).toBe("tier1_guard");
    expect(tier1Json.body).toBe("");
    expect(tier1Json.safety_notes.length).toBeGreaterThanOrEqual(1);

    // 4. Mock Ollama cho expand_draft hợp lệ + hậu kiểm đầu ra chứa chuỗi cấm Phase 1B
    const prevFetch = globalThis.fetch;
    try {
      let callCount = 0;
      globalThis.fetch = (async () => {
        callCount += 1;
        if (callCount === 1) {
          return new Response(
            JSON.stringify({
              message: {
                content: JSON.stringify({
                  status: "OK",
                  title: "Đêm sương bên vòm gạch cổ Ô Quan Chưởng",
                  category: "LEGEND_MYSTERY",
                  origin_declaration: "ORAL_FOLKLORE",
                  hook_20pct_tip: "20% đầu bài khắc họa sương đêm và ánh đèn dầu tại Phường Hoàn Kiếm.",
                  body: "Đêm đông gió bấc lùa qua vòm gạch cũ nơi Phường Hoàn Kiếm, Hà Nội. Tiếng gõ nhịp chậm vang lên giữa con phố vắng khiến người đi muộn chợt dừng bước.",
                  podcast_script: "",
                  title_suggestions: [
                    "Đêm sương bên vòm gạch cổ Ô Quan Chưởng",
                    "Tiếng guốc gỗ canh ba nơi phố cổ Hà Nội",
                  ],
                  safety_notes: ["Đạt chuẩn 34 tỉnh/thành và sạch luật cứng Tầng 1."],
                }),
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        // Lần 2 giả lập LLM lỡ sinh từ cấm Phase 1B -> hậu kiểm tự động chuyển sang REFUSED!
        return new Response(
          JSON.stringify({
            message: {
              content: JSON.stringify({
                status: "OK",
                title: "Truyện tặng Xu Vàng trên 63 tỉnh thành",
                category: "LEGEND_MYSTERY",
                origin_declaration: "ORAL_FOLKLORE",
                hook_20pct_tip: "Móc câu thử nghiệm.",
                body: "Bài viết nhắc tới Xu Vàng và 63 tỉnh thành cũ.",
                podcast_script: "",
                title_suggestions: ["Tiêu đề sạch ở Hà Nội"],
                safety_notes: [],
              }),
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }) as typeof fetch;

      const okRes = await postDemoStoryAssist(
        new Request("http://localhost:3000/api/demo-story-assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "expand_draft",
            provinceCode: "01",
            wardDisplayName: "Phường Hoàn Kiếm",
            placeLabel: "Ô Quan Chưởng",
            category: "LEGEND_MYSTERY",
            originDeclaration: "ORAL_FOLKLORE",
            draftText: "Đêm đông gió bấc, ánh đèn dầu dưới vòm gạch cổ Ô Quan Chưởng, tiếng guốc chậm.",
          }),
        }),
      );
      expect(okRes.status).toBe(200);
      const okJson = (await okRes.json()) as {
        status: string;
        title: string;
        body: string;
        title_suggestions: string[];
      };
      expect(okJson.status).toBe("OK");
      expect(okJson.title).toBe("Đêm sương bên vòm gạch cổ Ô Quan Chưởng");
      expect(okJson.body).toContain("Phường Hoàn Kiếm");
      expect(okJson.title_suggestions).toHaveLength(2);

      // Lần 2: hậu kiểm chặn chuỗi cấm Phase 1B / 63 tỉnh thành
      const postGuardRes = await postDemoStoryAssist(
        new Request("http://localhost:3000/api/demo-story-assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "expand_draft",
            provinceCode: "01",
            wardDisplayName: "Phường Hoàn Kiếm",
            placeLabel: "Ô Quan Chưởng",
            category: "LEGEND_MYSTERY",
            originDeclaration: "ORAL_FOLKLORE",
            draftText: "Ý thô sạch nhưng giả lập đầu ra lỗi để kiểm thử hậu kiểm.",
          }),
        }),
      );
      expect(postGuardRes.status).toBe(200);
      const postGuardJson = (await postGuardRes.json()) as {
        status: string;
        source: string;
        body: string;
        safety_notes: string[];
      };
      expect(postGuardJson.status).toBe("REFUSED");
      expect(postGuardJson.source).toBe("tier1_guard");
      expect(postGuardJson.body).toBe("");
      expect(postGuardJson.safety_notes.join(" ")).toContain("34 tỉnh/thành");

      // 5. Production không bật flag -> 404
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.ENABLE_DEMO_AUDIO;
      delete process.env.ENABLE_DEMO_STORY_ASSIST;
      const prodRes = await postDemoStoryAssist(
        new Request("http://localhost:3000/api/demo-story-assist", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "expand_draft",
            provinceCode: "01",
            draftText: "Đoạn thử nghiệm trên production.",
          }),
        }),
      );
      expect(prodRes.status).toBe(404);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
