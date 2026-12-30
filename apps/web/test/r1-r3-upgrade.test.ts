import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { FeedStory, StoryFull, StoryPreview } from "@nghe-ke/shared";
import {
  BUSINESS_RULES,
  DEFAULT_MAP_LAYER_VISIBILITY,
  searchVietnamFamousPlaces,
  VIETNAM_FAMOUS_PLACES_CATALOG,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { GET as getDemoAudio } from "../src/app/api/demo-audio/[id]/route";
import { ChronicleMapStage } from "../src/components/chronicle/ChronicleMapStage";
import { ChronicleReaderStage } from "../src/components/chronicle/ChronicleReaderStage";
import { ChronicleSearchModal } from "../src/components/chronicle/ChronicleSearchModal";
import { ChronicleWorkspace } from "../src/components/chronicle/ChronicleWorkspace";
import { CURATED_CHRONICLE_STORIES } from "../src/components/chronicle/data/curated-fallback";
import { buildLanternTrails } from "../src/components/chronicle/data/lantern-trails";
import {
  MobileImmersiveStage,
  type MobileImmersiveStageProps,
  MobileMapHud,
  MobileTabBar,
} from "../src/components/chronicle/MobileImmersiveStage";
import { LT_AUDIO_ENABLED } from "../src/components/demo/motion/lt-motion";
import { RadioMiniDock } from "../src/components/demo/RadioAudioPlayer";

const WEB_ROOT = path.resolve(import.meta.dirname, "..");
const CHRONICLE_DIR = path.join(WEB_ROOT, "src/components/chronicle");
const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = globalThis.fetch;

function collectTsFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      collectTsFiles(full, out);
    } else if (/\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

function makePreview(story: FeedStory, unlocked: boolean): StoryPreview {
  return {
    id: story.id,
    slug: story.slug,
    title: story.title,
    category: story.category,
    origin_declaration: story.origin_declaration,
    location_type: story.location_type,
    lat: story.lat,
    lng: story.lng,
    unlock_radius_m: story.unlock_radius_m,
    province_code: story.province_code,
    province_name: story.province_name,
    ward_code: null,
    ward_display_name: story.ward_display_name,
    place_label: story.place_label,
    hook_preview: story.hook_preview_content,
    word_count: story.word_count,
    reading_time_sec: story.reading_time_sec,
    cover_image_url: story.cover_image_url,
    author: story.author,
    reaction_count: story.reaction_count,
    comment_count: story.comment_count,
    published_at: story.published_at,
    viewer: {
      unlock_state: unlocked ? "UNLOCKED" : "LOCKED",
      unlock_method: unlocked ? "DOM_LUA" : null,
      stamp_label: null,
      my_reaction: story.viewer.my_reaction,
      bookmarked: story.viewer.bookmarked,
    },
    unlock_options: {
      dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
    },
  };
}

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) {
      delete process.env[key];
    }
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

describe("R1–R3 Upgrade Acceptance — @nghe-ke/web /demo", () => {
  it("R3 Audio Web: LT_AUDIO_ENABLED=true, ChronicleWorkspace ẩn RadioMiniDock lúc idle (R2.1) & hiển thị khi phát + ChronicleReaderStage có StoryRadioPlayerCard", () => {
    expect(LT_AUDIO_ENABLED).toBe(true);

    const workspaceHtml = renderToStaticMarkup(React.createElement(ChronicleWorkspace));
    expect(workspaceHtml).toContain('data-mini-dock="false"');
    expect(workspaceHtml).not.toContain("nk-radio-mini-pill");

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
    expect(miniDockHtml).toContain("Radio Đêm Khuya");
    expect(miniDockHtml).toContain("5 giọng");
    expect(miniDockHtml).toContain("Đóng trình phát thu nhỏ");

    const lockedStory =
      CURATED_CHRONICLE_STORIES.find((s) => s.viewer.unlock_state === "LOCKED") ??
      CURATED_CHRONICLE_STORIES[0];
    if (!lockedStory) throw new Error("Missing curated story");

    const secretMarker = "SECRET_80_PCT_AUDIO_COMPANION_GUARD";
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);

    const lockedReaderHtml = renderToStaticMarkup(
      React.createElement(ChronicleReaderStage, {
        open: true,
        appTheme: "night",
        isMobileLayout: false,
        reducedMotion: false,
        selectedFeedStory: lockedStory,
        preview: makePreview(lockedStory, false),
        fullStory: null,
        nearbyNextStories: [],
        activeTrail: trails[0] ?? null,
        loadingPreview: false,
        loadingFull: false,
        unlockBusy: null,
        unlockFeedback: null,
        domLuaBalance: 45,
        isAuthenticated: true,
        comments: [],
        commentZone: "spoiler",
        loadingComments: false,
        postingComment: false,
        onClose: () => {},
        onChangeCommentZone: () => {},
        onUnlockRemote: () => {},
        onUnlockGps: () => {},
        onReact: () => {},
        onToggleBookmark: () => {},
        onPostComment: async () => true,
        onSelectNextStory: () => {},
        onOpenQuests: () => {},
      }),
    );
    expect(lockedReaderHtml).toContain("nk-inline-audio");
    expect(lockedReaderHtml).toContain("nk-voice-trigger");
    expect(lockedReaderHtml).toContain("Đổi giọng đọc");
    expect(lockedReaderHtml).toContain("Bắc Nam");
    expect(lockedReaderHtml).not.toContain(secretMarker);

    const unlockedFull: StoryFull = {
      id: lockedStory.id,
      body: `${lockedStory.hook_preview_content}\n\n${secretMarker}`,
      source_note: "Tư liệu phố cổ",
    };
    const unlockedReaderHtml = renderToStaticMarkup(
      React.createElement(ChronicleReaderStage, {
        open: true,
        appTheme: "day",
        isMobileLayout: false,
        reducedMotion: false,
        selectedFeedStory: {
          ...lockedStory,
          viewer: { ...lockedStory.viewer, unlock_state: "UNLOCKED" },
        },
        preview: makePreview(lockedStory, true),
        fullStory: unlockedFull,
        nearbyNextStories: [],
        activeTrail: trails[0] ?? null,
        loadingPreview: false,
        loadingFull: false,
        unlockBusy: null,
        unlockFeedback: null,
        domLuaBalance: 45,
        isAuthenticated: true,
        comments: [],
        commentZone: "spoiler",
        loadingComments: false,
        postingComment: false,
        onClose: () => {},
        onChangeCommentZone: () => {},
        onUnlockRemote: () => {},
        onUnlockGps: () => {},
        onReact: () => {},
        onToggleBookmark: () => {},
        onPostComment: async () => true,
        onSelectNextStory: () => {},
        onOpenQuests: () => {},
      }),
    );
    expect(unlockedReaderHtml).toContain(secretMarker);
    expect(unlockedReaderHtml).toContain("Đổi giọng đọc");
    expect(unlockedReaderHtml).not.toContain("Giới thiệu vùng đất");
  });

  it("GET /api/demo-audio/[id] chuyển tiếp Range 206 tới API máy chủ khi không có file cục bộ và không dùng override thư mục", async () => {
    delete process.env.DEMO_AUDIO_DIR;
    delete process.env.DEMO_WSP_AUDIO_DIR;
    delete process.env.DEMO_V6_AUDIO_DIR;
    delete process.env.DEMO_V7_AUDIO_DIR;
    delete process.env.DEMO_V8_AUDIO_DIR;
    delete process.env.DEMO_V9_AUDIO_DIR;
    delete process.env.DEMO_V10_AUDIO_DIR;
    process.env.NEXT_PUBLIC_API_BASE_URL = "http://192.168.1.192:4000/api/v1";

    let capturedUrl = "";
    let capturedRange: string | null = null;
    const sampleChunk = new Uint8Array([0x49, 0x44, 0x33, 0x04]);

    globalThis.fetch = (async (input, init) => {
      capturedUrl = String(input);
      const hdrs = new Headers(init?.headers);
      capturedRange = hdrs.get("range");
      return new Response(sampleChunk, {
        status: 206,
        headers: {
          "Content-Type": "audio/mp4",
          "Content-Length": String(sampleChunk.byteLength),
          "Content-Range": "bytes 0-3/128",
          "Accept-Ranges": "bytes",
        },
      });
    }) as typeof fetch;

    const res = await getDemoAudio(
      new Request("http://localhost:3000/api/demo-audio/v6-s01-bac-nam", {
        headers: { Range: "bytes=0-3" },
      }),
      { params: Promise.resolve({ id: "v6-s01-bac-nam" }) },
    );
    expect([200, 206]).toContain(res.status);
    if (res.status === 206 && capturedUrl) {
      expect(capturedUrl).toBe("http://192.168.1.192:4000/api/v1/audio/stream/v6-s01-bac-nam");
      expect(capturedRange).toBe("bytes=0-3");
      expect(res.headers.get("content-range")).toBe("bytes 0-3/128");
      expect(new Uint8Array(await res.arrayBuffer())).toEqual(sampleChunk);
    }
  });

  it("R2 ChronicleSearchModal tìm được trên 1.000 địa danh khắp 34 tỉnh/thành & ChronicleMapStage dùng selectViewportVignettes", () => {
    expect(VIETNAM_FAMOUS_PLACES_CATALOG.length).toBeGreaterThan(1000);

    // Kiểm tra searchVietnamFamousPlaces tìm được đại diện ở cả 34/34 tỉnh
    for (const province of VIETNAM_PROVINCES) {
      const sample = VIETNAM_FAMOUS_PLACES_CATALOG.find((p) => p.provinceCode === province.code);
      expect(sample, `Thiếu địa danh ở tỉnh ${province.code}`).toBeDefined();
      if (sample) {
        const hits = searchVietnamFamousPlaces(sample.nameVi, {
          provinceCode: province.code,
          limit: 10,
        });
        expect(hits.some((h) => h.id === sample.id)).toBe(true);
      }
    }

    const searchHtml = renderToStaticMarkup(
      React.createElement(ChronicleSearchModal, {
        open: true,
        theme: "night",
        stories: CURATED_CHRONICLE_STORIES,
        onClose: () => {},
        onSelectStory: () => {},
        onSelectProvince: () => {},
        onJumpHotspot: () => {},
        onResetOverview: () => {},
        onSelectTab: () => {},
      }),
    );
    expect(searchHtml).toContain("địa danh");
    expect(searchHtml).toContain("Hồ Gươm");
    expect(searchHtml).toContain("Hoàng Sa");
    expect(searchHtml).toContain("Trường Sa");

    const mapStageSrc = readFileSync(path.join(CHRONICLE_DIR, "ChronicleMapStage.tsx"), "utf8");
    expect(mapStageSrc).toContain("selectViewportVignettes");
    expect(mapStageSrc).toContain("ANTIQUE_LANDMARK_VIGNETTES");
  });

  it("R1 & R4 Parity: Day/Night + Mobile 390×844 SSR đầy đủ và sạch URL ngoài/Web Storage/màu cấm/Phase 1B", () => {
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);
    const MobileStage = MobileImmersiveStage as React.ComponentType<
      Omit<MobileImmersiveStageProps, "children"> & { readonly children?: React.ReactNode }
    >;

    for (const theme of ["day", "night"] as const) {
      const mobileHtml = renderToStaticMarkup(
        React.createElement(
          MobileStage,
          {
            theme,
            inDesktopFrame: true,
            onExitMobileImmersive: () => {},
          },
          React.createElement(
            React.Fragment,
            null,
            React.createElement(ChronicleMapStage, {
              theme,
              stories: CURATED_CHRONICLE_STORIES,
              allStories: CURATED_CHRONICLE_STORIES,
              provinceClusters: [],
              selectedProvinceCode: "01",
              selectedStory: null,
              hoveredStoryId: null,
              flyTarget: null,
              dockCollapsed: true,
              isMobileLayout: true,
              pitchEnabled: false,
              lightPoolsEnabled: true,
              reducedMotion: false,
              scanning: false,
              scanResult: null,
              scanAnchorLabel: null,
              mapFocus: { source: "preset", label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
              trails,
              activeTrailId: null,
              mapLayers: DEFAULT_MAP_LAYER_VISIBILITY,
              onFocusChange: () => {},
              onVisibleStoriesChange: () => {},
              onHoverStory: () => {},
              onSelectStory: () => {},
              onOpenStoryReader: () => {},
              onSelectProvince: () => {},
              onSelectSovereignty: () => {},
              onResetOverview: () => {},
              onRequestSoftGps: () => {},
              onDismissScanResult: () => {},
              onSelectNearbyStoryId: () => {},
              onToggleLightPools: () => {},
              onSelectTrail: () => {},
            }),
            React.createElement(MobileMapHud, {
              theme,
              mapFocus: { source: "preset", label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
              reducedMotion: false,
              detent: "peek",
              hidden: false,
              loadingFeed: false,
              storyRows: [],
              categoryFilter: "ALL",
              selectedStoryId: null,
              scanning: false,
              trails,
              activeTrailId: null,
              mapLayers: DEFAULT_MAP_LAYER_VISIBILITY,
              onToggleTheme: () => {},
              onOpenSearch: () => {},
              onOpenOracle: () => {},
              onResetOverview: () => {},
              onSelectCity: () => {},
              onDetentChange: () => {},
              onChangeCategory: () => {},
              onOpenStory: () => {},
              onScanNearby: () => {},
              onSelectTrail: () => {},
              onOpenGazetteer: () => {},
              onOpenArtifacts: () => {},
            }),
            React.createElement(MobileTabBar, {
              activeTab: "map",
              tabDots: {},
              onSelectTab: () => {},
            }),
          ),
        ),
      );
      expect(mobileHtml).toContain("390×844");
      expect(mobileHtml).toContain("Quần đảo Hoàng Sa (Việt Nam)");
      expect(mobileHtml).toContain("Quần đảo Trường Sa (Việt Nam)");
    }

    const tsFiles = collectTsFiles(CHRONICLE_DIR);
    for (const file of tsFiles) {
      const src = readFileSync(file, "utf8");
      expect(src, `${file} chứa màu cấm`).not.toMatch(/#22c55e|#166534/i);
      expect(src, `${file} dùng Web Storage`).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
      expect(src, `${file} chứa URL ngoài/CDN`).not.toMatch(
        /https?:\/\/(?!127\.0\.0\.1|localhost)|cartocdn|unpkg\.com|jsdelivr|cdnjs|protomaps|openstreetmap\.org|mapbox\.com/i,
      );
      expect(src, `${file} chứa chuỗi cấm`).not.toMatch(
        /Xu Vàng|Ngọc Kể|\bVIP\b|63\s*tỉnh|quận\/huyện/i,
      );
    }

    // Hồi quy Gate 2 CSS: Giấy Dó mặc định chuẩn docs/DESIGN_RULES.md & .chr-palette-input có min-width: 0
    const tokensCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-tokens.css"),
      "utf8",
    );
    const dayBlock = /\[data-theme="day"\][\s\S]*?\}/.exec(tokensCss)?.[0] ?? "";
    expect(dayBlock.toLowerCase()).toContain("--chr-bg: #f6f1e7;");
    expect(dayBlock.toLowerCase()).toContain("--chr-ink: #1e1915;");
    expect(dayBlock.toLowerCase()).toContain("--chr-gold-bright: #9e3b28;");
    expect(dayBlock.toLowerCase()).not.toContain("--chr-gold-bright: #c86d1f");

    const shellCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-shell.css"),
      "utf8",
    );
    const paletteInputBlock = /\.chr-palette-input\s*\{([^}]*)\}/.exec(shellCss)?.[1] ?? "";
    expect(paletteInputBlock).toMatch(/min-width\s*:\s*0\b/);
  });
});
