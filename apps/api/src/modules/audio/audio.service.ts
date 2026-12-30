import { stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { Inject, Injectable } from "@nestjs/common";
import {
  AUDIO_AB_COMPARISONS,
  AUDIO_HORROR_EPISODES,
  AUDIO_RADIO_EPISODES,
  AUDIO_VOICE_SAMPLES,
  DEMO_AUDIO_ALLOWLIST,
  DEMO_VOICE_CAST_ALT_FILES,
  isPilotEpisodeId,
  isV6HumanAudioId,
  isValidAudioId,
  isWspV5AudioId,
  resolveStoryAudioMeta,
  STORY_NARRATOR_VOICES,
  type StoryAudioMeta,
} from "@nghe-ke/shared";
import { StoryReadService } from "../stories/story-read.service.js";
import type { StoryBodyViewer } from "../unlock/story-body.reader.js";

const DEFAULT_DEMO_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\NATURAL_RADIO_V4\\mobile_m4a_64k";
const FALLBACK_PILOT_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\PILOT_EPISODES_READY\\02_mobile_m4a_64k";
const WSP_V5_DEMO_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\WSP_HORROR_PODCAST_V5\\mobile_m4a_64k";
const V6_HUMAN_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\HUMAN_PODCAST_V6\\mobile_m4a_64k";
const V7_HUMAN_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\HUMAN_PODCAST_V7\\mobile_m4a_64k";
const V8_HORROR_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\HUMAN_PODCAST_V8\\mobile_m4a_64k";
const V9_STORY_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\HUMAN_PODCAST_V9\\mobile_m4a_64k";
const V10_YOUTUBE_HORROR_AUDIO_DIR =
  "D:\\nghe-ke-ml\\samples\\tts\\HUMAN_PODCAST_V10\\mobile_m4a_64k";

export interface LocatedAudioFile {
  readonly path: string;
  readonly size: number;
  readonly contentType: "audio/mp4" | "audio/wav";
}

export type ByteRangeParseResult =
  | { readonly kind: "none" }
  | { readonly kind: "invalid" }
  | { readonly kind: "range"; readonly start: number; readonly end: number };

export function parseSingleByteRange(
  rangeHeader: string | undefined,
  totalBytes: number,
): ByteRangeParseResult {
  if (!rangeHeader || rangeHeader.trim().length === 0) {
    return { kind: "none" };
  }
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return { kind: "invalid" };

  const rawStart = match[1] ?? "";
  const rawEnd = match[2] ?? "";
  if (!rawStart && !rawEnd) return { kind: "invalid" };
  if (totalBytes <= 0) return { kind: "invalid" };

  let start: number;
  let end: number;

  if (rawStart === "") {
    const suffixLength = Number.parseInt(rawEnd, 10);
    if (!Number.isSafeInteger(suffixLength) || suffixLength <= 0) {
      return { kind: "invalid" };
    }
    start = Math.max(totalBytes - suffixLength, 0);
    end = totalBytes - 1;
  } else {
    start = Number.parseInt(rawStart, 10);
    end = rawEnd === "" ? totalBytes - 1 : Number.parseInt(rawEnd, 10);
    if (
      !Number.isSafeInteger(start) ||
      !Number.isSafeInteger(end) ||
      start < 0 ||
      start >= totalBytes ||
      end < start
    ) {
      return { kind: "invalid" };
    }
    end = Math.min(end, totalBytes - 1);
  }

  return { kind: "range", start, end };
}

function resolveSafeAudioPath(baseDir: string, fileName: string): string | null {
  const resolvedDir = resolve(baseDir);
  const targetPath = resolve(resolvedDir, fileName);
  const safePrefix = resolvedDir.endsWith(sep) ? resolvedDir : `${resolvedDir}${sep}`;
  if (!targetPath.startsWith(safePrefix)) {
    return null;
  }
  return targetPath;
}

@Injectable()
export class AudioService {
  constructor(@Inject(StoryReadService) private readonly storyRead: StoryReadService) {}

  isAudioStreamingEnabled(
    env: Record<string, string | undefined> = process.env,
  ): boolean {
    return (
      env.NODE_ENV !== "production" ||
      env.ENABLE_DEMO_AUDIO === "true" ||
      Boolean(env.AUDIO_STORAGE_DIR?.trim())
    );
  }

  validateAudioId(id: string): string | null {
    if (!isValidAudioId(id)) {
      return null;
    }
    return DEMO_AUDIO_ALLOWLIST[id] ?? null;
  }

  getCatalog() {
    return {
      voices: STORY_NARRATOR_VOICES,
      episodes: AUDIO_RADIO_EPISODES,
      horrorEpisodes: AUDIO_HORROR_EPISODES,
      voiceSamples: AUDIO_VOICE_SAMPLES,
      abComparisons: AUDIO_AB_COMPARISONS,
    };
  }

  async getStoryAudioMeta(
    idOrSlug: string,
    viewer: StoryBodyViewer | null,
  ): Promise<StoryAudioMeta> {
    const preview = await this.storyRead.getPreview(idOrSlug, viewer);
    return resolveStoryAudioMeta({
      storyId: preview.id,
      slug: preview.slug,
      title: preview.title,
      place_label: preview.place_label,
      province_code: preview.province_code,
      unlock_state: preview.viewer.unlock_state,
    });
  }

  async locateAudioFile(
    id: string,
    primaryFileName: string,
    env: Record<string, string | undefined> = process.env,
  ): Promise<LocatedAudioFile | "invalid_path" | null> {
    const configuredStorageDir = env.AUDIO_STORAGE_DIR?.trim();
    const configuredDir = env.DEMO_AUDIO_DIR?.trim();
    const configuredWspDir = env.DEMO_WSP_AUDIO_DIR?.trim();
    const configuredV6Dir = env.DEMO_V6_AUDIO_DIR?.trim();
    const configuredV7Dir = env.DEMO_V7_AUDIO_DIR?.trim();
    const configuredV8Dir = env.DEMO_V8_AUDIO_DIR?.trim();
    const configuredV9Dir = env.DEMO_V9_AUDIO_DIR?.trim();
    const configuredV10Dir = env.DEMO_V10_AUDIO_DIR?.trim();

    const candidateFiles = DEMO_VOICE_CAST_ALT_FILES[id] ?? [primaryFileName];
    let candidateDirs: string[];

    if (configuredStorageDir) {
      const extraOverrides = [
        configuredV10Dir,
        configuredV9Dir,
        configuredV8Dir,
        configuredV7Dir,
        configuredV6Dir,
        configuredWspDir,
        configuredDir,
      ].filter((d): d is string => Boolean(d));
      candidateDirs = [configuredStorageDir, ...extraOverrides];
    } else {
      const v7Dir = configuredV7Dir || V7_HUMAN_AUDIO_DIR;
      const v8Dir = configuredV8Dir || V8_HORROR_AUDIO_DIR;
      const v9Dir = configuredV9Dir || V9_STORY_AUDIO_DIR;
      const latestPriorityDirs = configuredV7Dir
        ? [configuredV7Dir]
        : configuredV8Dir
          ? [configuredV8Dir, v7Dir]
          : configuredV9Dir
            ? [configuredV9Dir, v8Dir, v7Dir]
            : [configuredV10Dir || V10_YOUTUBE_HORROR_AUDIO_DIR, v9Dir, v8Dir, v7Dir];

      candidateDirs = isV6HumanAudioId(id)
        ? configuredV6Dir
          ? [configuredV6Dir]
          : configuredDir
            ? [configuredDir]
            : [...latestPriorityDirs, V6_HUMAN_AUDIO_DIR]
        : isWspV5AudioId(id)
          ? configuredWspDir
            ? [configuredWspDir]
            : configuredDir
              ? [configuredDir]
              : [...latestPriorityDirs, WSP_V5_DEMO_AUDIO_DIR]
          : configuredDir
            ? [configuredDir]
            : isPilotEpisodeId(id)
              ? [...latestPriorityDirs, DEFAULT_DEMO_AUDIO_DIR, FALLBACK_PILOT_AUDIO_DIR]
              : [DEFAULT_DEMO_AUDIO_DIR];
    }

    for (const dir of candidateDirs) {
      for (const fileName of candidateFiles) {
        const targetPath = resolveSafeAudioPath(dir, fileName);
        if (!targetPath) {
          return "invalid_path";
        }
        try {
          const info = await stat(targetPath);
          if (info.isFile()) {
            return {
              path: targetPath,
              size: info.size,
              contentType: targetPath.endsWith(".wav") ? "audio/wav" : "audio/mp4",
            };
          }
        } catch (err) {
          const code = (err as NodeJS.ErrnoException | null)?.code;
          if (code !== "ENOENT" && code !== "ENOTDIR") {
            throw err;
          }
        }
      }
    }

    return null;
  }
}
