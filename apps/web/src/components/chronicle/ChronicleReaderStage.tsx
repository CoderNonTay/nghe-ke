"use client";

import {
  buildReaderMarginalia,
  BUSINESS_RULES,
  type FeedStory,
  findNextStoryClues,
  getProvinceGazetteer,
  type NextStoryClue,
  type ReactionType,
} from "@nghe-ke/shared";
// biome-ignore lint/style/useImportType: Vitest dùng classic JSX transform cần React ở runtime
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkIcon,
  CheckSealIcon,
  ChevronRightIcon,
  CloseIcon,
  CommentIcon,
  MapPinIcon,
} from "../demo/DemoIcons";
import {
  CATEGORY_META,
  type NarratorVoiceId,
  ORIGIN_LABELS,
  REACTION_META,
  resolveStoryAudioForStory,
} from "../demo/demo-data";
import {
  LT_AUDIO_ENABLED,
  LT_EASE_DRAWER,
  LT_EASE_IN_OUT,
  LT_EASE_OUT,
  LT_FLICK_MIN_PX_PER_MS,
  LT_RUBBERBAND,
  LT_SPRING,
  ltPrefersReducedMotion,
} from "../demo/motion/lt-motion";
import { animateSpring, rubberband } from "../demo/motion/lt-spring";
import { StoryRadioPlayerCard } from "../demo/RadioAudioPlayer";
import { extractBestPostcardQuote } from "./data/postcard-renderer";
import { RegionalSealGlyph } from "./data/RegionalSealGlyphs";
import { resolveStoryArtwork } from "./data/story-artwork";
import {
  CHRONICLE_CANONICAL_CATEGORIES,
  type ChronicleReaderStageProps,
} from "./types";
import { type ReaderPaperMode, WaxSealRitualWeb } from "./WaxSealRitualWeb";

function CompassArrowGlyph({ deg = 0 }: { deg?: number }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ transform: `rotate(${deg}deg)` }}
    >
      <path
        d="M12 3.5 17.5 18.5 12 15.2 6.5 18.5 12 3.5Z"
        stroke="currentColor"
        strokeWidth="1.65"
        strokeLinejoin="round"
        fill="currentColor"
        fillOpacity="0.22"
      />
    </svg>
  );
}

function PostcardGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="14" rx="2.2" stroke="currentColor" strokeWidth="1.65" />
      <path
        d="M7 10h6M7 14h4.5M15.5 9.2h2.2v2.6h-2.2z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface Paragraph {
  readonly key: string;
  readonly text: string;
}

const REACTION_ORDER: readonly ReactionType[] = ["CAPTIVATING", "NOSTALGIC", "CHILLING"];
const FONT_SIZE_STEPS = [17, 19, 21] as const;

const UNVEIL_DELAY_MS = 110;
const UNVEIL_DURATION_MS = 640;
const UNVEIL_BLUR_PX = 4;
const RITUAL_SETTLE_MS = UNVEIL_DELAY_MS + UNVEIL_DURATION_MS + 90;
const RITUAL_REDUCED_MS = 220;

const CLOSE_MS = 250;
const CLOSE_RATIO = 0.28;
const VELOCITY_SAMPLES = 4;

type PaperSelection = "inherit" | ReaderPaperMode;

const PAPER_OPTIONS: readonly { readonly id: ReaderPaperMode; readonly label: string }[] = [
  { id: "giay-do", label: "Giấy Dó" },
  { id: "sang", label: "Sáng" },
  { id: "dem", label: "Đêm Khuya" },
];

function sanitizeDisplayName(name: string): string {
  const cleaned = name.trim();
  if (!cleaned || /demo|reviewer/i.test(cleaned)) return "Lữ Khách Phố Cổ";
  return cleaned;
}

function formatReadingMinutes(seconds: number): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  return `${mins} phút đọc`;
}

function formatDistanceKm(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) return "Gần đây";
  if (distanceKm < 1) {
    const meters = Math.max(50, Math.round((distanceKm * 1000) / 10) * 10);
    return `${meters} m`;
  }
  const rounded = distanceKm < 10 ? distanceKm.toFixed(1).replace(".", ",") : Math.round(distanceKm).toString();
  return `${rounded} km`;
}

function formatDateTimeVi(iso: string): string {
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

const squash = (s: string) => s.replace(/\s+/g, " ").trim();

function toParagraphs(prefixId: string, body: string): Paragraph[] {
  const seen = new Map<string, number>();
  return body
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
    .map((text) => {
      const head = text.slice(0, 32);
      const count = (seen.get(head) ?? 0) + 1;
      seen.set(head, count);
      return { key: `${prefixId}-${head}-${text.length}-${count}`, text };
    });
}

function remainderAfterPreview(paragraphs: readonly Paragraph[], hook: string): Paragraph[] {
  const hookText = squash(hook).replace(/(?:…|\.{3})+$/, "").trim();
  if (!hookText) return [...paragraphs];
  let consumed = "";
  let i = 0;
  while (i < paragraphs.length) {
    const piece = squash(paragraphs[i]?.text ?? "");
    const next = consumed ? `${consumed} ${piece}` : piece;
    if (!hookText.startsWith(next)) break;
    consumed = next;
    i += 1;
    if (consumed === hookText) break;
  }
  const rest = paragraphs.slice(i);
  const head = rest[0];
  if (head && consumed && consumed.length < hookText.length) {
    const leftover = hookText.slice(consumed.length).trim();
    const normalized = squash(head.text);
    if (leftover && normalized.startsWith(leftover)) {
      const tail = normalized.slice(leftover.length).trim();
      return tail ? [{ key: `${head.key}-rest`, text: tail }, ...rest.slice(1)] : rest.slice(1);
    }
  }
  return rest;
}

function UnveilBlock({
  paragraphs,
  reducedMotion,
}: {
  paragraphs: readonly Paragraph[];
  reducedMotion: boolean;
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const blockRef = useRef<HTMLDivElement | null>(null);
  const mistRef = useRef<HTMLDivElement | null>(null);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    const block = blockRef.current;
    const mist = mistRef.current;
    if (!wrap || !block || !mist || typeof block.animate !== "function") return;

    const anims: Animation[] = [];
    if (reducedMotion || ltPrefersReducedMotion()) {
      block.style.clipPath = "none";
      block.style.filter = "none";
      mist.style.display = "none";
      anims.push(
        block.animate([{ opacity: 0 }, { opacity: 1 }], {
          delay: 40,
          duration: 180,
          easing: LT_EASE_OUT,
          fill: "both",
        }),
      );
    } else {
      const height = wrap.offsetHeight;
      const band = mist.offsetHeight;
      const timing = {
        delay: UNVEIL_DELAY_MS,
        duration: UNVEIL_DURATION_MS,
        easing: LT_EASE_IN_OUT,
        fill: "both" as const,
      };
      anims.push(
        block.animate(
          [
            {
              clipPath: "inset(0 0 100% 0)",
              filter: `blur(${UNVEIL_BLUR_PX}px)`,
              opacity: 0.25,
            },
            {
              clipPath: "inset(0 0 0 0)",
              filter: "blur(0px)",
              opacity: 1,
            },
          ],
          timing,
        ),
        mist.animate(
          [
            { transform: `translate3d(0, ${-band / 2}px, 0)`, opacity: 1 },
            { transform: `translate3d(0, ${height * 0.8 - band / 2}px, 0)`, opacity: 1, offset: 0.8 },
            { transform: `translate3d(0, ${height - band / 2}px, 0)`, opacity: 0 },
          ],
          timing,
        ),
      );
    }

    return () => {
      for (const a of anims) a.cancel();
    };
  }, [reducedMotion]);

  return (
    <div ref={wrapRef} className="chr-unveil-wrap">
      <div
        ref={blockRef}
        className="chr-unveil"
        style={{
          clipPath: "inset(0 0 100% 0)",
          filter: `blur(${UNVEIL_BLUR_PX}px)`,
          opacity: 0.25,
        }}
      >
        {paragraphs.map((para) => (
          <p key={para.key} className="chr-prose">
            {para.text}
          </p>
        ))}
      </div>
      <div ref={mistRef} className="chr-unveil__mist" aria-hidden="true" />
    </div>
  );
}

type ReaderStageExtendedProps = ChronicleReaderStageProps & {
  readonly selectedVoiceId?: NarratorVoiceId;
  readonly onChangeVoice?: (voiceId: NarratorVoiceId) => void;
};

export function ChronicleReaderStage({
  open,
  appTheme,
  isMobileLayout,
  reducedMotion,
  selectedFeedStory,
  preview,
  fullStory,
  nearbyNextStories,
  candidateStories,
  activeTrail = null,
  illuminatedProvinces,
  loadingPreview,
  loadingFull,
  unlockBusy,
  unlockFeedback,
  domLuaBalance,
  isAuthenticated,
  comments,
  commentZone,
  loadingComments,
  postingComment,
  selectedVoiceId,
  onChangeVoice,
  onClose,
  onChangeCommentZone,
  onUnlockRemote,
  onUnlockGps,
  onReact,
  onToggleBookmark,
  onPostComment,
  onSelectNextStory,
  onOpenQuests,
  onOpenPostcard,
  onOpenGazetteer,
}: ReaderStageExtendedProps) {
  const [internalVoiceId, setInternalVoiceId] = useState<NarratorVoiceId>("bac-nam");
  const activeVoiceId = selectedVoiceId ?? internalVoiceId;
  const handleVoiceChange = onChangeVoice ?? setInternalVoiceId;
  const [commentText, setCommentText] = useState("");
  const [commentError, setCommentError] = useState<string | null>(null);
  const [fontStep, setFontStep] = useState<number>(1);
  const [paperTone, setPaperTone] = useState<PaperSelection>("inherit");
  const [unlockMethod, setUnlockMethod] = useState<"gps" | "remote">("gps");
  const [ritualDoneId, setRitualDoneId] = useState<string | null>(null);
  const [marginaliaOpen, setMarginaliaOpen] = useState(false);

  const backdropRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);

  const yRef = useRef(0);
  const springRef = useRef<{ stop: () => number } | null>(null);
  const closingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isMobileRef = useRef(isMobileLayout);
  isMobileRef.current = isMobileLayout;

  const sawLockedIdRef = useRef<string | null>(null);
  const activeStoryId = preview?.id ?? selectedFeedStory?.id ?? null;
  const lastStoryIdRef = useRef<string | null>(null);

  const dragRef = useRef({
    active: false,
    pointerId: -1,
    startClientY: 0,
    startY: 0,
    samples: [] as { t: number; y: number }[],
  });

  const isViewportMobile = () =>
    isMobileRef.current || (typeof window !== "undefined" && window.innerWidth < 768);

  const setSheetY = (y: number) => {
    yRef.current = y;
    const stage = stageRef.current;
    if (stage) {
      stage.style.transform = y === 0 ? "" : `translate3d(0, ${y}px, 0)`;
    }
    const backdrop = backdropRef.current;
    if (backdrop && stage) {
      const h = stage.offsetHeight || window.innerHeight || 800;
      const ratio = y <= 0 ? 1 : Math.max(0.15, 1 - y / h);
      backdrop.style.opacity = y === 0 ? "" : String(ratio);
    }
  };

  const springTo = (to: number, velocityPxPerMs: number) => {
    springRef.current?.stop();
    const flick = Math.abs(velocityPxPerMs) >= LT_FLICK_MIN_PX_PER_MS;
    const params = flick ? LT_SPRING.flick : LT_SPRING.drawer;
    springRef.current = animateSpring({
      from: yRef.current,
      to,
      velocityPxPerMs,
      response: params.response,
      dampingRatio: params.dampingRatio,
      onUpdate: setSheetY,
    });
  };

  const closeStage = (fromY: number) => {
    if (closingRef.current) return;
    closingRef.current = true;
    springRef.current?.stop();

    const stage = stageRef.current;
    const backdrop = backdropRef.current;
    if (!stage || typeof stage.animate !== "function") {
      onCloseRef.current();
      return;
    }

    const reduced = reducedMotion || ltPrefersReducedMotion();
    const mobile = isViewportMobile();

    if (backdrop && typeof backdrop.animate === "function") {
      backdrop.animate([{ opacity: Number(backdrop.style.opacity || 1) }, { opacity: 0 }], {
        duration: reduced ? 160 : CLOSE_MS,
        easing: LT_EASE_OUT,
        fill: "forwards",
      });
    }

    const keyframes: Keyframe[] = reduced
      ? [{ opacity: 1 }, { opacity: 0 }]
      : mobile
        ? [
            { transform: `translate3d(0, ${fromY}px, 0)` },
            { transform: `translate3d(0, ${stage.offsetHeight || window.innerHeight}px, 0)` },
          ]
        : [
            { opacity: 1, transform: "scale(1)" },
            { opacity: 0, transform: "scale(0.96)" },
          ];

    const anim = stage.animate(keyframes, {
      duration: reduced ? 160 : mobile ? CLOSE_MS : 200,
      easing: reduced ? LT_EASE_OUT : mobile ? LT_EASE_DRAWER : LT_EASE_OUT,
      fill: "forwards",
    });
    anim.finished.then(() => onCloseRef.current()).catch(() => undefined);
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: chỉ chạy khi mở/đóng, helpers chỉ dùng ref
  useLayoutEffect(() => {
    if (!open) return;
    const stage = stageRef.current;
    const backdrop = backdropRef.current;
    if (!stage) return;

    closingRef.current = false;
    stage.style.transform = "";
    if (backdrop) backdrop.style.opacity = "";

    const reduced = reducedMotion || ltPrefersReducedMotion();
    const mobile = isViewportMobile();

    if (backdrop && typeof backdrop.animate === "function") {
      backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: reduced ? 160 : 220,
        easing: LT_EASE_OUT,
      });
    }

    if (reduced) {
      if (typeof stage.animate === "function") {
        stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: LT_EASE_OUT });
      }
      yRef.current = 0;
      return;
    }

    if (mobile) {
      const h = stage.offsetHeight || window.innerHeight || 800;
      setSheetY(h);
      springTo(0, 0);
      return () => {
        springRef.current?.stop();
      };
    }

    yRef.current = 0;
    if (typeof stage.animate === "function") {
      stage.animate(
        [
          { opacity: 0, transform: "scale(0.96)" },
          { opacity: 1, transform: "scale(1)" },
        ],
        { duration: 240, easing: LT_EASE_OUT },
      );
    }
    return undefined;
  }, [open]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: closeStage chỉ dùng ref
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeStage(yRef.current);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const handleDragPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isViewportMobile()) return;
    const drag = dragRef.current;
    if (e.button !== 0 || drag.active) return;
    if ((e.target as HTMLElement).closest("button, input, textarea, select, a")) return;
    const stage = stageRef.current;
    if (!stage || closingRef.current) return;

    const grabbedAt = springRef.current ? springRef.current.stop() : yRef.current;
    springRef.current = null;
    setSheetY(grabbedAt);

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientY: e.clientY,
      startY: grabbedAt,
      samples: [{ t: e.timeStamp, y: e.clientY }],
    };

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic event fallback
    }
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const stage = stageRef.current;
    if (!stage) return;

    drag.samples.push({ t: e.timeStamp, y: e.clientY });
    if (drag.samples.length > VELOCITY_SAMPLES) drag.samples.shift();

    const raw = drag.startY + (e.clientY - drag.startClientY);
    setSheetY(raw >= 0 ? raw : rubberband(raw, stage.offsetHeight || 640, LT_RUBBERBAND));
  };

  const finishDragGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;

    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }

    const stage = stageRef.current;
    if (!stage) return;

    const first = drag.samples[0];
    const last = drag.samples[drag.samples.length - 1];
    const velocity =
      first && last && last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0;
    const y = yRef.current;
    const shouldClose =
      y > (stage.offsetHeight || 640) * CLOSE_RATIO ||
      (velocity >= LT_FLICK_MIN_PX_PER_MS && y > 8);

    if (shouldClose) closeStage(y);
    else springTo(0, velocity);
  };

  useEffect(() => {
    if (unlockFeedback?.kind === "info") {
      setUnlockMethod("remote");
    }
  }, [unlockFeedback]);

  useEffect(() => {
    void appTheme;
    setPaperTone("inherit");
  }, [appTheme]);

  useEffect(() => {
    if (lastStoryIdRef.current !== activeStoryId) {
      lastStoryIdRef.current = activeStoryId;
      setCommentText("");
      setCommentError(null);
      setUnlockMethod("gps");
      if (progressRef.current) {
        progressRef.current.style.transform = "scaleX(0)";
      }
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
      }
    }
  }, [activeStoryId]);

  const unlockState =
    preview?.viewer.unlock_state ?? selectedFeedStory?.viewer.unlock_state ?? "LOCKED";
  const isUnlocked = unlockState === "UNLOCKED" || unlockState === "OWN" || fullStory !== null;
  const unlockedBy = preview?.viewer.unlock_method ?? null;
  const isFieldStamp = unlockedBy === "GPS_DIRECT" || unlockedBy === "WALK_BY_POCKET";
  const domLuaPrice = preview?.unlock_options.dom_lua_price ?? BUSINESS_RULES.UNLOCK_PRICE_DOM_LUA;
  const canAffordDomLua = domLuaBalance === null || domLuaBalance >= domLuaPrice;

  useEffect(() => {
    if (preview && !isUnlocked) {
      sawLockedIdRef.current = preview.id;
    }
  }, [preview, isUnlocked]);

  const fullId = fullStory?.id ?? null;
  const ritualPending =
    fullId !== null && sawLockedIdRef.current === fullId && ritualDoneId !== fullId;

  useEffect(() => {
    if (!ritualPending || fullId === null) return;
    const settleDelay =
      reducedMotion || ltPrefersReducedMotion() ? RITUAL_REDUCED_MS : RITUAL_SETTLE_MS;
    const timer = window.setTimeout(() => setRitualDoneId(fullId), settleDelay);
    return () => window.clearTimeout(timer);
  }, [ritualPending, fullId, reducedMotion]);

  const artwork = useMemo(() => {
    const target = preview ?? selectedFeedStory;
    return resolveStoryArtwork(
      target
        ? {
            slug: target.slug,
            title: target.title,
            place_label: target.place_label,
            ward_display_name: target.ward_display_name,
            province_name: target.province_name,
            province_code: target.province_code,
            category: target.category,
          }
        : { province_code: "01" },
    );
  }, [preview, selectedFeedStory]);

  const hookParagraphs = useMemo(
    () => (preview?.hook_preview ? toParagraphs(`${preview.id}-hook`, preview.hook_preview) : []),
    [preview],
  );

  // AGENTS.md #2: 80% body is ONLY processed & mounted when fullStory !== null
  const fullParagraphs = useMemo(
    () => (fullStory?.body ? toParagraphs(fullStory.id, fullStory.body) : []),
    [fullStory],
  );

  const remainderParagraphs = useMemo(
    () =>
      ritualPending && fullStory !== null && preview
        ? remainderAfterPreview(fullParagraphs, preview.hook_preview)
        : [],
    [ritualPending, fullStory, fullParagraphs, preview],
  );

  const nextClues = useMemo<readonly NextStoryClue<FeedStory>[]>(() => {
    const anchor: FeedStory | null =
      selectedFeedStory ??
      (preview
        ? {
            id: preview.id,
            slug: preview.slug,
            title: preview.title,
            category: preview.category,
            origin_declaration: preview.origin_declaration,
            hook_preview_content: preview.hook_preview,
            word_count: preview.word_count,
            reading_time_sec: preview.reading_time_sec,
            location_type: preview.location_type,
            place_label: preview.place_label,
            ward_display_name: preview.ward_display_name,
            province_code: preview.province_code,
            province_name: preview.province_name,
            lat: preview.lat,
            lng: preview.lng,
            unlock_radius_m: preview.unlock_radius_m,
            cover_image_url: preview.cover_image_url,
            reaction_count: preview.reaction_count,
            comment_count: preview.comment_count,
            trending_score: 0,
            published_at: preview.published_at ?? "",
            author: preview.author,
            viewer: {
              unlock_state: preview.viewer.unlock_state,
              bookmarked: preview.viewer.bookmarked,
              my_reaction: preview.viewer.my_reaction,
              following_author: false,
            },
          }
        : null);
    const pool =
      candidateStories && candidateStories.length > 0
        ? candidateStories
        : nearbyNextStories.map((row) => row.story);
    return findNextStoryClues(anchor, pool, activeTrail, 3, illuminatedProvinces);
  }, [selectedFeedStory, preview, candidateStories, nearbyNextStories, activeTrail, illuminatedProvinces]);

  const fallbackNextCandidates = useMemo(
    () => nearbyNextStories.filter((row) => row.story.id !== activeStoryId).slice(0, 3),
    [nearbyNextStories, activeStoryId],
  );

  const marginaliaNotes = useMemo(() => {
    const target = preview ?? selectedFeedStory;
    if (!target) return [];
    const gazetteer = getProvinceGazetteer(target.province_code);
    return buildReaderMarginalia({
      story: {
        id: target.id,
        slug: target.slug,
        title: target.title,
        category: target.category,
        origin_declaration: target.origin_declaration,
        location_type: target.location_type,
        province_code: target.province_code,
        province_name: target.province_name,
        ward_display_name: target.ward_display_name,
        place_label: target.place_label,
        lat: target.lat,
        lng: target.lng,
      },
      gazetteer,
      trails: activeTrail ? [activeTrail] : undefined,
    });
  }, [preview, selectedFeedStory, activeTrail]);

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    const bar = progressRef.current;
    if (!bar) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    const ratio =
      maxScroll <= 16 || !isUnlocked ? 0 : Math.min(1, Math.max(0, el.scrollTop / maxScroll));
    bar.style.transform = `scaleX(${ratio})`;
  };

  const handleCommentSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!preview) return;
    const trimmed = commentText.trim();
    if (!trimmed) {
      setCommentError("Hãy viết vài dòng cảm nhận trước khi gửi.");
      return;
    }
    if (trimmed.length > BUSINESS_RULES.COMMENT_MAX_CHARS) {
      setCommentError(`Bình luận tối đa ${BUSINESS_RULES.COMMENT_MAX_CHARS} ký tự.`);
      return;
    }
    setCommentError(null);
    const ok = await onPostComment(preview.id, trimmed, commentZone === "spoiler");
    if (ok) {
      setCommentText("");
    }
  };

  const handleOpenPostcard = () => {
    if (!preview || !isUnlocked || !onOpenPostcard) return;
    const quote = extractBestPostcardQuote(preview.hook_preview, fullStory?.body, 190);
    onOpenPostcard({
      kind: "story",
      storyId: preview.id,
      title: preview.title,
      quote,
      placeLabel: `${preview.place_label} · ${preview.ward_display_name}`,
      provinceCode: preview.province_code,
      provinceName: preview.province_name,
      categoryLabel: CHRONICLE_CANONICAL_CATEGORIES[preview.category],
      visitedAtLabel: preview.viewer.stamp_label ?? undefined,
    });
  };

  const storyAudioMatch = useMemo(
    () =>
      preview
        ? resolveStoryAudioForStory({
            slug: preview.slug,
            title: preview.title,
            place_label: preview.place_label,
            province_code: preview.province_code,
          })
        : null,
    [preview],
  );

  if (!open) return null;

  const activeCategory = preview?.category ?? selectedFeedStory?.category ?? "LEGEND_MYSTERY";
  const fontSizePx = FONT_SIZE_STEPS[fontStep] ?? 19;
  const effectivePaper: ReaderPaperMode =
    paperTone === "inherit" ? (appTheme === "day" ? "giay-do" : "dem") : paperTone;
  const showLocked = !isUnlocked || ritualPending;
  const displayTitle = preview?.title ?? selectedFeedStory?.title ?? "Trang đọc câu chuyện";
  const displayPlace = preview?.place_label ?? selectedFeedStory?.place_label ?? "";
  const displayWard = preview?.ward_display_name ?? selectedFeedStory?.ward_display_name ?? "";
  const displayProvince = preview?.province_name ?? selectedFeedStory?.province_name ?? "";
  const displayRadiusM = preview?.unlock_radius_m ?? selectedFeedStory?.unlock_radius_m ?? null;
  const displayAuthor = preview
    ? sanitizeDisplayName(preview.author.display_name)
    : selectedFeedStory
      ? sanitizeDisplayName(selectedFeedStory.author.display_name)
      : "";
  const displayReadMin = preview
    ? formatReadingMinutes(preview.reading_time_sec)
    : selectedFeedStory
      ? formatReadingMinutes(selectedFeedStory.reading_time_sec)
      : "";
  const displayProvinceCode =
    preview?.province_code ?? selectedFeedStory?.province_code ?? "01";

  return (
    <div
      ref={backdropRef}
      className="chr-reader-backdrop"
      data-layout={isMobileLayout ? "mobile" : "desktop"}
    >
      <button
        type="button"
        className="chr-reader__scrim-btn"
        aria-label="Đóng trang đọc"
        tabIndex={-1}
        onClick={() => closeStage(yRef.current)}
      />

      <aside
        ref={stageRef}
        className="chr-reader-stage"
        data-paper={effectivePaper}
        data-cat={activeCategory}
        aria-label={preview ? `Đọc câu chuyện: ${preview.title}` : "Trang đọc câu chuyện"}
      >
        <div className="chr-reader__art-col">
          <div className="chr-reader__folio-emblem" aria-hidden="true">
            <div className="chr-reader__folio-ring">
              <RegionalSealGlyph provinceCode={displayProvinceCode} size={52} />
            </div>
            <span className="chr-reader__folio-monogram">{artwork.monogram}</span>
            <span className="chr-reader__folio-region chr-t-micro">{artwork.regionBadge}</span>
            <span className="chr-reader__folio-coords chr-t-micro chr-tabular">
              {artwork.coordLabel}
            </span>
          </div>

          <div className="chr-reader__provenance">
            <p className="chr-reader__cat-pill">
              <span className="chr-reader__cat-dot" aria-hidden="true" />
              <span>{CHRONICLE_CANONICAL_CATEGORIES[activeCategory]}</span>
            </p>
            {displayPlace && <p className="chr-reader__prov-place">{displayPlace}</p>}
            {(displayWard || displayProvince) && (
              <p className="chr-reader__prov-area">
                <MapPinIcon size={13} />
                <span>
                  {displayWard}
                  {displayWard && displayProvince ? ", " : ""}
                  {displayProvince}
                </span>
              </p>
            )}
            <div className="chr-reader__prov-meta chr-tabular">
              {displayRadiusM !== null && <span>Vùng mờ bán kính {displayRadiusM} m</span>}
              {preview ? (
                <span>· {ORIGIN_LABELS[preview.origin_declaration]}</span>
              ) : null}
              {displayAuthor && <span>· Kể bởi {displayAuthor}</span>}
              {displayReadMin && <span>· {displayReadMin}</span>}
            </div>
          </div>
        </div>

        <div className="chr-reader__paper-pane" data-paper={effectivePaper}>
          <div
            className="chr-reader__chrome"
            onPointerDown={handleDragPointerDown}
            onPointerMove={handleDragPointerMove}
            onPointerUp={finishDragGesture}
            onPointerCancel={finishDragGesture}
          >
            <div className="chr-reader__grabber" aria-hidden="true" />
            <div className="chr-reader__progress" aria-hidden="true">
              <div ref={progressRef} className="chr-reader__progress-bar" />
            </div>

            <header className="chr-reader__toolbar">
              <div className="chr-reader__toolbar-top">
                <span
                  className={`chr-reader__status${isUnlocked && !ritualPending ? " is-open" : ""}`}
                >
                  {preview ? (
                    isUnlocked && !ritualPending ? (
                      <>
                        <CheckSealIcon size={14} />
                        <span>{unlockState === "OWN" ? "Truyện của bạn" : "Đã khai ấn"}</span>
                      </>
                    ) : (
                      <span>Đọc thử 20%</span>
                    )
                  ) : (
                    <span>Nghe Kể</span>
                  )}
                </span>

                <div className="chr-reader__actions">
                  {preview && (
                    <button
                      type="button"
                      className={`chr-reader__icon-btn${preview.viewer.bookmarked ? " is-active" : ""}`}
                      disabled={!isAuthenticated}
                      onClick={() => onToggleBookmark(preview.id, !preview.viewer.bookmarked)}
                      aria-label={
                        preview.viewer.bookmarked ? "Bỏ lưu câu chuyện" : "Lưu câu chuyện"
                      }
                    >
                      <BookmarkIcon size={17} filled={preview.viewer.bookmarked} />
                    </button>
                  )}

                  <button
                    type="button"
                    className="chr-reader__icon-btn"
                    onClick={() => closeStage(yRef.current)}
                    aria-label="Đóng trang đọc"
                  >
                    <CloseIcon size={18} />
                  </button>
                </div>
              </div>

              <div className="chr-reader__controls">
                <fieldset
                  className="chr-reader__papers"
                  aria-label="Chọn 3 nền đọc Giấy Dó, Sáng hoặc Đêm Khuya"
                >
                  {PAPER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="chr-reader__paper-btn"
                      aria-pressed={effectivePaper === opt.id}
                      onClick={() => setPaperTone(opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </fieldset>

                <fieldset className="chr-reader__sizes" aria-label="Cỡ chữ đọc truyện">
                  <button
                    type="button"
                    className="chr-reader__size-btn"
                    disabled={fontStep === 0}
                    onClick={() => setFontStep((s) => Math.max(0, s - 1))}
                    aria-label="Giảm cỡ chữ"
                  >
                    A−
                  </button>
                  <button
                    type="button"
                    className="chr-reader__size-btn"
                    disabled={fontStep === FONT_SIZE_STEPS.length - 1}
                    onClick={() => setFontStep((s) => Math.min(FONT_SIZE_STEPS.length - 1, s + 1))}
                    aria-label="Tăng cỡ chữ"
                  >
                    A+
                  </button>
                </fieldset>

                <button
                  type="button"
                  className="chr-reader__paper-btn"
                  aria-pressed={marginaliaOpen}
                  onClick={() => setMarginaliaOpen((prev) => !prev)}
                >
                  Lề sách Dư Địa Chí
                </button>

                {onOpenGazetteer && preview && (
                  <button
                    type="button"
                    className="chr-reader__paper-btn"
                    onClick={() => onOpenGazetteer(preview.province_code)}
                  >
                    Hồ sơ tỉnh
                  </button>
                )}
              </div>
            </header>
          </div>

          <div ref={scrollRef} className="chr-reader__scroll" onScroll={handleScroll}>
            <div
              className="chr-reader__mobile-folio"
              onPointerDown={handleDragPointerDown}
              onPointerMove={handleDragPointerMove}
              onPointerUp={finishDragGesture}
              onPointerCancel={finishDragGesture}
            >
              <span className="chr-reader__mobile-folio-seal" aria-hidden="true">
                <RegionalSealGlyph provinceCode={displayProvinceCode} size={18} />
                <span>{artwork.regionBadge}</span>
              </span>
              <span className="chr-reader__mobile-folio-coords chr-t-micro chr-tabular">
                {artwork.coordLabel}
              </span>
            </div>

            {loadingPreview && !preview ? (
              <div className="chr-reader__calm-wait" aria-busy="true">
                <p className="chr-reader__wait-kicker">{artwork.regionMood}</p>
                <h1 className="chr-reader__title">{displayTitle}</h1>
                <p className="chr-reader__wait-copy">Đang mở trang truyện và chuẩn bị đoạn đọc thử…</p>
              </div>
            ) : !preview ? (
              <div className="chr-reader__calm-wait">
                <p className="chr-reader__wait-kicker">Bản đồ truyện đất Việt</p>
                <h2 className="chr-reader__title">Chạm một ngọn đèn trên bản đồ</h2>
                <p className="chr-reader__wait-copy">
                  Chọn bất kỳ câu chuyện nào để đọc thử 20% và mở khóa trọn vẹn miễn phí khi đến tận nơi.
                </p>
              </div>
            ) : (
              <article
                className="chr-reader__article"
                style={{ "--chr-reader-size": `${fontSizePx}px` } as React.CSSProperties}
              >
                <header className="chr-reader__header">
                  <p className="chr-reader__cat-line">
                    <span className="chr-reader__cat-dot" aria-hidden="true" />
                    <span>{CHRONICLE_CANONICAL_CATEGORIES[preview.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{ORIGIN_LABELS[preview.origin_declaration]}</span>
                  </p>
                  <h1 className="chr-reader__title">{preview.title}</h1>
                  <p className="chr-reader__subplace">
                    <MapPinIcon size={14} />
                    <span>
                      {preview.place_label} · {preview.ward_display_name}, {preview.province_name}
                    </span>
                  </p>
                  <div className="chr-reader__byline chr-tabular">
                    <span>{displayAuthor}</span>
                    <span aria-hidden="true">·</span>
                    <span>{displayReadMin}</span>
                    {displayRadiusM !== null && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Vùng mờ {displayRadiusM} m</span>
                      </>
                    )}
                  </div>
                </header>

                {LT_AUDIO_ENABLED && storyAudioMatch && (
                  <div className="chr-reader__audio-slot">
                    <StoryRadioPlayerCard
                      episode={storyAudioMatch.episode}
                      selectedVoiceId={activeVoiceId}
                      onChangeVoice={handleVoiceChange}
                      isRegionalCompanion={!isUnlocked || !storyAudioMatch.isExactMatch}
                      accessMode={isUnlocked ? "full" : "companion_preview"}
                    />
                  </div>
                )}

                {marginaliaOpen && marginaliaNotes.length > 0 && (
                  <aside className="chr-reader__marginalia" aria-label="Lề sách Dư Địa Chí">
                    <p className="chr-reader__marginalia-kicker chr-t-micro">
                      Lề sách Dư Địa Chí · Ngữ cảnh vùng đất
                    </p>
                    <ul className="chr-reader__marginalia-list">
                      {marginaliaNotes.map((note) => (
                        <li key={note.id} className="chr-reader__marginalia-item">
                          <strong className="chr-t-label">{note.title}</strong>
                          <p className="chr-t-micro">{note.body}</p>
                        </li>
                      ))}
                    </ul>
                  </aside>
                )}

                <div className="chr-reader__body">
                  {showLocked ? (
                    <div className="chr-reader__locked">
                      <div className={`chr-reader__hook${ritualPending ? " is-clear" : ""}`}>
                        {hookParagraphs.map((para, idx) => (
                          <p
                            key={para.key}
                            className={`chr-prose${idx === 0 ? " is-opening" : ""}`}
                          >
                            {para.text}
                          </p>
                        ))}
                      </div>

                      <div className="chr-reader__ritual-stage">
                        {ritualPending && fullStory !== null && remainderParagraphs.length > 0 && (
                          <UnveilBlock
                            paragraphs={remainderParagraphs}
                            reducedMotion={reducedMotion}
                          />
                        )}

                        <section
                          className={`chr-seal-card${ritualPending ? " is-fracturing" : ""}`}
                          aria-label="Mở trọn vẹn câu chuyện"
                        >
                          <div className="chr-seal-card__rule" aria-hidden="true">
                            <span />
                            <i />
                            <span />
                          </div>

                          <p className="chr-seal-card__kicker">
                            Còn 80% câu chuyện phía sau niêm phong
                          </p>

                          <WaxSealRitualWeb
                            method={unlockMethod}
                            onMethodChange={setUnlockMethod}
                            busy={unlockBusy !== null}
                            disabled={
                              !isAuthenticated || (unlockMethod === "remote" && !canAffordDomLua)
                            }
                            fractured={fullStory !== null}
                            reducedMotion={reducedMotion}
                            priceDomLua={domLuaPrice}
                            balanceDomLua={domLuaBalance}
                            paperTone={effectivePaper}
                            onConfirm={() => {
                              if (unlockMethod === "gps") onUnlockGps(preview);
                              else onUnlockRemote(preview.id);
                            }}
                            onOpenQuests={onOpenQuests}
                          />

                          {unlockFeedback && (
                            <div
                              className={`chr-reader__alert is-${unlockFeedback.kind}`}
                              role="alert"
                            >
                              <span>{unlockFeedback.text}</span>
                              {unlockFeedback.kind === "error" && !canAffordDomLua && (
                                <button
                                  type="button"
                                  className="chr-reader__alert-link"
                                  onClick={onOpenQuests}
                                >
                                  Mở Trạm Đốm Lửa
                                </button>
                              )}
                            </div>
                          )}
                        </section>
                      </div>
                    </div>
                  ) : (
                    <div className="chr-reader__unlocked">
                      {loadingFull && !fullStory ? (
                        <p className="chr-reader__loading">Đang mở trọn vẹn câu chuyện…</p>
                      ) : fullStory !== null ? (
                        <div className="chr-reader__full-prose">
                          {fullParagraphs.map((para, idx) => (
                            <p
                              key={para.key}
                              className={`chr-prose${idx === 0 ? " is-opening" : ""}`}
                            >
                              {para.text}
                            </p>
                          ))}
                        </div>
                      ) : null}
                    </div>
                  )}

                  {isUnlocked && !ritualPending && (
                    <div className="chr-reader__after">
                      {fullStory?.source_note && (
                        <blockquote className="chr-reader__source-note">
                          <strong>Nguồn tham khảo:</strong> {fullStory.source_note}
                        </blockquote>
                      )}

                      <div className="chr-reader__fog-badge" role="status">
                        <span className="chr-reader__fog-dot" aria-hidden="true" />
                        <span>
                          Đã thắp sáng vùng sương mù · {preview.province_name}
                        </span>
                      </div>

                      {isFieldStamp && (
                        <div className="chr-reader__field-seal" role="status">
                          <CheckSealIcon size={18} />
                          <div>
                            <strong>Thực địa chứng kiến — Mở miễn phí 0đ</strong>
                            <span>
                              {preview.viewer.stamp_label ??
                                `${preview.ward_display_name}, ${preview.province_name}`}
                            </span>
                          </div>
                        </div>
                      )}

                      <div className="chr-reader__reactions">
                        <div className="chr-reader__reactions-row">
                          <fieldset
                            className="chr-reader__react-group"
                            aria-label="Cảm nhận của bạn"
                          >
                            {REACTION_ORDER.map((type) => {
                              const active = preview.viewer.my_reaction === type;
                              return (
                                <button
                                  key={type}
                                  type="button"
                                  className="chr-reader__react-pill"
                                  aria-pressed={active}
                                  title={REACTION_META[type].hint}
                                  disabled={!isAuthenticated}
                                  onClick={() => onReact(preview.id, type)}
                                >
                                  {REACTION_META[type].label}
                                </button>
                              );
                            })}
                          </fieldset>

                          {onOpenPostcard && (
                            <button
                              type="button"
                              className="chr-reader__postcard-btn"
                              onClick={handleOpenPostcard}
                            >
                              <PostcardGlyph />
                              <span>In Bưu Thiếp 9:16</span>
                            </button>
                          )}
                        </div>
                        <span className="chr-reader__react-stat chr-tabular">
                          {preview.reaction_count} cảm xúc · {preview.comment_count} bình luận
                        </span>
                      </div>

                      <section className="chr-reader__comments" aria-label="Bình luận câu chuyện">
                        <div className="chr-reader__comments-head">
                          <h2 className="chr-reader__comments-title">
                            <CommentIcon size={16} />
                            <span>Trò chuyện cùng người đọc</span>
                          </h2>
                          <div className="chr-reader__zone-tabs" role="tablist">
                            <button
                              type="button"
                              role="tab"
                              aria-selected={commentZone === "public"}
                              className="chr-reader__zone-tab"
                              onClick={() => onChangeCommentZone("public")}
                            >
                              Cảm nhận chung
                            </button>
                            <button
                              type="button"
                              role="tab"
                              aria-selected={commentZone === "spoiler"}
                              className="chr-reader__zone-tab"
                              onClick={() => onChangeCommentZone("spoiler")}
                            >
                              Bàn luận sau khi đọc
                            </button>
                          </div>
                        </div>

                        <form className="chr-reader__comment-form" onSubmit={handleCommentSubmit}>
                          <label htmlFor="chr-story-comment-input" className="chr-sr-only">
                            Viết bình luận cho câu chuyện
                          </label>
                          <textarea
                            id="chr-story-comment-input"
                            name="comment_body"
                            rows={2}
                            value={commentText}
                            onChange={(e) => setCommentText(e.target.value)}
                            placeholder={
                              commentZone === "spoiler"
                                ? "Bàn luận chi tiết sau khi đã đọc trọn vẹn câu chuyện…"
                                : "Gửi cảm nhận chung (tránh tiết lộ phần kết cho người chưa mở)…"
                            }
                            maxLength={BUSINESS_RULES.COMMENT_MAX_CHARS}
                            disabled={!isAuthenticated || postingComment}
                          />
                          {commentError && (
                            <p className="chr-reader__field-error" role="alert">
                              {commentError}
                            </p>
                          )}
                          <div className="chr-reader__comment-foot">
                            <span className="chr-reader__counter chr-tabular">
                              {commentText.length}/{BUSINESS_RULES.COMMENT_MAX_CHARS}
                            </span>
                            <button
                              type="submit"
                              className="chr-reader__submit-btn"
                              disabled={!isAuthenticated || postingComment || !commentText.trim()}
                            >
                              {postingComment ? "Đang gửi…" : "Gửi bình luận"}
                            </button>
                          </div>
                        </form>

                        {loadingComments ? (
                          <p className="chr-reader__comments-empty">Đang tải bình luận…</p>
                        ) : comments.length === 0 ? (
                          <p className="chr-reader__comments-empty">
                            Chưa có bình luận nào ở khu vực này. Hãy để lại vài dòng cảm nhận đầu tiên.
                          </p>
                        ) : (
                          <ul className="chr-reader__comment-list">
                            {comments.map((comment) => (
                              <li key={comment.id} className="chr-reader__comment-item">
                                <div className="chr-reader__comment-meta">
                                  <strong>{sanitizeDisplayName(comment.author.display_name)}</strong>
                                  <span className="chr-tabular">
                                    {formatDateTimeVi(comment.created_at)}
                                  </span>
                                </div>
                                <p className="chr-reader__comment-body">{comment.body}</p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </section>

                      {(nextClues.length > 0 || fallbackNextCandidates.length > 0) && (
                        <section
                          className="chr-reader__next"
                          aria-label="Manh mối tiếp theo quanh đây"
                        >
                          <div className="chr-reader__next-head">
                            <p className="chr-reader__next-kicker">Hành trình tiếp nối · La bàn Dư Địa Chí</p>
                            <h2 className="chr-reader__next-heading">Manh mối tiếp theo quanh đây</h2>
                          </div>
                          <div className="chr-reader__next-list">
                            {nextClues.length > 0
                              ? nextClues.map((clue, idx) => {
                                  const nextArt = resolveStoryArtwork(clue.story, {
                                    variantIndex: idx + 1,
                                  });
                                  const unlockedNext =
                                    clue.story.viewer.unlock_state === "UNLOCKED" ||
                                    clue.story.viewer.unlock_state === "OWN";
                                  return (
                                    <button
                                      key={clue.story.id}
                                      type="button"
                                      className="chr-reader__next-card"
                                      data-cat={clue.story.category}
                                      onClick={() => onSelectNextStory(clue.story)}
                                    >
                                      <span className="chr-reader__next-seal" aria-hidden="true">
                                        <RegionalSealGlyph
                                          provinceCode={clue.story.province_code}
                                          size={22}
                                        />
                                        <span className="chr-t-micro">{nextArt.monogram}</span>
                                      </span>
                                      <span className="chr-reader__next-info">
                                        <span className="chr-reader__next-meta chr-tabular">
                                          <span className="chr-reader__next-compass">
                                            <CompassArrowGlyph deg={clue.bearingDeg} />
                                            <span>
                                              {clue.distanceLabel} · {clue.compassDirectionVi}
                                            </span>
                                          </span>
                                          <span aria-hidden="true">·</span>
                                          <span>{CATEGORY_META[clue.story.category].shortLabel}</span>
                                          {clue.isNextTrailStop && (
                                            <span className="chr-reader__next-tag is-trail">
                                              Chặng kế tiếp
                                            </span>
                                          )}
                                          {!clue.isNextTrailStop && clue.isUnilluminatedProvince && (
                                            <span className="chr-reader__next-tag is-province">
                                              Tỉnh chưa sáng đèn
                                            </span>
                                          )}
                                          <span aria-hidden="true">·</span>
                                          <span>{unlockedNext ? "Đã mở" : "Đọc thử 20%"}</span>
                                        </span>
                                        <span className="chr-reader__next-title">{clue.story.title}</span>
                                        <span className="chr-reader__next-place">
                                          {clue.story.place_label} · {clue.story.province_name}
                                        </span>
                                      </span>
                                      <ChevronRightIcon size={16} className="chr-reader__next-arrow" />
                                    </button>
                                  );
                                })
                              : fallbackNextCandidates.map((row, idx) => {
                                  const nextArt = resolveStoryArtwork(row.story, {
                                    variantIndex: idx + 1,
                                  });
                                  const unlockedNext =
                                    row.story.viewer.unlock_state === "UNLOCKED" ||
                                    row.story.viewer.unlock_state === "OWN";
                                  return (
                                    <button
                                      key={row.story.id}
                                      type="button"
                                      className="chr-reader__next-card"
                                      data-cat={row.story.category}
                                      onClick={() => onSelectNextStory(row.story)}
                                    >
                                      <span className="chr-reader__next-seal" aria-hidden="true">
                                        <RegionalSealGlyph
                                          provinceCode={row.story.province_code}
                                          size={22}
                                        />
                                        <span className="chr-t-micro">{nextArt.monogram}</span>
                                      </span>
                                      <span className="chr-reader__next-info">
                                        <span className="chr-reader__next-meta chr-tabular">
                                          <span className="chr-reader__next-dot" aria-hidden="true" />
                                          <span>{CATEGORY_META[row.story.category].shortLabel}</span>
                                          <span aria-hidden="true">·</span>
                                          <span>{formatDistanceKm(row.distanceKm)}</span>
                                          <span aria-hidden="true">·</span>
                                          <span>{unlockedNext ? "Đã mở" : "Đọc thử 20%"}</span>
                                        </span>
                                        <span className="chr-reader__next-title">{row.story.title}</span>
                                        <span className="chr-reader__next-place">
                                          {row.story.place_label} · {row.story.province_name}
                                        </span>
                                      </span>
                                      <ChevronRightIcon size={16} className="chr-reader__next-arrow" />
                                    </button>
                                  );
                                })}
                          </div>
                        </section>
                      )}
                    </div>
                  )}
                </div>
              </article>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
