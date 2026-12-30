import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  ARTIFACT_CATALOG,
  BUSINESS_RULES,
  DEFAULT_MAP_LAYER_VISIBILITY,
  STORY_NARRATOR_VOICES,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import LandingPage from "../src/app/page";
import { ArtifactCabinetWeb } from "../src/components/chronicle/ArtifactCabinetWeb";
import { ChronicleFeedView } from "../src/components/chronicle/ChronicleFeedView";
import { ChronicleMapStage } from "../src/components/chronicle/ChronicleMapStage";
import { ChronicleWorkspace } from "../src/components/chronicle/ChronicleWorkspace";
import { CURATED_CHRONICLE_STORIES } from "../src/components/chronicle/data/curated-fallback";
import { buildLanternTrails } from "../src/components/chronicle/data/lantern-trails";
import {
  MobileImmersiveStage,
  type MobileImmersiveStageProps,
  MobileMapHud,
  MobileTabBar,
} from "../src/components/chronicle/MobileImmersiveStage";
import {
  MorphIcon,
  MorphPlayPauseIcon,
  MorphReactionIcon,
  MorphTabGlyph,
} from "../src/components/chronicle/MorphIcon";
import { Passport34View } from "../src/components/chronicle/Passport34View";
import { ProvinceGazetteerDrawer } from "../src/components/chronicle/ProvinceGazetteerDrawer";
import { buildEdgeFadeMask } from "../src/components/chronicle/useEdgeFadeScroll";
import { LANDING_VOICE_TRACKS } from "../src/components/landing/nghe-ke-landing-data";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(WEB_ROOT, "../..");

const BANNED_HEX_REGEX =
  /#(?:0f141b|111827|121417|0a0d12|161a22|1c2026|f59e0b|fbbf24)\b|0x(?:0a0d12|161a22|f59e0b|fbbf24)\b/i;

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function collectFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      collectFiles(full, out);
    } else if (/\.(ts|tsx|css)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe("TD-69 Black-Box Acceptance — @nghe-ke/web (R1–R4)", () => {
  it("R1 & Design Rules guard: globals.css, layout.tsx, landing.css, components/landing & components/chronicle sạch màu cấm, chuỗi cấm & Web Storage", () => {
    const targetFiles = [
      path.join(WEB_ROOT, "src/app/globals.css"),
      path.join(WEB_ROOT, "src/app/layout.tsx"),
      path.join(WEB_ROOT, "src/app/landing.css"),
      ...collectFiles(path.join(WEB_ROOT, "src/components/landing")),
      ...collectFiles(path.join(WEB_ROOT, "src/components/chronicle")),
    ];

    expect(targetFiles.length).toBeGreaterThan(25);

    for (const file of targetFiles) {
      const rel = path.relative(WEB_ROOT, file).replace(/\\/g, "/");
      const raw = readFileSync(file, "utf8");
      const code = stripComments(raw);

      expect(code, `${rel} chứa mã màu cấm`).not.toMatch(BANNED_HEX_REGEX);
      expect(code, `${rel} chứa 20đ Đốm Lửa`).not.toContain("20đ Đốm Lửa");
      expect(code, `${rel} chứa 63 tỉnh`).not.toMatch(/63\s*tỉnh/i);
      expect(code, `${rel} chứa quận/huyện`).not.toMatch(/quận\/huyện/i);

      if (rel.startsWith("src/components/chronicle/")) {
        expect(code, `${rel} dùng localStorage/sessionStorage`).not.toMatch(
          /\blocalStorage\b|\bsessionStorage\b/,
        );
      }
    }
  });

  it("R2.1–R2.5: Idle SSR ẩn MiniDock + dynamic --chr-dock-pad, Mobile Map bỏ hộp trắng top, Gazetteer strip flex-shrink:0, Quest wallet 2 tầng", () => {
    // R2.1: ChronicleWorkspace ẩn MiniDock trên idle SSR & bật --chr-dock-pad: 88px khi [data-mini-dock="true"]
    const workspaceHtml = renderToStaticMarkup(React.createElement(ChronicleWorkspace));
    expect(workspaceHtml).toContain('data-mini-dock="false"');
    expect(workspaceHtml).not.toContain("nk-radio-mini-pill");

    const shellCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-shell.css"),
      "utf8",
    );
    const viewsCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-views.css"),
      "utf8",
    );
    const tokensCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-tokens.css"),
      "utf8",
    );
    expect(tokensCss).toContain("--chr-dock-pad: 0px;");
    expect(tokensCss).toMatch(
      /\[data-mini-dock="true"\][\s\S]*?--chr-dock-pad\s*:\s*88px/,
    );
    expect(viewsCss).toContain("var(--chr-dock-pad, 0px)");

    // R2.2: Mobile Map không còn hộp trắng 2 dòng ở top; chỉ có thủy ấn 1 dòng gọn + 2 nhãn Biển Đông
    const MobileStage = MobileImmersiveStage as React.ComponentType<
      Omit<MobileImmersiveStageProps, "children"> & { readonly children?: React.ReactNode }
    >;
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);
    const mobileMapHtml = renderToStaticMarkup(
      React.createElement(
        MobileStage,
        {
          theme: "day",
          inDesktopFrame: true,
          onExitMobileImmersive: () => {},
        },
        React.createElement(
          React.Fragment,
          null,
          React.createElement(ChronicleMapStage, {
            theme: "day",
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
            theme: "day",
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
    expect(mobileMapHtml).toContain("chr-sovereignty-plaque is-mobile");
    expect(mobileMapHtml).toContain("Hoàng Sa ·");
    expect(mobileMapHtml).toContain("Trường Sa (Việt Nam)");
    expect(mobileMapHtml).toContain("Chạm vào một địa danh bất kỳ để đọc thử");

    // Kiểm tra CSS mobile sovereignty plaque không đặt ở top đè Hà Nội (dùng bottom & nền trong suốt)
    const mapCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-map.css"),
      "utf8",
    );
    const mobileDeviceSovRule =
      /\.chr-mobile-device\s+\.chr-sovereignty-plaque\s*\{([^}]*)\}/.exec(viewsCss)?.[1] ?? "";
    expect(mobileDeviceSovRule).toContain("top: auto");
    expect(mobileDeviceSovRule).toContain("bottom:");
    expect(mobileDeviceSovRule).toContain("background: transparent");
    const mobileStageSovRule =
      /\.chr-atlas-stage\.is-mobile\s+\.chr-sovereignty-plaque\s*\{([^}]*)\}/.exec(mapCss)?.[1] ??
      "";
    expect(mobileStageSovRule).toContain("top: auto");
    expect(mobileStageSovRule).toContain("background: transparent");

    // R2.3: ChronicleMapStage chạy syncViewportVignettes(map) trước vòng lặp va chạm cityMarkersRef / landmarkMarkersRef
    const mapStageSrc = readFileSync(
      path.join(WEB_ROOT, "src/components/chronicle/ChronicleMapStage.tsx"),
      "utf8",
    );
    const vignetteCallIdx = mapStageSrc.indexOf("const vignetteHitboxes = syncViewportVignettes(map)");
    const cityLoopIdx = mapStageSrc.indexOf("for (const rec of cityMarkersRef.current)");
    const landmarkLoopIdx = mapStageSrc.indexOf("for (const rec of landmarkMarkersRef.current)");
    expect(vignetteCallIdx).toBeGreaterThan(-1);
    expect(cityLoopIdx).toBeGreaterThan(vignetteCallIdx);
    expect(landmarkLoopIdx).toBeGreaterThan(vignetteCallIdx);

    // R2.4: Gazetteer province strip có flex-shrink: 0 & flex-wrap: nowrap
    const ritualsCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-rituals.css"),
      "utf8",
    );
    const stripRule =
      /\.chr-gazetteer__province-strip\s*\{([^}]*)\}/.exec(ritualsCss)?.[1] ?? "";
    expect(stripRule).toContain("flex-shrink: 0");
    expect(stripRule).toContain("flex-wrap: nowrap");
    expect(stripRule).toContain("overflow-x: auto");

    const gazetteerHtml = renderToStaticMarkup(
      React.createElement(ProvinceGazetteerDrawer, {
        open: true,
        provinceCode: "01",
        theme: "day",
        stories: CURATED_CHRONICLE_STORIES,
        passport: null,
        onClose: () => {},
        onSelectProvinceCode: () => {},
        onFlyToLandmark: () => {},
        onSelectStory: () => {},
      }),
    );
    expect(gazetteerHtml).toContain("chr-gazetteer__province-strip");

    // R2.5: Quest wallet bố cục 2 tầng (tầng trên 1 dòng không gãy, tầng dưới progress bar + mô tả)
    const questsHtml = renderToStaticMarkup(
      React.createElement(Passport34View, {
        theme: "day",
        segment: "quests",
        onChangeSegment: () => {},
        stories: CURATED_CHRONICLE_STORIES,
        wallet: { dom_lua_balance: 180, dom_lua_cap: 300 },
        passport: null,
        trails,
        streakDays: 3,
        questsData: null,
        claimingQuestCode: null,
        onClaimQuest: () => {},
        onSelectStory: () => {},
        onSelectProvince: () => {},
        onGoToMap: () => {},
      }),
    );
    expect(questsHtml).toContain("chr-pp-wallet-top");
    expect(questsHtml).toContain("chr-pp-wallet-meter");
    expect(questsHtml).toContain("180");
    expect(questsHtml).toContain("/ 300 Đốm Lửa");
    expect(questsHtml).not.toContain("20đ Đốm Lửa");
  });

  it("R3.1–R3.5: DESIGN_RULES.md mục E, MorphIcon (2 lớp + reduced-motion), EdgeFade, Artifact Bento 4 chất liệu, Passport 3 ấn xòe quạt, Feed Editorial Cover Card", () => {
    // R3.1: docs/DESIGN_RULES.md có mục E (TD-69) & tokens CSS có 3 tầng bóng ấm + bo góc đồng tâm
    const designRules = readFileSync(path.join(REPO_ROOT, "docs/DESIGN_RULES.md"), "utf8");
    expect(designRules).toContain("## E. Hệ thống Chiều sâu & Xúc giác (TD-69)");

    const tokensCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-tokens.css"),
      "utf8",
    );
    expect(tokensCss).toContain("--chr-shadow-low:");
    expect(tokensCss).toContain("--chr-shadow-med:");
    expect(tokensCss).toContain("--chr-shadow-high:");
    expect(tokensCss).toContain("--chr-radius-outer: 28px");
    expect(tokensCss).toContain("--chr-radius-card: 20px");
    expect(tokensCss).toContain("--chr-radius-inner: 14px");
    expect(tokensCss).toContain("--chr-radius-badge: 10px");
    expect(tokensCss).toContain("@media (prefers-reduced-motion: reduce)");

    // R3.2: MorphIcon 2 lớp SVG (regular + solid) trên 5 tab, Play/Pause & 3 cảm xúc
    const morphHtml = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        React.createElement(MorphIcon, {
          active: true,
          regular: React.createElement("svg"),
          solid: React.createElement("svg"),
        }),
        React.createElement(MorphTabGlyph, { tab: "map", active: true }),
        React.createElement(MorphPlayPauseIcon, { playing: true }),
        React.createElement(MorphReactionIcon, { type: "CAPTIVATING", active: false }),
        React.createElement(MorphReactionIcon, { type: "NOSTALGIC", active: true }),
        React.createElement(MorphReactionIcon, { type: "CHILLING", active: false }),
      ),
    );
    expect(morphHtml).toContain("chr-morph-icon__layer is-regular");
    expect(morphHtml).toContain("chr-morph-icon__layer is-solid");
    expect(morphHtml).toContain('data-active="true"');
    expect(morphHtml).toContain('data-active="false"');

    // R3.3: EdgeFade mask-image xử lý đúng atStart / atEnd
    expect(buildEdgeFadeMask(true, true)).toBeUndefined();
    expect(buildEdgeFadeMask(true, false)).toBe(
      "linear-gradient(to right, #000 0px, #000 calc(100% - 20px), transparent)",
    );
    expect(buildEdgeFadeMask(false, true)).toBe(
      "linear-gradient(to right, transparent, #000 20px, #000 100%)",
    );
    expect(buildEdgeFadeMask(false, false)).toBe(
      "linear-gradient(to right, transparent, #000 20px, #000 calc(100% - 20px), transparent)",
    );

    // R3.4a: ArtifactCabinetWeb ánh xạ đủ 4 chất liệu di sản Việt
    const trails = buildLanternTrails(CURATED_CHRONICLE_STORIES);
    const artifactsHtml = renderToStaticMarkup(
      React.createElement(ArtifactCabinetWeb, {
        theme: "day",
        stories: CURATED_CHRONICLE_STORIES,
        passport: null,
        trails,
        streakDays: 3,
      }),
    );
    expect(artifactsHtml).toContain("chr-artifact-bento-item is-wide");
    expect(artifactsHtml).toContain('data-material="son-mai"');
    expect(artifactsHtml).toContain('data-material="dong-hun"');
    expect(artifactsHtml).toContain('data-material="gom-men-ngoc"');
    expect(artifactsHtml).toContain('data-material="giay-do"');
    expect(artifactsHtml).toContain("Sơn mài son trầm");
    expect(artifactsHtml).toContain("Đồng hun");
    expect(artifactsHtml).toContain("Gốm men ngọc");
    expect(artifactsHtml).toContain("Giấy Dó ngà");
    expect(ARTIFACT_CATALOG).toHaveLength(12);

    // R3.4b: Passport34View có cụm 3 ấn triện xòe quạt
    const passportHtml = renderToStaticMarkup(
      React.createElement(Passport34View, {
        theme: "day",
        segment: "passport",
        onChangeSegment: () => {},
        stories: CURATED_CHRONICLE_STORIES,
        wallet: { dom_lua_balance: 180, dom_lua_cap: 300 },
        passport: {
          visited: 2,
          total: 34,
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
      }),
    );
    expect(passportHtml).toContain("chr-pp-seal-fan");
    expect(passportHtml).toContain('data-slot="0"');
    expect(passportHtml).toContain('data-slot="1"');
    expect(passportHtml).toContain('data-slot="2"');

    // R3.4c: ChronicleFeedView render Editorial Cover Card kèm SVG motif opacity 0.08 (0 <img>, 0 .webp)
    const feedHtml = renderToStaticMarkup(
      React.createElement(ChronicleFeedView, {
        theme: "day",
        stories: CURATED_CHRONICLE_STORIES,
        loading: false,
        selectedStoryId: null,
        activeProvinceCode: "ALL",
        focusCoords: { lat: 21.0285, lng: 105.8542 },
        onSelectStory: () => {},
        onSelectProvince: () => {},
      }),
    );
    expect(feedHtml).toContain("chr-ed-hero");
    expect(feedHtml).toContain("chr-ed-hero-motif");
    expect(feedHtml).not.toMatch(/<img\b|\.webp\b/i);

    const viewsCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-views.css"),
      "utf8",
    );
    const motifRule = /\.chr-ed-hero-motif\s*\{([^}]*)\}/.exec(viewsCss)?.[1] ?? "";
    expect(motifRule).toContain("opacity: 0.08");

    // R3.5: Vân Giấy Dó 0.03 (trực tiếp trên chronicle-tokens.css .chr-root[data-theme="day"]::before) & ánh sáng đèn lồng quanh con dấu sáp
    const readerCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-reader.css"),
      "utf8",
    );
    const dayGrainRule =
      /\.chr-root\[data-theme="day"\]::before\s*\{([^}]*)\}/.exec(tokensCss)?.[1] ?? "";
    expect(dayGrainRule).toContain("opacity: 0.03");
    expect(dayGrainRule).toContain("feTurbulence");
    expect(readerCss).toMatch(/radial-gradient\(/);
  });

  it("Hồi quy Challenger Bug-1 & Gate 1 Visual #1/#2: useEdgeFadeScroll mount trễ, LandingStickyShowcase circle fill=none & MiniDock fade mask không cắt ...", () => {
    // [Challenger Bug-1]: useEdgeFadeScroll dùng callback ref + MutationObserver + ResizeObserver
    const edgeFadeSrc = readFileSync(
      path.join(WEB_ROOT, "src/components/chronicle/useEdgeFadeScroll.ts"),
      "utf8",
    );
    expect(edgeFadeSrc).toContain("RefCallback");
    expect(edgeFadeSrc).toContain("MutationObserver");
    expect(edgeFadeSrc).toContain("ResizeObserver");

    // [Gate 1 Visual #1]: Vòng tròn nét đứt trên bản đồ Thẻ 1 Landing phải có fill="none"
    const stickySrc = readFileSync(
      path.join(WEB_ROOT, "src/components/landing/LandingStickyShowcase.tsx"),
      "utf8",
    );
    const dashedRingMatch = /<circle[\s\S]*?strokeDasharray="3 5"[\s\S]*?\/>/.exec(stickySrc);
    expect(dashedRingMatch?.[0] ?? "").toContain('fill="none"');

    // [Gate 1 Visual #2]: MiniDock Mobile dùng overflow: hidden + min-width: 0 + mask-image mờ mép phải, không text-overflow: ellipsis
    const shellCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-shell.css"),
      "utf8",
    );
    const viewsCss = readFileSync(
      path.join(WEB_ROOT, "src/app/demo/chronicle/chronicle-views.css"),
      "utf8",
    );
    const miniOpenRule = /\.nk-radio-mini-open\s*\{([^}]*)\}/.exec(shellCss)?.[1] ?? "";
    const miniTextRule = /\.nk-radio-mini-text\s*\{([^}]*)\}/.exec(shellCss)?.[1] ?? "";
    const miniStrongRule = /\.nk-radio-mini-text\s+strong\s*\{([^}]*)\}/.exec(shellCss)?.[1] ?? "";
    const mobileMiniOpenRule =
      /\.chr-root\[data-mobile="true"\]\s+\.nk-radio-mini-open\s*\{([^}]*)\}/.exec(
        viewsCss,
      )?.[1] ?? "";

    expect(miniOpenRule).toContain("min-width: 0");
    expect(miniOpenRule).toContain("overflow: hidden");
    expect(miniTextRule).toContain("min-width: 0");
    expect(miniTextRule).toContain("overflow: hidden");
    expect(miniStrongRule).toContain("overflow: hidden");
    expect(miniStrongRule).toContain("mask-image:");
    expect(miniStrongRule).not.toContain("text-overflow: ellipsis");
    expect(mobileMiniOpenRule).toContain("min-width: 0");
    expect(mobileMiniOpenRule).toContain("overflow: hidden");
  });

  it("R4.1–R4.4 Landing /: mặc định Giấy Dó, chuyển Đêm Phố Cổ, 0 Quỷ Thoại/Liêu Trai, đủ 3 trụ cột, 5 giọng kể, overflow-x: clip, hợp đồng SEO & pháp lý", () => {
    const html = renderToStaticMarkup(React.createElement(LandingPage));

    // Mặc định data-theme="day", có nút đổi sang Đêm Phố Cổ
    expect(html).toContain('data-theme="day"');
    expect(html).toContain("Đêm Phố Cổ");
    expect(html).toMatch(/<main[^>]*\bid="main-content"/);
    expect(html).toContain('href="/demo"');

    // Không còn nội dung "Quỷ Thoại" / "Liêu Trai"
    expect(html).not.toMatch(/Quỷ Thoại|Liêu Trai|Sương Ma Trơi|Kể Chuyện Ma/i);

    // Đủ 3 mảng trụ cột & 5 giọng kể từ STORY_NARRATOR_VOICES
    expect(html).toContain("Văn hóa – Lịch sử");
    expect(html).toContain("Chuyện phố phường");
    expect(html).toContain("Truyền thuyết – Bí ẩn");
    expect(LANDING_VOICE_TRACKS.map((v) => v.voiceId)).toEqual(
      STORY_NARRATOR_VOICES.map((v) => v.id),
    );
    for (const voice of STORY_NARRATOR_VOICES) {
      expect(html).toContain(voice.label);
    }

    // Đủ 34 tỉnh/thành, Hoàng Sa & Trường Sa, và các liên kết pháp lý hợp lệ
    expect(html).toContain("34 tỉnh/thành");
    expect(html).toContain("Hoàng Sa");
    expect(html).toContain("Trường Sa");
    expect(html).toContain("/phap-ly/chinh-sach-quyen-rieng-tu");
    expect(html).toContain("/phap-ly/dieu-khoan-su-dung");
    expect(html).toContain("/phap-ly/quy-tac-cong-dong");
    expect(html).toContain("/gioi-thieu");
    expect(html).toContain("/lien-he-khan");
    expect(html).toContain("/xoa-tai-khoan");

    // Sạch chuỗi cấm Phase 1A & 20đ Đốm Lửa
    expect(html).not.toContain("20đ Đốm Lửa");
    expect(html).not.toMatch(/Xu Vàng|Ngọc Kể|\bVIP\b|63\s*tỉnh|quận\/huyện/i);

    // landing.css dùng overflow-x: clip (không overflow: hidden phá sticky) & giữ Giấy Dó #F6F1E7
    const landingCss = readFileSync(path.join(WEB_ROOT, "src/app/landing.css"), "utf8");
    const rootRule = /\.nk-land-root,\s*\.nk-land-root\[data-theme="day"\]\s*\{([^}]*)\}/.exec(
      landingCss,
    )?.[1] ?? "";
    expect(rootRule.toLowerCase()).toContain("--nk-bg: #f6f1e7;");
    expect(rootRule).toContain("overflow-x: clip;");
    expect(rootRule).not.toMatch(/overflow(?:-x)?\s*:\s*hidden/);
    expect(landingCss).toContain("position: sticky");
    expect(landingCss).toContain("perspective: 1600px");
  });
});
