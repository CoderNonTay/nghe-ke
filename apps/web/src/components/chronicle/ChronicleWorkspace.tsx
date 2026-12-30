"use client";

import type {
  AntiqueMapArtStyle,
  ArtifactId,
  AuthResult,
  CommentItem,
  CommentZone,
  CreateStoryInput,
  DailyQuestsResponse,
  FeedStory,
  MapLayerVisibility,
  MapProvinceCluster,
  PassportResponse,
  PostcardArchiveItem,
  ReactionType,
  ScanNearbyResponse,
  StoryCategory,
  StoryFull,
  StoryPreview,
  VietnamFamousPlaceEntry,
  WalletBalance,
  WalletLedgerEntry,
} from "@nghe-ke/shared";
import {
  BUSINESS_RULES,
  computeCanonicalPassportSummary,
  computeFogLightingState,
  DEFAULT_ANTIQUE_MAP_ART_STYLE,
  DEFAULT_MAP_LAYER_VISIBILITY,
  getVietnamCanhInfo,
  isAntiqueMapArtStyle,
  VIETNAM_PROVINCES,
} from "@nghe-ke/shared";
// biome-ignore lint/correctness/noUnusedImports: Vitest dùng classic JSX transform cần React ở runtime
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CloseIcon, MapPinIcon } from "../demo/DemoIcons";
import {
  claimDailyQuest,
  DemoApiError,
  fetchAllTrendingFeedStories,
  fetchDailyQuests,
  fetchMapClusters,
  fetchMyPassport,
  fetchStoryComments,
  fetchStoryFull,
  fetchStoryPreview,
  fetchWalletBalance,
  fetchWalletLedger,
  generateIdempotencyKey,
  getOrCreateDemoSession,
  postStoryComment,
  removeStoryReaction,
  resolveDemoApiBaseUrl,
  scanNearbyStories,
  setStoryReaction,
  submitNewStory,
  toggleStoryBookmark,
  unlockStoryGps,
  unlockStoryRemote,
} from "../demo/demo-api";
import {
  type DemoHotspot,
  formatProvinceDisplay,
  type NarratorVoiceId,
  normalizeVietnameseSearch,
  PROVINCE_BY_CODE,
} from "../demo/demo-data";
import { isWithinVietnam, resolveNearestPlaceLabel } from "../demo/map/camera";
import { LT_AUDIO_ENABLED } from "../demo/motion/lt-motion";
import {
  type ActiveTrackState,
  RadioMiniDock,
  RadioPlaylistPanel,
  type RadioStudioTab,
} from "../demo/RadioAudioPlayer";
import { ChronicleComposeView } from "./ChronicleComposeView";
import { ChronicleFeedView } from "./ChronicleFeedView";
import { ChronicleMapStage } from "./ChronicleMapStage";
import { ChronicleProfileView } from "./ChronicleProfileView";
import { ChronicleReaderStage } from "./ChronicleReaderStage";
import { ChronicleSearchModal } from "./ChronicleSearchModal";
import { ChronicleTopBar } from "./ChronicleTopBar";
import { CHRONICLE_DEFAULT_PRESET, CHRONICLE_FOCUS_ZOOM, CHRONICLE_OVERVIEW_ZOOM } from "./data/camera";
import { CURATED_CHRONICLE_STORIES, CURATED_PROVINCE_CLUSTERS } from "./data/curated-fallback";
import { buildLanternTrails } from "./data/lantern-trails";
import { MemoryPostcardModal } from "./MemoryPostcardModal";
import {
  MobileImmersiveStage,
  MobileMapHud,
  type MobileSheetDetent,
  MobileTabBar,
} from "./MobileImmersiveStage";
import { NightOracleModal } from "./NightOracleModal";
import { Passport34View } from "./Passport34View";
import { ProvinceGazetteerDrawer } from "./ProvinceGazetteerDrawer";
import { StoryDiscoveryDock } from "./StoryDiscoveryDock";
import type {
  ChronicleTab,
  ChronicleToast,
  DailyCheckinState,
  DemoTheme,
  MapFlyTarget,
  MapFocus,
  PassportSegment,
  PostcardPayload,
  StoryDistanceRow,
} from "./types";

const TOAST_VISIBLE_MS = 4600;
const TOAST_EXIT_MS = 320;
const FEATURED_MYSTERY_RADIUS_KM = 5;

const DEFAULT_MAP_FOCUS: MapFocus = {
  source: "preset",
  label: CHRONICLE_DEFAULT_PRESET.focusLabel,
  lat: CHRONICLE_DEFAULT_PRESET.lat,
  lng: CHRONICLE_DEFAULT_PRESET.lng,
};

export interface TravelerIdentity {
  readonly displayName: string;
  readonly username: string;
}

export function formatTravelerIdentity(
  user?: { readonly display_name?: string | null; readonly username?: string | null } | null,
): TravelerIdentity {
  const rawName = user?.display_name?.trim() ?? "";
  const rawHandle = user?.username?.trim() ?? "";
  const isDemoAccount =
    !user ||
    !rawName ||
    !rawHandle ||
    rawHandle.toLowerCase() === "reviewer" ||
    /demo|reviewer/i.test(rawName) ||
    /demo|reviewer/i.test(rawHandle);
  if (isDemoAccount) {
    return {
      displayName: "Lữ Khách Phố Cổ",
      username: "lu_khach_viet",
    };
  }
  return {
    displayName: rawName,
    username: rawHandle,
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function friendlyApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof DemoApiError) {
    if (err.code === "NETWORK_ERROR") {
      return "Đang hiển thị kho truyện nội bộ (máy chủ tạm ngoại tuyến).";
    }
    if (err.message && !/HTTP \d+|reviewer@|cổng 4000|FUZZY_ZONE|máy chủ LAN/i.test(err.message)) {
      return err.message;
    }
  }
  return fallback;
}

function buildPreviewFromFeedStory(story: FeedStory): StoryPreview {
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
      unlock_state: story.viewer.unlock_state,
      unlock_method: null,
      stamp_label: null,
      my_reaction: story.viewer.my_reaction,
      bookmarked: story.viewer.bookmarked,
    },
    unlock_options: {
      dom_lua_price: BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA,
    },
  };
}

export function ChronicleWorkspace() {
  const [theme, setTheme] = useState<DemoTheme>("day");
  const [mapArtStyle, setMapArtStyle] = useState<AntiqueMapArtStyle>(DEFAULT_ANTIQUE_MAP_ART_STYLE);
  const [activeTab, setActiveTab] = useState<ChronicleTab>("map");
  const [passportSegment, setPassportSegment] = useState<PassportSegment>("passport");

  // Map craft controls (TD-60: default 2D antique illustrated 0°, still toggleable to 3D 40°)
  const [pitchEnabled, setPitchEnabled] = useState(false);
  const [lightPoolsEnabled, setLightPoolsEnabled] = useState(true);
  const [reducedMotionPreview, setReducedMotionPreview] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);

  // Viewport & Mobile 100% Immersive Mode (390×844)
  const [isNarrowViewport, setIsNarrowViewport] = useState(false);
  const [mobileImmersiveMode, setMobileImmersiveMode] = useState(false);
  const isMobileLayout = isNarrowViewport || mobileImmersiveMode;

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [sheetDetent, setSheetDetent] = useState<MobileSheetDetent>("collapsed");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mapHintDismissed, setMapHintDismissed] = useState(false);

  // Signature features & multi-layer state
  const [activeTrailId, setActiveTrailId] = useState<string | null>(null);
  const [oracleOpen, setOracleOpen] = useState(false);
  const [postcardPayload, setPostcardPayload] = useState<PostcardPayload | null>(null);
  const [mapLayers, setMapLayers] = useState<MapLayerVisibility>(DEFAULT_MAP_LAYER_VISIBILITY);
  const [gazetteerProvinceCode, setGazetteerProvinceCode] = useState<string | null>(null);
  const [selectedArtifactId, setSelectedArtifactId] = useState<ArtifactId | null>(null);
  const [postcardArchive, setPostcardArchive] = useState<PostcardArchiveItem[]>([]);

  // API & curated fallback state
  const [auth, setAuth] = useState<AuthResult | null>(null);
  const [stories, setStories] = useState<FeedStory[]>(() => [...CURATED_CHRONICLE_STORIES]);
  const [provinceClusters, setProvinceClusters] = useState<MapProvinceCluster[]>(
    () => [...CURATED_PROVINCE_CLUSTERS],
  );
  const [loadingFeed, setLoadingFeed] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState<StoryCategory | "ALL">("ALL");
  const [provinceFilter, setProvinceFilter] = useState<string>("ALL");
  const [mapFocus, setMapFocus] = useState<MapFocus>(DEFAULT_MAP_FOCUS);
  const [visibleStoryIds, setVisibleStoryIds] = useState<readonly string[] | null>(null);
  const [flyTarget, setFlyTarget] = useState<MapFlyTarget | null>(null);
  const flySeqRef = useRef(1);

  const [hoveredStoryId, setHoveredStoryId] = useState<string | null>(null);
  const [selectedStoryId, setSelectedStoryId] = useState<string | null>(null);
  const [readerOpen, setReaderOpen] = useState(false);

  // Audio playback state (Server-Streamed + MiniDock handoff)
  const [selectedVoiceId, setSelectedVoiceId] = useState<NarratorVoiceId>("bac-nam");
  const [radioOpen, setRadioOpen] = useState(false);
  const [radioTab, setRadioTab] = useState<RadioStudioTab>("horror");
  const [activeAudioTrack, setActiveAudioTrack] = useState<ActiveTrackState | null>(null);
  const [audioActivated, setAudioActivated] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const audioResumeSecRef = useRef<number>(0);
  const handleAudioProgressTime = useCallback((sec: number) => {
    audioResumeSecRef.current = sec;
  }, []);

  const [preview, setPreview] = useState<StoryPreview | null>(null);
  const [fullStory, setFullStory] = useState<StoryFull | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingFull, setLoadingFull] = useState(false);
  const [unlockBusy, setUnlockBusy] = useState<"remote" | "gps" | null>(null);
  const [unlockFeedback, setUnlockFeedback] = useState<{
    kind: "info" | "error";
    text: string;
  } | null>(null);

  const [commentZone, setCommentZone] = useState<CommentZone>("spoiler");
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  const [softGpsPromptMode, setSoftGpsPromptMode] = useState<"locate" | "scan" | null>(null);
  const [hasResolvedGpsChoice, setHasResolvedGpsChoice] = useState(false);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanNearbyResponse | null>(null);
  const [scanAnchorLabel, setScanAnchorLabel] = useState<string | null>(null);
  const [scanNotice, setScanNotice] = useState<string | null>(null);

  const [wallet, setWallet] = useState<WalletBalance | null>({
    dom_lua_balance: 180,
    dom_lua_cap: BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
  });
  const [ledger, setLedger] = useState<WalletLedgerEntry[]>([]);
  const [passport, setPassport] = useState<PassportResponse | null>(() => ({
    visited: 2,
    total: 34,
    provinces: VIETNAM_PROVINCES.map((p) => ({
      province_code: p.code,
      name: p.name,
      stamped: p.code === "01" || p.code === "48",
      count: p.code === "01" || p.code === "48" ? 1 : 0,
      first_stamped_at: p.code === "01" ? "2026-12-20T14:00:00.000Z" : null,
    })),
  }));
  const [questsData, setQuestsData] = useState<DailyQuestsResponse | null>(null);
  const [claimingQuestCode, setClaimingQuestCode] = useState<string | null>(null);

  const [toasts, setToasts] = useState<ChronicleToast[]>([]);
  const toastSeqRef = useRef(1);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const paramStyle = params.get("style");
    if (isAntiqueMapArtStyle(paramStyle)) {
      setMapArtStyle(paramStyle);
    }
    const paramTheme = params.get("theme");
    if (paramTheme === "day" || paramTheme === "night") {
      setTheme(paramTheme);
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(max-width: 767px)");
    const sync = () => setIsNarrowViewport(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setSystemReducedMotion(mql.matches);
    sync();
    mql.addEventListener("change", sync);
    return () => mql.removeEventListener("change", sync);
  }, []);

  const scheduleMapResize = useCallback(() => {
    if (typeof window === "undefined") return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event("resize"));
      });
    });
  }, []);

  const handleToggleDockCollapsed = useCallback(() => {
    setDockCollapsed((prev) => !prev);
    scheduleMapResize();
  }, [scheduleMapResize]);

  const handleToggleMobileImmersive = useCallback(() => {
    setMobileImmersiveMode((prev) => !prev);
    scheduleMapResize();
  }, [scheduleMapResize]);

  const pushToast = useCallback((text: string, kind: ChronicleToast["kind"] = "gold") => {
    const id = toastSeqRef.current++;
    setToasts((prev) => [...prev.slice(-1), { id, kind, text, leaving: false }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    }, TOAST_VISIBLE_MS);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, TOAST_VISIBLE_MS + TOAST_EXIT_MS);
  }, []);

  const flyMapTo = useCallback((lat: number, lng: number, zoom: number) => {
    flySeqRef.current += 1;
    setFlyTarget({ lat, lng, zoom, seq: flySeqRef.current });
  }, []);

  const flyMapOverview = useCallback(() => {
    flySeqRef.current += 1;
    setFlyTarget({
      lat: 15.8,
      lng: 108.6,
      zoom: CHRONICLE_OVERVIEW_ZOOM,
      seq: flySeqRef.current,
      overview: true,
    });
  }, []);

  const refreshAccountData = useCallback(async (token: string) => {
    try {
      const [walletRes, passportRes, ledgerRes, questsRes] = await Promise.all([
        fetchWalletBalance(token),
        fetchMyPassport(token),
        fetchWalletLedger(token),
        fetchDailyQuests(token),
      ]);
      setWallet(walletRes);
      setPassport(passportRes);
      setLedger(ledgerRes.items);
      // Phase 1A (AGENTS.md #6): filter out REWARDED_AD
      setQuestsData({
        ...questsRes,
        quests: questsRes.quests.filter((q) => q.code !== "REWARDED_AD"),
      });
    } catch {
      // Keep local fallback if offline
    }
  }, []);

  const loadCatalog = useCallback(async (token: string | null) => {
    setLoadingFeed(true);
    try {
      const [feedStories, clustersRes] = await Promise.all([
        fetchAllTrendingFeedStories(token),
        fetchMapClusters({ bbox: "102,8,116,24", zoom: 5 }, token),
      ]);
      if (feedStories.length > 0) {
        setStories(feedStories);
      }
      if (clustersRes.mode === "province" && clustersRes.clusters.length > 0) {
        setProvinceClusters(clustersRes.clusters);
      }
    } catch {
      // Retain curated stories cleanly when backend is offline
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  const signInAndBootstrap = useCallback(
    async (forceRefresh = false) => {
      let token: string | null = null;
      try {
        const session = await getOrCreateDemoSession({ forceRefresh });
        setAuth(session);
        setWallet(session.user.wallet);
        token = session.access_token;
      } catch {
        // Offline showcase continues seamlessly with curated stories
      }
      await loadCatalog(token);
      if (token) {
        void refreshAccountData(token);
      }
    },
    [loadCatalog, refreshAccountData],
  );

  useEffect(() => {
    void signInAndBootstrap();
  }, [signInAndBootstrap]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.key !== "Escape") return;
      if (searchOpen) setSearchOpen(false);
      else if (gazetteerProvinceCode !== null) setGazetteerProvinceCode(null);
      else if (postcardPayload !== null) setPostcardPayload(null);
      else if (oracleOpen) setOracleOpen(false);
      else if (softGpsPromptMode !== null) setSoftGpsPromptMode(null);
      else if (scanResult) setScanResult(null);
      else if (readerOpen) setReaderOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    searchOpen,
    gazetteerProvinceCode,
    postcardPayload,
    oracleOpen,
    softGpsPromptMode,
    scanResult,
    readerOpen,
  ]);

  const unlockedStoryIds = useMemo(
    () => new Set(stories.filter((s) => s.viewer.unlock_state !== "LOCKED").map((s) => s.id)),
    [stories],
  );

  const trails = useMemo(
    () => buildLanternTrails(stories, unlockedStoryIds),
    [stories, unlockedStoryIds],
  );

  const activeTrail = useMemo(
    () => (activeTrailId ? (trails.find((t) => t.id === activeTrailId) ?? null) : null),
    [trails, activeTrailId],
  );

  const fogLighting = useMemo(
    () => computeFogLightingState(stories, unlockedStoryIds, passport?.provinces ?? []),
    [stories, unlockedStoryIds, passport?.provinces],
  );

  const passportSummary = useMemo(
    () =>
      computeCanonicalPassportSummary({
        stories,
        unlockedStoryIds,
        passportEntries: passport?.provinces ?? [],
      }),
    [stories, unlockedStoryIds, passport?.provinces],
  );

  const filteredStories = useMemo(() => {
    return stories.filter((story) => {
      if (categoryFilter !== "ALL" && story.category !== categoryFilter) return false;
      if (provinceFilter !== "ALL" && story.province_code !== provinceFilter) return false;
      return true;
    });
  }, [stories, categoryFilter, provinceFilter]);

  const activeProvinceInfo = useMemo(
    () => (provinceFilter !== "ALL" ? (PROVINCE_BY_CODE.get(provinceFilter) ?? null) : null),
    [provinceFilter],
  );

  const selectedFeedStory = useMemo(
    () => stories.find((s) => s.id === selectedStoryId) ?? null,
    [stories, selectedStoryId],
  );

  const unlockedCount = useMemo(
    () => stories.filter((s) => s.viewer.unlock_state !== "LOCKED" || s.viewer.bookmarked).length,
    [stories],
  );

  const nearbyRows = useMemo<readonly StoryDistanceRow[]>(() => {
    const visibleSet = visibleStoryIds ? new Set(visibleStoryIds) : null;
    const pool = visibleSet
      ? filteredStories.filter((s) => visibleSet.has(s.id))
      : filteredStories;
    const effective = pool.length > 0 ? pool : filteredStories;
    return effective
      .map((story) => ({
        story,
        distanceKm: haversineKm(mapFocus.lat, mapFocus.lng, story.lat, story.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [filteredStories, visibleStoryIds, mapFocus]);

  const featuredRow = useMemo<StoryDistanceRow | null>(() => {
    if (selectedFeedStory) {
      return {
        story: selectedFeedStory,
        distanceKm: haversineKm(
          mapFocus.lat,
          mapFocus.lng,
          selectedFeedStory.lat,
          selectedFeedStory.lng,
        ),
      };
    }
    const nearbyMystery = nearbyRows.find(
      (row) =>
        row.story.category === "LEGEND_MYSTERY" && row.distanceKm <= FEATURED_MYSTERY_RADIUS_KM,
    );
    return nearbyMystery ?? nearbyRows[0] ?? null;
  }, [selectedFeedStory, nearbyRows, mapFocus]);

  const nearbyNextStories = useMemo<readonly StoryDistanceRow[]>(() => {
    const anchor = selectedFeedStory ?? { lat: mapFocus.lat, lng: mapFocus.lng };
    return stories
      .filter((s) => s.id !== selectedStoryId)
      .map((story) => ({
        story,
        distanceKm: haversineKm(anchor.lat, anchor.lng, story.lat, story.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 3);
  }, [stories, selectedFeedStory, selectedStoryId, mapFocus]);

  const loadComments = useCallback(
    async (storyId: string, zone: CommentZone, token: string | null) => {
      setLoadingComments(true);
      try {
        const page = await fetchStoryComments(storyId, zone, token);
        setComments(page.items);
      } catch {
        setComments([]);
      } finally {
        setLoadingComments(false);
      }
    },
    [],
  );

  const openStory = useCallback(
    async (story: FeedStory, fly = true) => {
      setSelectedStoryId(story.id);
      setReaderOpen(true);
      setSearchOpen(false);
      setUnlockFeedback(null);
      setFullStory(null);
      setComments([]);

      if (fly) {
        flyMapTo(story.lat, story.lng, 12.6);
      }

      const token = auth?.access_token ?? null;
      setLoadingPreview(true);
      try {
        if (!token) {
          setPreview(buildPreviewFromFeedStory(story));
          return;
        }
        const previewData = await fetchStoryPreview(story.slug, token);
        setPreview(previewData);

        const isAlreadyUnlocked =
          previewData.viewer.unlock_state === "UNLOCKED" ||
          previewData.viewer.unlock_state === "OWN";

        if (isAlreadyUnlocked) {
          setLoadingFull(true);
          try {
            const fullData = await fetchStoryFull(previewData.id, token);
            setFullStory(fullData);
            setCommentZone("spoiler");
            void loadComments(previewData.id, "spoiler", token);
          } finally {
            setLoadingFull(false);
          }
        }
      } catch {
        setPreview(buildPreviewFromFeedStory(story));
      } finally {
        setLoadingPreview(false);
      }
    },
    [auth, flyMapTo, loadComments],
  );

  const handleChangeCommentZone = useCallback(
    (nextZone: CommentZone) => {
      setCommentZone(nextZone);
      if (preview && auth) {
        void loadComments(preview.id, nextZone, auth.access_token);
      }
    },
    [preview, auth, loadComments],
  );

  const handleUnlockRemote = useCallback(
    async (storyId: string) => {
      if (!auth) {
        setUnlockFeedback({
          kind: "info",
          text: "Hãy kết nối để mở khóa trọn vẹn câu chuyện và ghi nhận Đốm Lửa.",
        });
        return;
      }
      setUnlockBusy("remote");
      setUnlockFeedback(null);
      try {
        const unlockRes = await unlockStoryRemote(storyId, auth.access_token);
        const [freshFull, freshPreview] = await Promise.all([
          fetchStoryFull(storyId, auth.access_token),
          fetchStoryPreview(preview?.slug ?? storyId, auth.access_token),
        ]);
        setFullStory(freshFull);
        setPreview(freshPreview);
        setWallet((prev) => ({
          dom_lua_balance: unlockRes.balance,
          dom_lua_cap: prev?.dom_lua_cap ?? BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
        }));
        setStories((prev) =>
          prev.map((s) =>
            s.id === storyId ? { ...s, viewer: { ...s.viewer, unlock_state: "UNLOCKED" } } : s,
          ),
        );
        setCommentZone("spoiler");
        void loadComments(storyId, "spoiler", auth.access_token);
        void refreshAccountData(auth.access_token);
        pushToast(
          unlockRes.already_unlocked
            ? "Câu chuyện này đã mở khóa sẵn cho bạn."
            : `Đã dùng ${BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa để khai ấn câu chuyện.`,
          "gold",
        );
      } catch (err) {
        const msg = friendlyApiErrorMessage(err, "Chưa thể mở khóa bằng Đốm Lửa lúc này.");
        setUnlockFeedback({ kind: "error", text: msg });
        pushToast(msg, "error");
      } finally {
        setUnlockBusy(null);
      }
    },
    [auth, preview, loadComments, refreshAccountData, pushToast],
  );

  const handleUnlockGps = useCallback(
    async (story: StoryPreview) => {
      if (!auth) {
        setUnlockFeedback({
          kind: "info",
          text: "Hãy kết nối để xác nhận vị trí thực địa và mở khóa miễn phí câu chuyện này.",
        });
        return;
      }
      setUnlockBusy("gps");
      setUnlockFeedback(null);
      try {
        const unlockRes = await unlockStoryGps(
          {
            story_id: story.id,
            lat: story.lat,
            lng: story.lng,
            accuracy_m: 12,
          },
          auth.access_token,
        );
        const [freshFull, freshPreview] = await Promise.all([
          fetchStoryFull(story.id, auth.access_token),
          fetchStoryPreview(story.slug, auth.access_token),
        ]);
        setFullStory(freshFull);
        setPreview(freshPreview);
        setStories((prev) =>
          prev.map((s) =>
            s.id === story.id ? { ...s, viewer: { ...s.viewer, unlock_state: "UNLOCKED" } } : s,
          ),
        );
        setCommentZone("spoiler");
        void loadComments(story.id, "spoiler", auth.access_token);
        void refreshAccountData(auth.access_token);
        pushToast(
          unlockRes.stamp_label
            ? `Bạn đang ở ngay đây · Đã mở miễn phí & đóng triện "${unlockRes.stamp_label}".`
            : "Bạn đang ở ngay đây · Đã mở miễn phí!",
          "jade",
        );
      } catch (err) {
        if (err instanceof DemoApiError && err.code === "LOCATION_NOT_TRUSTED") {
          const gentleExplain = `Khoảng cách di chuyển giữa hai vùng quá nhanh. Bạn vẫn có thể khai ấn bằng ${BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA} Đốm Lửa nhé.`;
          setUnlockFeedback({ kind: "info", text: gentleExplain });
          pushToast(gentleExplain, "gold");
        } else {
          const msg = friendlyApiErrorMessage(err, "Chưa xác nhận được vị trí lúc này.");
          setUnlockFeedback({ kind: "error", text: msg });
          pushToast(msg, "error");
        }
      } finally {
        setUnlockBusy(null);
      }
    },
    [auth, loadComments, refreshAccountData, pushToast],
  );

  const runScanNearbyAt = useCallback(
    async (coords: { lat: number; lng: number; label: string }) => {
      if (!auth) {
        const msg = "Hãy kết nối máy chủ Nghe Kể để quét trực tiếp câu chuyện quanh vị trí của bạn.";
        setScanNotice(msg);
        pushToast(msg, "gold");
        return;
      }
      setScanning(true);
      setScanNotice(null);
      try {
        const res = await scanNearbyStories(
          { lat: coords.lat, lng: coords.lng, accuracy_m: 12 },
          auth.access_token,
        );
        setScanResult(res);
        setScanAnchorLabel(coords.label);
        pushToast(
          res.stories.length > 0
            ? `Tìm thấy ${res.stories.length} câu chuyện quanh ${coords.label}!`
            : `Chưa có câu chuyện nào ngay quanh ${coords.label}.`,
          res.stories.length > 0 ? "jade" : "gold",
        );
      } catch (err) {
        const msg = friendlyApiErrorMessage(err, "Chưa thể quét quanh đây lúc này.");
        setScanNotice(msg);
        pushToast(msg, "error");
      } finally {
        setScanning(false);
      }
    },
    [auth, pushToast],
  );

  const scanCurrentAnchor = useCallback(() => {
    if (selectedFeedStory) {
      void runScanNearbyAt({
        lat: selectedFeedStory.lat,
        lng: selectedFeedStory.lng,
        label: selectedFeedStory.place_label,
      });
      return;
    }
    if (activeProvinceInfo) {
      void runScanNearbyAt({
        lat: activeProvinceInfo.centerLat,
        lng: activeProvinceInfo.centerLng,
        label: formatProvinceDisplay(activeProvinceInfo),
      });
      return;
    }
    void runScanNearbyAt({ lat: mapFocus.lat, lng: mapFocus.lng, label: mapFocus.label });
  }, [selectedFeedStory, activeProvinceInfo, mapFocus, runScanNearbyAt]);

  const handleRequestSoftGps = useCallback(() => {
    setSoftGpsPromptMode("locate");
  }, []);

  const handleScanButtonClick = useCallback(() => {
    if (!hasResolvedGpsChoice) {
      setSoftGpsPromptMode("scan");
      return;
    }
    scanCurrentAnchor();
  }, [hasResolvedGpsChoice, scanCurrentAnchor]);

  const handleAllowOneTimeGps = useCallback(() => {
    const mode = softGpsPromptMode;
    setHasResolvedGpsChoice(true);
    setSoftGpsPromptMode(null);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      pushToast(`Trình duyệt không hỗ trợ định vị — tiếp tục xem tại ${mapFocus.label}.`, "gold");
      if (mode === "scan") scanCurrentAnchor();
      return;
    }

    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        const { latitude, longitude } = pos.coords;
        if (!isWithinVietnam(latitude, longitude)) {
          pushToast(
            `Vị trí hiện tại ở ngoài Việt Nam — tiếp tục khám phá tại ${mapFocus.label}.`,
            "gold",
          );
          if (mode === "scan") scanCurrentAnchor();
          return;
        }
        const placeLabel = resolveNearestPlaceLabel(latitude, longitude);
        setMapFocus({
          source: "gps",
          label: placeLabel,
          lat: latitude,
          lng: longitude,
        });
        flyMapTo(latitude, longitude, CHRONICLE_FOCUS_ZOOM);
        pushToast(`Đã định vị 1 lần gần ${placeLabel} (không lưu lịch sử).`, "jade");
        if (mode === "scan") {
          void runScanNearbyAt({ lat: latitude, lng: longitude, label: placeLabel });
        }
      },
      () => {
        setGpsBusy(false);
        pushToast(`Chưa nhận được tín hiệu định vị — tiếp tục xem tại ${mapFocus.label}.`, "gold");
        if (mode === "scan") scanCurrentAnchor();
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60_000 },
    );
  }, [softGpsPromptMode, mapFocus.label, flyMapTo, pushToast, runScanNearbyAt, scanCurrentAnchor]);

  const handleContinueWithoutGps = useCallback(() => {
    const mode = softGpsPromptMode;
    setHasResolvedGpsChoice(true);
    setSoftGpsPromptMode(null);
    if (mode === "scan") {
      scanCurrentAnchor();
    }
  }, [softGpsPromptMode, scanCurrentAnchor]);

  const handleSelectNearbyStoryId = useCallback(
    (storyId: string) => {
      const found = stories.find((s) => s.id === storyId);
      if (found) {
        void openStory(found, true);
        setScanResult(null);
      }
    },
    [stories, openStory],
  );

  const handleReact = useCallback(
    async (storyId: string, reactionType: ReactionType) => {
      if (!auth || !preview) return;
      const isRemoving = preview.viewer.my_reaction === reactionType;
      try {
        const res = isRemoving
          ? await removeStoryReaction(storyId, auth.access_token)
          : await setStoryReaction(storyId, reactionType, auth.access_token);
        setPreview((prev) =>
          prev && prev.id === storyId
            ? {
                ...prev,
                reaction_count: res.reaction_count,
                viewer: { ...prev.viewer, my_reaction: res.reaction_type },
              }
            : prev,
        );
        setStories((prev) =>
          prev.map((s) =>
            s.id === storyId
              ? {
                  ...s,
                  reaction_count: res.reaction_count,
                  viewer: { ...s.viewer, my_reaction: res.reaction_type },
                }
              : s,
          ),
        );
      } catch (err) {
        pushToast(friendlyApiErrorMessage(err, "Chưa cập nhật được cảm nhận."), "error");
      }
    },
    [auth, preview, pushToast],
  );

  const handleToggleBookmark = useCallback(
    async (storyId: string, nextBookmarked: boolean) => {
      if (!auth) {
        setPreview((prev) =>
          prev && prev.id === storyId
            ? { ...prev, viewer: { ...prev.viewer, bookmarked: nextBookmarked } }
            : prev,
        );
        setStories((prev) =>
          prev.map((s) =>
            s.id === storyId ? { ...s, viewer: { ...s.viewer, bookmarked: nextBookmarked } } : s,
          ),
        );
        pushToast(nextBookmarked ? "Đã lưu vào Túi Ký Ức." : "Đã bỏ lưu khỏi Túi Ký Ức.", "gold");
        return;
      }
      try {
        const res = await toggleStoryBookmark(storyId, nextBookmarked, auth.access_token);
        setPreview((prev) =>
          prev && prev.id === storyId
            ? { ...prev, viewer: { ...prev.viewer, bookmarked: res.bookmarked } }
            : prev,
        );
        setStories((prev) =>
          prev.map((s) =>
            s.id === storyId
              ? { ...s, viewer: { ...s.viewer, bookmarked: res.bookmarked } }
              : s,
          ),
        );
        pushToast(res.bookmarked ? "Đã lưu vào Túi Ký Ức." : "Đã bỏ lưu khỏi Túi Ký Ức.", "gold");
      } catch (err) {
        pushToast(friendlyApiErrorMessage(err, "Chưa lưu được câu chuyện lúc này."), "error");
      }
    },
    [auth, pushToast],
  );

  const handlePostComment = useCallback(
    async (storyId: string, body: string, isSpoilerZone: boolean): Promise<boolean> => {
      if (!auth) return false;
      setPostingComment(true);
      try {
        const created = await postStoryComment(storyId, body, isSpoilerZone, auth.access_token);
        setComments((prev) => [created, ...prev]);
        setPreview((prev) =>
          prev && prev.id === storyId ? { ...prev, comment_count: prev.comment_count + 1 } : prev,
        );
        setStories((prev) =>
          prev.map((s) => (s.id === storyId ? { ...s, comment_count: s.comment_count + 1 } : s)),
        );
        pushToast("Đã gửi bình luận của bạn.", "jade");
        return true;
      } catch (err) {
        pushToast(friendlyApiErrorMessage(err, "Chưa gửi được bình luận lúc này."), "error");
        return false;
      } finally {
        setPostingComment(false);
      }
    },
    [auth, pushToast],
  );

  const handleClaimQuest = useCallback(
    async (questCode: string) => {
      if (!auth) return;
      setClaimingQuestCode(questCode);
      try {
        const res = await claimDailyQuest(questCode, auth.access_token);
        setWallet((prev) => ({
          dom_lua_balance: res.balance,
          dom_lua_cap: prev?.dom_lua_cap ?? BUSINESS_RULES.DOM_LUA_BALANCE_CAP,
        }));
        void refreshAccountData(auth.access_token);
        pushToast(`+${res.reward_granted} Đốm Lửa đã cộng vào ví của bạn.`, "gold");
      } catch (err) {
        pushToast(friendlyApiErrorMessage(err, "Chưa nhận được thưởng lúc này."), "error");
      } finally {
        setClaimingQuestCode(null);
      }
    },
    [auth, refreshAccountData, pushToast],
  );

  const handleSelectProvince = useCallback(
    (provinceCode: string, coords?: { lat: number; lng: number; zoom?: number }) => {
      setActiveTrailId(null);
      setProvinceFilter(provinceCode);
      setSelectedStoryId(null);
      setReaderOpen(false);
      setActiveTab("map");
      if (provinceCode === "ALL") {
        flyMapOverview();
        return;
      }
      const prov = PROVINCE_BY_CODE.get(provinceCode);
      const lat = coords?.lat ?? prov?.centerLat;
      const lng = coords?.lng ?? prov?.centerLng;
      if (lat !== undefined && lng !== undefined) {
        setMapFocus({
          source: "preset",
          label: prov ? formatProvinceDisplay(prov) : DEFAULT_MAP_FOCUS.label,
          lat,
          lng,
        });
        flyMapTo(lat, lng, coords?.zoom ?? CHRONICLE_FOCUS_ZOOM);
      }
    },
    [flyMapOverview, flyMapTo],
  );

  const handleSelectSovereignty = useCallback(
    (_id: string, provinceCode: string, lat: number, lng: number) => {
      setActiveTrailId(null);
      setProvinceFilter(provinceCode);
      setActiveTab("map");
      flyMapTo(lat, lng, 7.6);
      const islandStory = stories.find((s) => {
        const hay = normalizeVietnameseSearch(`${s.slug} ${s.title} ${s.place_label}`);
        return hay.includes("hoang sa") || hay.includes("truong sa") || hay.includes("song tu");
      });
      if (islandStory) {
        void openStory(islandStory, false);
      }
    },
    [flyMapTo, openStory, stories],
  );

  const handleJumpHotspot = useCallback(
    (spot: DemoHotspot) => {
      if (spot.isSovereignty) {
        handleSelectSovereignty(spot.id, spot.provinceCode, spot.lat, spot.lng);
        return;
      }
      setActiveTrailId(null);
      setProvinceFilter(spot.provinceCode);
      setSelectedStoryId(null);
      setActiveTab("map");
      setMapFocus({
        source: "preset",
        label: spot.label,
        lat: spot.lat,
        lng: spot.lng,
      });
      flyMapTo(spot.lat, spot.lng, Math.max(spot.zoom, CHRONICLE_FOCUS_ZOOM));
    },
    [handleSelectSovereignty, flyMapTo],
  );

  const handleSelectFamousPlace = useCallback(
    (place: VietnamFamousPlaceEntry) => {
      if (place.id === "hai-dang-hs" || place.id === "hai-dang-ts") {
        handleSelectSovereignty(place.id, place.provinceCode, place.lat, place.lng);
        return;
      }
      setActiveTrailId(null);
      setProvinceFilter(place.provinceCode);
      setSelectedStoryId(null);
      setReaderOpen(false);
      setActiveTab("map");
      setMapFocus({
        source: "preset",
        label: place.nameVi,
        lat: place.lat,
        lng: place.lng,
      });
      flyMapTo(place.lat, place.lng, Math.max(place.targetZoom, CHRONICLE_FOCUS_ZOOM));
    },
    [handleSelectSovereignty, flyMapTo],
  );

  const handleResetOverview = useCallback(() => {
    setActiveTrailId(null);
    setProvinceFilter("ALL");
    setCategoryFilter("ALL");
    setSelectedStoryId(null);
    setReaderOpen(false);
    setActiveTab("map");
    setMapFocus({
      source: "preset",
      label: "Việt Nam · 34 tỉnh/thành",
      lat: 15.8,
      lng: 108.6,
    });
    flyMapOverview();
  }, [flyMapOverview]);

  const handleSelectTrail = useCallback(
    (trailId: string | null) => {
      setActiveTrailId(trailId);
      if (trailId !== null) {
        setActiveTab("map");
        setProvinceFilter("ALL");
        setCategoryFilter("ALL");
        setReaderOpen(false);
        if (isMobileLayout) {
          setSheetDetent("peek");
        }
      }
    },
    [isMobileLayout],
  );

  const handleFollowOracleStory = useCallback(
    (story: FeedStory) => {
      setOracleOpen(false);
      setActiveTrailId(null);
      setProvinceFilter("ALL");
      setCategoryFilter("ALL");
      setActiveTab("map");
      setMapFocus({
        source: "preset",
        label: story.place_label || story.province_name,
        lat: story.lat,
        lng: story.lng,
      });
      flyMapTo(story.lat, story.lng, 12.8);
      void openStory(story, false);
    },
    [flyMapTo, openStory],
  );

  const handleCreateStory = useCallback(
    async (input: CreateStoryInput) => {
      if (!auth) {
        throw new DemoApiError({
          code: "UNAUTHENTICATED",
          status: 401,
          message: "Hãy khởi động máy chủ API Nghe Kể để gửi bản thảo kiểm duyệt.",
        });
      }
      const result = await submitNewStory(input, auth.access_token);
      pushToast("Đã đóng triện gửi duyệt thành công!", "jade");
      return result;
    },
    [auth, pushToast],
  );

  const handleSwitchTab = useCallback(
    (next: ChronicleTab) => {
      setActiveTab(next);
      setReaderOpen(false);
      setSearchOpen(false);
      if ((next === "passport" || next === "profile") && auth) {
        void refreshAccountData(auth.access_token);
      }
    },
    [auth, refreshAccountData],
  );

  const travelerIdentity = useMemo(() => formatTravelerIdentity(auth?.user), [auth?.user]);
  const canhInfo = getVietnamCanhInfo();
  const effectiveReducedMotion = reducedMotionPreview || systemReducedMotion;
  const isMapTab = activeTab === "map";
  const inDesktopMobileFrame = mobileImmersiveMode && !isNarrowViewport;

  const dailyCheckinQuest = useMemo(
    () => (questsData?.quests ?? []).find((q) => q.code === "DAILY_CHECKIN") ?? null,
    [questsData],
  );

  const dailyCheckin = useMemo<DailyCheckinState>(
    () => ({
      currentStreak: questsData?.streak.current_streak ?? 3,
      targetStreak: questsData?.streak.target_streak ?? BUSINESS_RULES.QUEST_STREAK_LENGTH_DAYS,
      rewardDomLua: dailyCheckinQuest?.reward_dom_lua ?? 5,
      eligible: dailyCheckinQuest ? dailyCheckinQuest.eligible : auth !== null,
      completedToday: dailyCheckinQuest?.completed ?? false,
      claiming: claimingQuestCode === "DAILY_CHECKIN",
    }),
    [questsData, dailyCheckinQuest, auth, claimingQuestCode],
  );

  const handleClaimDailyCheckin = useCallback(() => {
    if (!auth) {
      pushToast("Hãy kết nối để điểm danh nhận thưởng Đốm Lửa.", "gold");
      return;
    }
    void handleClaimQuest("DAILY_CHECKIN");
  }, [auth, handleClaimQuest, pushToast]);

  const handleRecordShareEvent = useCallback(
    async (storyId: string) => {
      if (!auth) return;
      try {
        const res = await fetch(
          `${resolveDemoApiBaseUrl()}/stories/${encodeURIComponent(storyId)}/share-event`,
          {
            method: "POST",
            headers: {
              Accept: "application/json",
              Authorization: `Bearer ${auth.access_token}`,
              "Idempotency-Key": generateIdempotencyKey(),
            },
          },
        );
        if (res.ok) {
          void refreshAccountData(auth.access_token);
        }
      } catch {
        // Bỏ qua khi đang chạy ngoại tuyến
      }
    },
    [auth, refreshAccountData],
  );

  const tabDots: Readonly<Partial<Record<ChronicleTab, boolean>>> = {
    passport: (questsData?.quests ?? []).some(
      (q) => q.code !== "REWARDED_AD" && q.eligible && !q.completed,
    ),
  };

  const miniDockVisible =
    LT_AUDIO_ENABLED && audioActivated && activeAudioTrack !== null && !readerOpen && !radioOpen;

  const workspaceBody = (
    <div
      className="chr-root"
      data-theme={theme}
      data-mobile={isMobileLayout ? "true" : undefined}
      data-reduced-motion={effectiveReducedMotion ? "true" : undefined}
      data-mini-dock={miniDockVisible ? "true" : "false"}
    >
      {/* Desktop Top Floating Pill Bar (hidden when Mobile 390×844 Immersive is active) */}
      {!isMobileLayout && (
        <ChronicleTopBar
          activeTab={activeTab}
          theme={theme}
          canhLabel={canhInfo.canhLabel}
          pitchEnabled={pitchEnabled && !effectiveReducedMotion}
          reducedMotion={effectiveReducedMotion}
          mobileImmersive={mobileImmersiveMode}
          showMobileToggle={!isNarrowViewport}
          tabDots={tabDots}
          onSelectTab={handleSwitchTab}
          onToggleTheme={() => setTheme((prev) => (prev === "night" ? "day" : "night"))}
          onTogglePitch={() => setPitchEnabled((prev) => !prev)}
          onToggleMobileImmersive={handleToggleMobileImmersive}
          onOpenSearch={() => setSearchOpen(true)}
        />
      )}

      <div className="chr-stage">
        <div
          className="chr-pane chr-pane--map"
          data-active={isMapTab ? "true" : "false"}
          aria-hidden={!isMapTab}
          inert={!isMapTab}
        >
          <ChronicleMapStage
            theme={theme}
            mapArtStyle={mapArtStyle}
            stories={filteredStories}
            allStories={stories}
            provinceClusters={provinceClusters}
            selectedProvinceCode={provinceFilter}
            selectedStory={selectedFeedStory}
            hoveredStoryId={hoveredStoryId}
            flyTarget={flyTarget}
            dockCollapsed={dockCollapsed}
            isMobileLayout={isMobileLayout}
            pitchEnabled={pitchEnabled && !effectiveReducedMotion}
            lightPoolsEnabled={lightPoolsEnabled}
            reducedMotion={effectiveReducedMotion}
            scanning={scanning || gpsBusy}
            scanResult={scanResult}
            scanAnchorLabel={scanAnchorLabel}
            mapFocus={mapFocus}
            onFocusChange={setMapFocus}
            onVisibleStoriesChange={setVisibleStoryIds}
            onHoverStory={setHoveredStoryId}
            onSelectStory={(story) => {
              setSelectedStoryId(story.id);
            }}
            onOpenStoryReader={(story) => void openStory(story, true)}
            onSelectProvince={handleSelectProvince}
            onSelectSovereignty={handleSelectSovereignty}
            onResetOverview={handleResetOverview}
            onRequestSoftGps={handleRequestSoftGps}
            onDismissScanResult={() => setScanResult(null)}
            onSelectNearbyStoryId={handleSelectNearbyStoryId}
            onToggleLightPools={() => setLightPoolsEnabled((prev) => !prev)}
            onToggleTheme={() => setTheme((prev) => (prev === "night" ? "day" : "night"))}
            onChangeMapArtStyle={setMapArtStyle}
            onOpenRadio={() => setRadioOpen(true)}
            onOpenOracle={() => setOracleOpen(true)}
            trails={trails}
            activeTrailId={activeTrailId}
            onSelectTrail={handleSelectTrail}
            mapLayers={mapLayers}
            onChangeMapLayers={setMapLayers}
            onTogglePitch={() => setPitchEnabled((prev) => !prev)}
            onOpenGazetteer={(code) => setGazetteerProvinceCode(code)}
            onInspectArtifact={(artifactId) => {
              setSelectedArtifactId(artifactId);
              setPassportSegment("artifacts");
              handleSwitchTab("passport");
            }}
            mapHintDismissed={mapHintDismissed}
            onDismissMapHint={() => setMapHintDismissed(true)}
          />

          {scanNotice && !scanResult && (
            <div className="chr-notice chr-glass-thin" role="alert">
              <div className="chr-notice__copy chr-t-label">
                <strong>Thông báo thực địa</strong>
                <p>{scanNotice}</p>
              </div>
              <button
                type="button"
                className="chr-notice__close"
                onClick={() => setScanNotice(null)}
                aria-label="Đóng thông báo"
              >
                <CloseIcon size={14} />
              </button>
            </div>
          )}

          {isMobileLayout ? (
            <MobileMapHud
              theme={theme}
              mapFocus={mapFocus}
              reducedMotion={effectiveReducedMotion}
              detent={sheetDetent}
              hidden={readerOpen}
              loadingFeed={loadingFeed}
              storyRows={nearbyRows}
              categoryFilter={categoryFilter}
              selectedStoryId={selectedStoryId}
              scanning={scanning || gpsBusy}
              trails={trails}
              activeTrailId={activeTrailId}
              dailyCheckin={dailyCheckin}
              illuminatedCount={passportSummary.illuminatedCount}
              totalProvinces={passportSummary.totalProvinces}
              onClaimDailyCheckin={handleClaimDailyCheckin}
              onToggleTheme={() => setTheme((prev) => (prev === "night" ? "day" : "night"))}
              onOpenSearch={() => setSearchOpen(true)}
              onOpenOracle={() => setOracleOpen(true)}
              onResetOverview={handleResetOverview}
              onSelectCity={(code, coords) => handleSelectProvince(code, coords)}
              onDetentChange={setSheetDetent}
              onChangeCategory={setCategoryFilter}
              onOpenStory={(story) => void openStory(story, true)}
              onScanNearby={handleScanButtonClick}
              onSelectTrail={handleSelectTrail}
              selectedProvinceCode={provinceFilter}
              mapLayers={mapLayers}
              onChangeMapLayers={setMapLayers}
              onOpenGazetteer={(code) => setGazetteerProvinceCode(code)}
              onOpenArtifacts={() => {
                setPassportSegment("artifacts");
                handleSwitchTab("passport");
              }}
            />
          ) : (
            <StoryDiscoveryDock
              theme={theme}
              collapsed={dockCollapsed}
              loadingFeed={loadingFeed}
              focusLabel={mapFocus.label}
              featuredRow={featuredRow}
              storyRows={nearbyRows}
              totalVisibleCount={nearbyRows.length}
              categoryFilter={categoryFilter}
              activeProvinceInfo={activeProvinceInfo}
              selectedStoryId={selectedStoryId}
              hoveredStoryId={hoveredStoryId}
              scanning={scanning || gpsBusy}
              trails={trails}
              activeTrailId={activeTrailId}
              reducedMotion={effectiveReducedMotion}
              dailyCheckin={dailyCheckin}
              illuminatedCount={passportSummary.illuminatedCount}
              totalProvinces={passportSummary.totalProvinces}
              onClaimDailyCheckin={handleClaimDailyCheckin}
              onToggleCollapsed={handleToggleDockCollapsed}
              onChangeCategory={setCategoryFilter}
              onClearProvinceFilter={() => handleSelectProvince("ALL")}
              onResetOverview={handleResetOverview}
              onHoverStory={setHoveredStoryId}
              onOpenStory={(story) => void openStory(story, true)}
              onScanNearby={handleScanButtonClick}
              onSelectTrail={handleSelectTrail}
              onOpenOracle={() => setOracleOpen(true)}
            />
          )}
        </div>

        {activeTab === "feed" && (
          <div className="chr-pane chr-pane--view">
            <ChronicleFeedView
              theme={theme}
              stories={stories}
              loading={loadingFeed}
              selectedStoryId={selectedStoryId}
              activeProvinceCode={provinceFilter}
              focusCoords={{ lat: mapFocus.lat, lng: mapFocus.lng }}
              reducedMotion={effectiveReducedMotion}
              dailyCheckin={dailyCheckin}
              onClaimDailyCheckin={handleClaimDailyCheckin}
              onSelectStory={(story) => void openStory(story, true)}
              onSelectProvince={(code) => setProvinceFilter(code)}
              onOpenOracle={() => setOracleOpen(true)}
            />
          </div>
        )}

        {activeTab === "compose" && (
          <div className="chr-pane chr-pane--view">
            <ChronicleComposeView
              isAuthenticated={auth !== null}
              defaultProvinceCode={provinceFilter === "ALL" ? "01" : provinceFilter}
              onSubmitStory={handleCreateStory}
              onDoneGoMap={() => handleSwitchTab("map")}
            />
          </div>
        )}

        {activeTab === "passport" && (
          <div className="chr-pane chr-pane--view">
            <Passport34View
              theme={theme}
              segment={passportSegment}
              onChangeSegment={setPassportSegment}
              stories={stories}
              wallet={wallet}
              passport={passport}
              passportSummary={passportSummary}
              fogLighting={fogLighting}
              trails={trails}
              streakDays={questsData?.streak.current_streak ?? 3}
              reducedMotion={effectiveReducedMotion}
              questsData={questsData}
              claimingQuestCode={claimingQuestCode}
              onClaimQuest={(code) => void handleClaimQuest(code)}
              onSelectStory={(story) => void openStory(story, true)}
              onSelectProvince={(code) => handleSelectProvince(code)}
              onGoToMap={() => handleSwitchTab("map")}
              onOpenPostcard={(payload) => setPostcardPayload(payload)}
              onOpenGazetteer={(code) => setGazetteerProvinceCode(code)}
              initialArtifactId={selectedArtifactId}
              onClearInitialArtifact={() => setSelectedArtifactId(null)}
            />
          </div>
        )}

        {activeTab === "profile" && (
          <div className="chr-pane chr-pane--view">
            <ChronicleProfileView
              theme={theme}
              onChangeTheme={setTheme}
              mapArtStyle={mapArtStyle}
              onChangeMapArtStyle={setMapArtStyle}
              reducedMotionPreview={reducedMotionPreview}
              onToggleReducedMotion={setReducedMotionPreview}
              displayName={travelerIdentity.displayName}
              username={travelerIdentity.username}
              unlockedCount={unlockedCount}
              currentStreak={questsData?.streak.current_streak ?? 3}
              wallet={wallet}
              ledger={ledger}
              passport={passport}
              passportSummary={passportSummary}
              stories={stories}
              trails={trails}
              fogLighting={fogLighting}
              postcardArchive={postcardArchive}
              onOpenPassport={() => {
                setPassportSegment("passport");
                handleSwitchTab("passport");
              }}
              onOpenArtifacts={() => {
                setPassportSegment("artifacts");
                handleSwitchTab("passport");
              }}
              onOpenQuests={() => {
                setPassportSegment("quests");
                handleSwitchTab("passport");
              }}
            />
          </div>
        )}

        {miniDockVisible && (
          <RadioMiniDock
            open={false}
            activeTab={radioTab}
            selectedVoiceId={selectedVoiceId}
            controlledTrack={activeAudioTrack}
            initialAutoPlay={audioPlaying}
            initialSeekSec={audioResumeSecRef.current}
            placement={
              isMobileLayout
                ? isMapTab && sheetDetent !== "full"
                  ? "mobile-map"
                  : "mobile-view"
                : "desktop"
            }
            dockCollapsed={dockCollapsed || !isMapTab}
            onChangeVoice={setSelectedVoiceId}
            onToggleOpen={() => setRadioOpen(true)}
            onChangeTab={setRadioTab}
            onClose={() => setRadioOpen(false)}
            onPlayingChange={setAudioPlaying}
            onProgressTime={handleAudioProgressTime}
            onTrackChange={(nextTrack) => {
              setActiveAudioTrack(nextTrack);
              setAudioActivated(true);
            }}
            onDismiss={() => {
              setAudioPlaying(false);
              setAudioActivated(false);
              setActiveAudioTrack(null);
              audioResumeSecRef.current = 0;
            }}
            onJumpToProvince={(code) => handleSelectProvince(code)}
          />
        )}

        {LT_AUDIO_ENABLED && radioOpen && !readerOpen && (
          <div className="chr-dialog-layer" data-radio-modal="true">
            <button
              type="button"
              className="chr-dialog__scrim"
              aria-label="Đóng Đài Nghe Kể"
              tabIndex={-1}
              onClick={() => setRadioOpen(false)}
            />
            <div
              className="chr-radio-modal chr-glass"
              role="dialog"
              aria-modal="true"
              aria-label="Đài Nghe Kể"
            >
              <RadioPlaylistPanel
                initialTab={radioTab}
                selectedVoiceId={selectedVoiceId}
                externalTrack={activeAudioTrack}
                initialAutoPlay={audioPlaying}
                initialSeekSec={audioResumeSecRef.current}
                onChangeVoice={setSelectedVoiceId}
                onTabChange={setRadioTab}
                onProgressTime={handleAudioProgressTime}
                onTrackChange={(nextTrack, playing, currentTimeSec) => {
                  setActiveAudioTrack(nextTrack);
                  setAudioActivated(true);
                  setAudioPlaying(playing);
                  if (typeof currentTimeSec === "number") {
                    audioResumeSecRef.current = currentTimeSec;
                  }
                }}
                onJumpToProvince={(code) => {
                  setRadioOpen(false);
                  handleSelectProvince(code);
                }}
                onClose={() => setRadioOpen(false)}
              />
            </div>
          </div>
        )}
      </div>

      <ChronicleReaderStage
        open={readerOpen}
        appTheme={theme}
        isMobileLayout={isMobileLayout}
        reducedMotion={effectiveReducedMotion}
        selectedFeedStory={selectedFeedStory}
        preview={preview}
        fullStory={fullStory}
        nearbyNextStories={nearbyNextStories}
        candidateStories={stories}
        activeTrail={activeTrail}
        illuminatedProvinces={fogLighting.illuminatedProvinces}
        loadingPreview={loadingPreview}
        loadingFull={loadingFull}
        unlockBusy={unlockBusy}
        unlockFeedback={unlockFeedback}
        domLuaBalance={wallet?.dom_lua_balance ?? null}
        isAuthenticated={auth !== null}
        comments={comments}
        commentZone={commentZone}
        loadingComments={loadingComments}
        postingComment={postingComment}
        selectedVoiceId={selectedVoiceId}
        onChangeVoice={setSelectedVoiceId}
        onProgressTime={handleAudioProgressTime}
        onAudioActivate={(nextTrack, playing, currentTimeSec) => {
          setActiveAudioTrack(nextTrack);
          setAudioActivated(true);
          setAudioPlaying(playing);
          if (typeof currentTimeSec === "number") {
            audioResumeSecRef.current = currentTimeSec;
          }
        }}
        onClose={() => {
          setReaderOpen(false);
          setSelectedStoryId(null);
        }}
        onChangeCommentZone={handleChangeCommentZone}
        onUnlockRemote={(id) => void handleUnlockRemote(id)}
        onUnlockGps={(story) => void handleUnlockGps(story)}
        onReact={(id, reaction) => void handleReact(id, reaction)}
        onToggleBookmark={(id, next) => void handleToggleBookmark(id, next)}
        onPostComment={handlePostComment}
        onSelectNextStory={(story) => void openStory(story, true)}
        onOpenQuests={() => {
          setReaderOpen(false);
          setPassportSegment("quests");
          handleSwitchTab("passport");
        }}
        onOpenPostcard={(payload) => setPostcardPayload(payload)}
        onOpenGazetteer={(code) => {
          setReaderOpen(false);
          setGazetteerProvinceCode(code);
        }}
      />

      <ProvinceGazetteerDrawer
        open={gazetteerProvinceCode !== null}
        provinceCode={gazetteerProvinceCode ?? "01"}
        theme={theme}
        stories={stories}
        passport={passport}
        fogLighting={fogLighting}
        reducedMotion={effectiveReducedMotion}
        onClose={() => setGazetteerProvinceCode(null)}
        onSelectProvinceCode={(code) => setGazetteerProvinceCode(code)}
        onFlyToLandmark={(code, lat, lng) => {
          setGazetteerProvinceCode(null);
          handleSelectProvince(code, { lat, lng, zoom: 13.0 });
        }}
        onSelectStory={(story) => {
          setGazetteerProvinceCode(null);
          void openStory(story, true);
        }}
        onOpenPostcard={(payload) => setPostcardPayload(payload)}
      />

      <NightOracleModal
        open={oracleOpen}
        theme={theme}
        stories={stories}
        reducedMotion={effectiveReducedMotion}
        onClose={() => setOracleOpen(false)}
        onFollowStory={handleFollowOracleStory}
      />

      <MemoryPostcardModal
        payload={postcardPayload}
        defaultTheme={theme}
        onClose={() => setPostcardPayload(null)}
        onRecordShareEvent={(storyId) => void handleRecordShareEvent(storyId)}
        onPostcardGenerated={(item) =>
          setPostcardArchive((prev) =>
            [item, ...prev.filter((p) => p.title !== item.title)].slice(0, 20),
          )
        }
      />

      {softGpsPromptMode !== null && (
        <div className="chr-dialog-layer">
          <button
            type="button"
            className="chr-dialog__scrim"
            aria-label="Đóng thẻ giải thích vị trí"
            tabIndex={-1}
            onClick={() => setSoftGpsPromptMode(null)}
          />
          <div
            className="chr-soft-gps chr-glass"
            role="dialog"
            aria-modal="true"
            aria-labelledby="chr-soft-gps-title"
          >
            <div className="chr-soft-gps__badge" aria-hidden="true">
              <MapPinIcon size={20} />
            </div>
            <h2 id="chr-soft-gps-title" className="chr-t-title">
              Mở khóa truyện quanh nơi bạn đứng
            </h2>
            <p className="chr-t-body">
              Vị trí chỉ dùng 1 lần để mở khóa miễn phí truyện quanh bạn — Nghe Kể không lưu lịch sử di chuyển.
            </p>
            <div className="chr-soft-gps__actions">
              <button
                type="button"
                className="chr-soft-gps__primary chr-t-label"
                onClick={handleAllowOneTimeGps}
              >
                Cho phép định vị 1 lần
              </button>
              <button
                type="button"
                className="chr-soft-gps__secondary chr-t-label"
                onClick={handleContinueWithoutGps}
              >
                Tiếp tục xem tại {mapFocus.label}
              </button>
            </div>
          </div>
        </div>
      )}

      <ChronicleSearchModal
        open={searchOpen}
        theme={theme}
        stories={stories}
        onClose={() => setSearchOpen(false)}
        onSelectStory={(story) => void openStory(story, true)}
        onSelectProvince={(code) => handleSelectProvince(code)}
        onJumpHotspot={handleJumpHotspot}
        onSelectFamousPlace={handleSelectFamousPlace}
        onResetOverview={handleResetOverview}
        onSelectTab={handleSwitchTab}
      />

      {isMobileLayout && (
        <MobileTabBar
          activeTab={activeTab}
          tabDots={tabDots}
          onSelectTab={handleSwitchTab}
        />
      )}

      {toasts.length > 0 && (
        <div className="chr-toasts" data-reader={readerOpen ? "true" : undefined} aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`chr-toast chr-glass-thin chr-t-label is-${toast.kind}`}
              data-leaving={toast.leaving ? "true" : undefined}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <MobileImmersiveStage
      theme={theme}
      inDesktopFrame={inDesktopMobileFrame}
      onExitMobileImmersive={() => {
        setMobileImmersiveMode(false);
        scheduleMapResize();
      }}
    >
      {workspaceBody}
    </MobileImmersiveStage>
  );
}
