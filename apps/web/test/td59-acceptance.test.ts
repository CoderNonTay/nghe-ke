import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import type { FeedStory, StoryFull, StoryPreview } from "@nghe-ke/shared";
import {
  ARTIFACT_CATALOG,
  BUSINESS_RULES,
  DEFAULT_MAP_LAYER_VISIBILITY,
  PROVINCE_GAZETTEER_CATALOG,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import DemoPage from "../src/app/demo/page";
import { ArtifactCabinetWeb } from "../src/components/chronicle/ArtifactCabinetWeb";
import { ChronicleMapStage } from "../src/components/chronicle/ChronicleMapStage";
import { ChronicleProfileView } from "../src/components/chronicle/ChronicleProfileView";
import { ChronicleReaderStage } from "../src/components/chronicle/ChronicleReaderStage";
import { ChronicleWorkspace } from "../src/components/chronicle/ChronicleWorkspace";
import { CURATED_CHRONICLE_STORIES } from "../src/components/chronicle/data/curated-fallback";
import { buildLanternTrails } from "../src/components/chronicle/data/lantern-trails";
import { Medallion3DWeb } from "../src/components/chronicle/Medallion3DWeb";
import {
  MobileImmersiveStage,
  type MobileImmersiveStageProps,
  MobileMapHud,
  MobileTabBar,
} from "../src/components/chronicle/MobileImmersiveStage";
import { NightOracleModal } from "../src/components/chronicle/NightOracleModal";
import { Passport34View } from "../src/components/chronicle/Passport34View";
import { ProvinceGazetteerDrawer } from "../src/components/chronicle/ProvinceGazetteerDrawer";
import { WaxSealRitualWeb } from "../src/components/chronicle/WaxSealRitualWeb";
import { LT_AUDIO_ENABLED } from "../src/components/demo/motion/lt-motion";
import { RadioMiniDock } from "../src/components/demo/RadioAudioPlayer";

const WEB_ROOT = path.resolve(import.meta.dirname, "..");
const CHRONICLE_DIR = path.join(WEB_ROOT, "src/components/chronicle");
const CHRONICLE_CSS_DIR = path.join(WEB_ROOT, "src/app/demo/chronicle");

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

describe("TD-59 Black-Box Acceptance — @nghe-ke/web Chronicle (M4)", () => {
  it("bất biến nguồn mã Chronicle: 0 #22C55E/#166534, 0 .webp trên card/reader/gazetteer/artifacts, 0 localStorage/sessionStorage, 0 URL CDN ngoài và Audio phát luồng máy chủ được bật", () => {
    expect(LT_AUDIO_ENABLED).toBe(true);
    expect(existsSync(path.join(WEB_ROOT, "src/components/demo/RadioAudioPlayer.tsx"))).toBe(true);

    const tsFiles = collectTsFiles(CHRONICLE_DIR);
    expect(tsFiles.length).toBeGreaterThanOrEqual(24);

    for (const file of tsFiles) {
      const src = readFileSync(file, "utf8");
      const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      expect(src, `${file} chứa màu xanh cấm`).not.toMatch(/#22c55e|#166534/i);
      expect(src, `${file} dùng Web Storage`).not.toMatch(/\blocalStorage\b|\bsessionStorage\b/);
      expect(src, `${file} chứa URL ngoài/CDN`).not.toMatch(
        /https?:\/\/(?!127\.0\.0\.1|localhost)|cartocdn|unpkg\.com|jsdelivr|cdnjs|protomaps|openstreetmap\.org|mapbox\.com/i,
      );
      expect(codeOnly, `${file} dùng ảnh .webp hoặc thẻ img`).not.toMatch(/\.webp\b|<img\b/i);
      expect(src, `${file} chứa chuỗi Phase 1B hoặc địa giới cũ`).not.toMatch(
        /Xu Vàng|Ngọc Kể|\bVIP\b|63\s*tỉnh|quận\/huyện/i,
      );
    }

    const readerStageSrc = readFileSync(path.join(CHRONICLE_DIR, "ChronicleReaderStage.tsx"), "utf8");
    expect(readerStageSrc).toContain("StoryRadioPlayerCard");
    const workspaceSrc = readFileSync(path.join(CHRONICLE_DIR, "ChronicleWorkspace.tsx"), "utf8");
    expect(workspaceSrc).toContain("RadioMiniDock");

    const cssFiles = readdirSync(CHRONICLE_CSS_DIR).filter((n) => n.endsWith(".css"));
    for (const css of cssFiles) {
      const content = readFileSync(path.join(CHRONICLE_CSS_DIR, css), "utf8");
      expect(content, `${css} chứa #22C55E/#166534`).not.toMatch(
        /#22c55e|#166534|34,\s*197,\s*94|22,\s*101,\s*52/i,
      );
    }
  });

  it("SSR ChronicleWorkspace / DemoPage giữ bản sắc Sơn Mài + Chàm, 34 tỉnh/thành, Hoàng Sa/Trường Sa và ẩn RadioMiniDock lúc idle (R2.1)", () => {
    const workspaceHtml = renderToStaticMarkup(React.createElement(ChronicleWorkspace));
    const demoHtml = renderToStaticMarkup(React.createElement(DemoPage));

    for (const html of [workspaceHtml, demoHtml]) {
      expect(html).toContain('data-theme="day"');
      expect(html).toContain('data-mini-dock="false"');
      expect(html).not.toContain("nk-radio-mini-pill");
      expect(html).toContain("Bản Đồ");
      expect(html).toContain("Bảng Tin");
      expect(html).toContain("Kể Chuyện");
      expect(html).toContain("Túi Ký Ức");
      expect(html).toContain("Hồ Sơ");
      expect(html).toContain("Quần đảo Hoàng Sa (Việt Nam)");
      expect(html).toContain("Quần đảo Trường Sa (Việt Nam)");
      expect(html).toContain("Lớp bản đồ");
      expect(html).not.toContain("Chuyển 3D 40°");
      expect(html).not.toMatch(/\.webp\b|<img\b|#22c55e|#166534/i);
      expect(html).not.toMatch(/Xu Vàng|Ngọc Kể|\bVIP\b|63 tỉnh|quận\/huyện/i);
    }

    const activeDockHtml = renderToStaticMarkup(
      React.createElement(RadioMiniDock, {
        open: false,
        activeTab: "horror",
        selectedVoiceId: "bac-nam",
        onChangeVoice: () => {},
        onToggleOpen: () => {},
        onChangeTab: () => {},
        onClose: () => {},
        onDismiss: () => {},
      }),
    );
    expect(activeDockHtml).toContain("Đài Nghe Kể");
    expect(activeDockHtml).toContain("5 giọng");
  });

  it("SSR Passport34View, ProvinceGazetteerDrawer (34 tỉnh + Hoàng Sa/Trường Sa) và ArtifactCabinetWeb (12 hiện vật + 3D Inspector)", () => {
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);

    const passportBase = {
      theme: "night" as const,
      onChangeSegment: () => {},
      stories: CURATED_CHRONICLE_STORIES,
      wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
      passport: {
        visited: 2,
        total: 34 as const,
        provinces: VIETNAM_PROVINCES.map((p) => ({
          province_code: p.code,
          name: p.name,
          stamped: p.code === "01" || p.code === "48",
          count: p.code === "01" || p.code === "48" ? 1 : 0,
          first_stamped_at: p.code === "01" ? "2026-12-20T12:00:00Z" : null,
        })),
      },
      trails,
      streakDays: 3,
      questsData: null,
      claimingQuestCode: null,
      onClaimQuest: () => {},
      onSelectStory: () => {},
      onSelectProvince: () => {},
      onGoToMap: () => {},
    };

    const passportHtml = renderToStaticMarkup(
      React.createElement(Passport34View, { ...passportBase, segment: "passport" }),
    );
    expect(passportHtml).toContain("34 Tỉnh/Thành Đóng Triện");
    expect(passportHtml).not.toMatch(/\.webp\b|<img\b/i);

    const questsFilteredHtml = renderToStaticMarkup(
      React.createElement(Passport34View, {
        ...passportBase,
        segment: "quests",
        questsData: {
          date: "2026-12-26",
          streak: { current_streak: 3, target_streak: 7, last_checkin_date: "2026-12-26" },
          wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
          quests: [
            {
              code: "REWARDED_AD",
              title: "Quảng cáo Phase 1B",
              reward_dom_lua: 15,
              daily_limit: 1,
              claimed_today: 0,
              eligible: true,
              completed: false,
            },
          ],
        },
      }),
    );
    expect(questsFilteredHtml).not.toContain("REWARDED_AD");
    expect(questsFilteredHtml).not.toContain("Quảng cáo Phase 1B");

    const artifactsTabHtml = renderToStaticMarkup(
      React.createElement(Passport34View, { ...passportBase, segment: "artifacts" }),
    );
    expect(artifactsTabHtml).toContain("Tủ Hiện Vật 3D");
    for (const artifact of ARTIFACT_CATALOG) {
      expect(artifactsTabHtml).toContain(artifact.title);
    }

    const inspectorHtml = renderToStaticMarkup(
      React.createElement(ArtifactCabinetWeb, {
        theme: "day",
        stories: CURATED_CHRONICLE_STORIES,
        passport: passportBase.passport,
        trails,
        streakDays: 3,
        initialArtifactId: "hai-dang-bien-dao",
      }),
    );
    expect(inspectorHtml).toContain("Hải Đăng Biển Đảo");
    expect(inspectorHtml).toContain("Mô hình 3D Hải Đăng Biển Đảo");
    expect(inspectorHtml).not.toMatch(/\.webp\b|<img\b|#22c55e|#166534/i);

    for (const code of ["01", "48", "56"] as const) {
      const drawerHtml = renderToStaticMarkup(
        React.createElement(ProvinceGazetteerDrawer, {
          open: true,
          provinceCode: code,
          theme: code === "48" ? "night" : "day",
          stories: CURATED_CHRONICLE_STORIES,
          passport: passportBase.passport,
          onClose: () => {},
          onSelectProvinceCode: () => {},
          onFlyToLandmark: () => {},
          onSelectStory: () => {},
        }),
      );
      expect(drawerHtml).toContain("Dư Địa Chí 34 Tỉnh/Thành");
      expect(drawerHtml).toContain("Địa hình &amp; Khí hậu");
      expect(drawerHtml).toContain("Di sản văn hóa");
      if (code === "48") expect(drawerHtml).toContain("Quần đảo Hoàng Sa (Việt Nam)");
      if (code === "56") expect(drawerHtml).toContain("Quần đảo Trường Sa (Việt Nam)");
      expect(drawerHtml).not.toMatch(/\.webp\b|<img\b|#22c55e|#166534/i);
    }
    expect(PROVINCE_GAZETTEER_CATALOG).toHaveLength(34);
  });

  it("SSR ChronicleProfileView (Sổ Tay Hành Trình), Medallion3DWeb, NightOracleModal, WaxSealRitualWeb, ChronicleReaderStage & MobileImmersiveStage", () => {
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);

    const profileHtml = renderToStaticMarkup(
      React.createElement(ChronicleProfileView, {
        theme: "night",
        onChangeTheme: () => {},
        reducedMotionPreview: false,
        onToggleReducedMotion: () => {},
        displayName: "Lữ Khách Đêm Sương",
        username: "lukhach",
        unlockedCount: 4,
        currentStreak: 3,
        wallet: { dom_lua_balance: 45, dom_lua_cap: 500 },
        ledger: [],
        passport: null,
        stories: CURATED_CHRONICLE_STORIES,
        trails,
        postcardArchive: [
          {
            id: "pc-web-1",
            kind: "story",
            title: "Ô Quan Chưởng Đêm Đông",
            provinceCode: "01",
            provinceName: "Thành phố Hà Nội",
            quote: "Vòm gạch rêu giữ lại tiếng mõ canh ba.",
            createdAt: "2026-12-26T12:00:00.000Z",
          },
        ],
        onOpenPassport: () => {},
        onOpenArtifacts: () => {},
        onOpenQuests: () => {},
      }),
    );
    expect(profileHtml).toContain("Sổ Tay Hành Trình Lữ Khách");
    expect(profileHtml).toContain("Ô Quan Chưởng Đêm Đông");
    expect(profileHtml).not.toMatch(/\.webp\b|<img\b|Xu Vàng|Ngọc Kể|\bVIP\b/i);

    const medalHtml = renderToStaticMarkup(
      React.createElement(Medallion3DWeb, {
        provinceCode: "48",
        provinceName: "Thành phố Đà Nẵng",
        stamped: true,
        visitedAtLabel: "Đóng triện 26/12/2026",
        storyCount: 3,
      }),
    );
    expect(medalHtml).toContain("Lật mặt sau");
    expect(medalHtml).toContain("Thực địa · Triện Son Ta");
    expect(medalHtml).not.toContain("0đ");

    const oracleHtml = renderToStaticMarkup(
      React.createElement(NightOracleModal, {
        open: true,
        theme: "night",
        stories: CURATED_CHRONICLE_STORIES,
        onClose: () => {},
        onFollowStory: () => {},
      }),
    );
    expect(oracleHtml).toContain("Quẻ Đêm");
    expect(oracleHtml).toContain("Quẻ I");
    expect(oracleHtml).toContain("Quẻ II");
    expect(oracleHtml).toContain("Quẻ III");

    const sealHtml = renderToStaticMarkup(
      React.createElement(WaxSealRitualWeb, {
        method: "remote",
        onMethodChange: () => {},
        busy: false,
        disabled: false,
        fractured: false,
        balanceDomLua: 45,
        onConfirm: () => {},
      }),
    );
    expect(sealHtml).toContain("Giữ để mở niêm phong…");
    expect(sealHtml).toContain("Chạm để khai ấn");

    const lockedStory =
      CURATED_CHRONICLE_STORIES.find((s) => s.viewer.unlock_state === "LOCKED") ??
      CURATED_CHRONICLE_STORIES[0];
    if (!lockedStory) throw new Error("Missing curated story");

    const secretMarker = "SENTINEL_WEB_READER_SECRET_80_PERCENT";
    const lockedReaderHtml = renderToStaticMarkup(
      React.createElement(ChronicleReaderStage, {
        open: true,
        appTheme: "day",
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
        onOpenGazetteer: () => {},
      }),
    );
    expect(lockedReaderHtml).toContain("Còn 80% câu chuyện phía sau niêm phong");
    expect(lockedReaderHtml).toContain("Lề sách Dư Địa Chí");
    expect(lockedReaderHtml).not.toContain(secretMarker);
    expect(lockedReaderHtml).not.toMatch(/\.webp\b|<img\b/i);

    const unlockedFull: StoryFull = {
      id: lockedStory.id,
      body: `${lockedStory.hook_preview_content}\n\n${secretMarker}`,
      source_note: "Tư liệu thực địa",
    };
    const unlockedReaderHtml = renderToStaticMarkup(
      React.createElement(ChronicleReaderStage, {
        open: true,
        appTheme: "night",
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
    expect(unlockedReaderHtml).not.toMatch(/\.webp\b|<img\b/i);

    const MobileStage = MobileImmersiveStage as React.ComponentType<
      Omit<MobileImmersiveStageProps, "children"> & { readonly children?: React.ReactNode }
    >;
    const mobileHtml = renderToStaticMarkup(
      React.createElement(
        MobileStage,
        {
          theme: "night",
          inDesktopFrame: true,
          onExitMobileImmersive: () => {},
        },
        React.createElement(
          React.Fragment,
          null,
          React.createElement(ChronicleMapStage, {
            theme: "night",
            stories: CURATED_CHRONICLE_STORIES,
            allStories: CURATED_CHRONICLE_STORIES,
            provinceClusters: [],
            selectedProvinceCode: "01",
            selectedStory: null,
            hoveredStoryId: null,
            flyTarget: null,
            dockCollapsed: true,
            isMobileLayout: true,
            pitchEnabled: true,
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
            theme: "night",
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
  });
});
