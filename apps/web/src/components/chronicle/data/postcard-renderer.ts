import type { PostcardPayload } from "../types";
import { resolveStoryArtwork } from "./story-artwork";

export type PostcardStyle = "giay-do" | "son-mai";

export const POSTCARD_WIDTH = 1080;
export const POSTCARD_HEIGHT = 1920;

const PLATE_BOTTOM = 760;
const OUTER_FRAME = 48;
const INNER_FRAME = 60;
const CONTENT_LEFT = 112;
const CONTENT_MAX_WIDTH = POSTCARD_WIDTH - CONTENT_LEFT * 2;

interface Palette {
  readonly paperBg: string;
  readonly plateBg: string;
  readonly inkPrimary: string;
  readonly inkSecondary: string;
  readonly inkMuted: string;
  readonly accent: string;
  readonly gridStroke: string;
  readonly frameOuter: string;
  readonly frameInner: string;
  readonly ruleStroke: string;
  readonly sealFill: string;
  readonly sealInk: string;
  readonly sealShadow: string;
  readonly badgeBg: string;
  readonly badgeBorder: string;
  readonly badgeInk: string;
  readonly quoteMarkAlpha: number;
}

const PALETTES: Readonly<Record<PostcardStyle, Palette>> = {
  "giay-do": {
    paperBg: "#F6F1E7",
    plateBg: "#FDFBF7",
    inkPrimary: "#1E1915",
    inkSecondary: "#4A413A",
    inkMuted: "#6B6056",
    accent: "#9E3B28",
    gridStroke: "rgba(158, 59, 40, 0.10)",
    frameOuter: "rgba(158, 59, 40, 0.42)",
    frameInner: "rgba(158, 59, 40, 0.20)",
    ruleStroke: "rgba(30, 25, 21, 0.12)",
    sealFill: "#9E3B28",
    sealInk: "#FDFBF7",
    sealShadow: "rgba(30, 25, 21, 0.16)",
    badgeBg: "rgba(246, 241, 231, 0.94)",
    badgeBorder: "rgba(158, 59, 40, 0.28)",
    badgeInk: "#1E1915",
    quoteMarkAlpha: 0.22,
  },
  "son-mai": {
    paperBg: "#14110F",
    plateBg: "#1D1815",
    inkPrimary: "#EFE7DA",
    inkSecondary: "#C9BDAE",
    inkMuted: "#A39688",
    accent: "#C98A3A",
    gridStroke: "rgba(201, 138, 58, 0.10)",
    frameOuter: "rgba(201, 138, 58, 0.42)",
    frameInner: "rgba(239, 231, 218, 0.12)",
    ruleStroke: "rgba(201, 138, 58, 0.26)",
    sealFill: "#9E3B28",
    sealInk: "#EFE7DA",
    sealShadow: "rgba(0, 0, 0, 0.46)",
    badgeBg: "rgba(29, 24, 21, 0.95)",
    badgeBorder: "rgba(201, 138, 58, 0.36)",
    badgeInk: "#EFE7DA",
    quoteMarkAlpha: 0.26,
  },
};

export function resolveVietnamCanhLabel(date: Date = new Date()): string {
  let hour = date.getHours();
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const hourPart = parts.find((p) => p.type === "hour")?.value;
    if (hourPart) {
      const parsed = Number.parseInt(hourPart, 10);
      if (Number.isFinite(parsed)) {
        hour = parsed % 24;
      }
    }
  } catch {
    // Fallback to local hour
  }

  if (hour >= 19 && hour < 21) return "Canh Một";
  if (hour >= 21 && hour < 23) return "Canh Hai";
  if (hour >= 23 || hour < 1) return "Canh Ba";
  if (hour >= 1 && hour < 3) return "Canh Tư";
  if (hour >= 3 && hour < 5) return "Canh Năm";
  if (hour >= 5 && hour < 7) return "Rạng Đông";
  if (hour >= 7 && hour < 11) return "Sớm Mai";
  if (hour >= 11 && hour < 14) return "Chính Ngọ";
  if (hour >= 14 && hour < 17) return "Xế Chiều";
  return "Hoàng Hôn";
}

export function formatSealProvinceLabel(provinceName: string): string {
  const cleaned = provinceName
    .trim()
    .replace(/^(?:Thành phố|TP\.?|Tỉnh)\s+/i, "")
    .trim();
  return (cleaned || provinceName.trim() || "VIỆT NAM").toLocaleUpperCase("vi-VN");
}

export function extractBestPostcardQuote(
  hookText: string | null | undefined,
  fullBodyText?: string | null | undefined,
  maxChars = 190,
): string {
  const normalize = (raw: string) =>
    raw
      .replace(/\s+/g, " ")
      .replace(/^["'“”‘’]+|["'“”‘’]+$/g, "")
      .trim();

  const source = normalize(hookText ?? "") || normalize(fullBodyText ?? "");
  if (!source) {
    return "Mỗi con phố, mái đình hay bến nước Việt Nam đều giữ hộ một câu chuyện chờ người ghé lại lắng nghe.";
  }

  if (source.length <= maxChars) {
    return source;
  }

  const sentences = source
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  let picked = "";
  for (const sentence of sentences) {
    const candidate = picked ? `${picked} ${sentence}` : sentence;
    if (candidate.length <= maxChars) {
      picked = candidate;
      if (picked.length >= Math.round(maxChars * 0.52)) break;
    } else {
      break;
    }
  }

  if (picked.length >= 42) {
    return picked;
  }

  const slice = source.slice(0, maxChars - 1);
  const lastComma = slice.lastIndexOf(",");
  const lastSpace = slice.lastIndexOf(" ");
  const cutAt =
    lastComma >= Math.round(maxChars * 0.62)
      ? lastComma
      : lastSpace >= Math.round(maxChars * 0.55)
        ? lastSpace
        : slice.length;
  return `${slice.slice(0, cutAt).replace(/[,;:\-–—\s]+$/, "")}…`;
}

export function wrapVietnameseLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned || maxLines <= 0) return [];

  const words = cleaned.split(" ");
  const lines: string[] = [];
  let current = "";
  let overflowed = false;

  const pushTruncatedLast = (candidate: string) => {
    let trimmed = candidate.replace(/[,;:\-–—\s]+$/, "");
    while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
      const spaceIdx = trimmed.lastIndexOf(" ");
      trimmed = spaceIdx > 0 ? trimmed.slice(0, spaceIdx) : trimmed.slice(0, -1);
      trimmed = trimmed.replace(/[,;:\-–—\s]+$/, "");
    }
    lines.push(`${trimmed}…`);
  };

  for (let i = 0; i < words.length; i += 1) {
    const word = words[i] ?? "";
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
      continue;
    }

    if (!current) {
      let part = word;
      while (part.length > 1 && ctx.measureText(part).width > maxWidth) {
        part = part.slice(0, -1);
      }
      current = part;
    }

    if (lines.length === maxLines - 1) {
      pushTruncatedLast(current);
      overflowed = true;
      current = "";
      break;
    }

    lines.push(current);
    current = word;
  }

  if (!overflowed && current) {
    if (lines.length >= maxLines) {
      const last = lines.pop() ?? "";
      pushTruncatedLast(last);
    } else if (ctx.measureText(current).width > maxWidth) {
      pushTruncatedLast(current);
    } else {
      lines.push(current);
    }
  }

  return lines.slice(0, maxLines);
}

function resolveCanvasFontFamilies(): { display: string; ui: string } {
  const fallbackDisplay = '"Newsreader", "Iowan Old Style", Georgia, serif';
  const fallbackUi = '"Be Vietnam Pro", system-ui, -apple-system, sans-serif';
  if (typeof window === "undefined" || typeof document === "undefined") {
    return { display: fallbackDisplay, ui: fallbackUi };
  }
  try {
    const host =
      document.querySelector(".chr-font-host") ??
      document.querySelector(".chr-root") ??
      document.documentElement;
    const computed = window.getComputedStyle(host);
    const displayVar = computed.getPropertyValue("--font-lt-display").trim();
    const uiVar = computed.getPropertyValue("--font-lt-ui").trim();
    return {
      display: displayVar ? `${displayVar}, ${fallbackDisplay}` : fallbackDisplay,
      ui: uiVar ? `${uiVar}, ${fallbackUi}` : fallbackUi,
    };
  } catch {
    return { display: fallbackDisplay, ui: fallbackUi };
  }
}

function drawTrackedCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  trackingPx: number,
) {
  const chars = Array.from(text);
  if (chars.length === 0) return;
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((sum, w) => sum + w, 0) + trackingPx * Math.max(0, chars.length - 1);
  let cursor = centerX - totalWidth / 2;
  ctx.textAlign = "left";
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i] ?? "";
    ctx.fillText(ch, cursor, y);
    cursor += (widths[i] ?? 0) + trackingPx;
  }
}

function drawCornerDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = color;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
  ctx.restore();
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawCartographicHeaderPlate(
  ctx: CanvasRenderingContext2D,
  payload: PostcardPayload,
  palette: Palette,
  fonts: { display: string; ui: string },
) {
  const meta = resolveStoryArtwork({
    title: payload.title,
    place_label: payload.placeLabel,
    province_code: payload.provinceCode,
    province_name: payload.provinceName,
  });

  const plateLeft = INNER_FRAME + 28;
  const plateTop = INNER_FRAME + 28;
  const plateW = POSTCARD_WIDTH - plateLeft * 2;
  const plateH = PLATE_BOTTOM - plateTop;

  ctx.save();
  drawRoundedRectPath(ctx, plateLeft, plateTop, plateW, plateH, 14);
  ctx.fillStyle = palette.plateBg;
  ctx.fill();
  ctx.strokeStyle = palette.frameInner;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.clip();

  // Subtle cartographic meridian/parallel graticule lines (zero external images)
  ctx.strokeStyle = palette.gridStroke;
  ctx.lineWidth = 1;
  const stepX = plateW / 6;
  const stepY = plateH / 5;
  for (let gx = plateLeft + stepX; gx < plateLeft + plateW; gx += stepX) {
    ctx.beginPath();
    ctx.moveTo(gx, plateTop);
    ctx.lineTo(gx, plateTop + plateH);
    ctx.stroke();
  }
  for (let gy = plateTop + stepY; gy < plateTop + plateH; gy += stepY) {
    ctx.beginPath();
    ctx.moveTo(plateLeft, gy);
    ctx.lineTo(plateLeft + plateW, gy);
    ctx.stroke();
  }

  // Concentric cartographic compass rings centered in the editorial plate
  const centerX = POSTCARD_WIDTH / 2;
  const centerY = plateTop + plateH * 0.52;
  for (const r of [188, 138, 88]) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
    ctx.strokeStyle = r === 138 ? palette.frameOuter : palette.gridStroke;
    ctx.lineWidth = r === 138 ? 1.4 : 1;
    ctx.stroke();
  }

  // Cardinal crosshair ticks
  ctx.strokeStyle = palette.frameOuter;
  ctx.lineWidth = 1.2;
  const tickLen = 14;
  ctx.beginPath();
  ctx.moveTo(centerX, centerY - 204);
  ctx.lineTo(centerX, centerY - 204 + tickLen);
  ctx.moveTo(centerX, centerY + 204 - tickLen);
  ctx.lineTo(centerX, centerY + 204);
  ctx.moveTo(centerX - 204, centerY);
  ctx.lineTo(centerX - 204 + tickLen, centerY);
  ctx.moveTo(centerX + 204 - tickLen, centerY);
  ctx.lineTo(centerX + 204, centerY);
  ctx.stroke();

  // Giant editorial monogram
  ctx.fillStyle = palette.inkPrimary;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `700 132px ${fonts.display}`;
  ctx.fillText(meta.monogram, centerX, centerY - 6);

  // Region mood & coordinates footer inside plate
  ctx.fillStyle = palette.accent;
  ctx.font = `600 17px ${fonts.ui}`;
  drawTrackedCenteredText(
    ctx,
    meta.regionBadge.toLocaleUpperCase("vi-VN"),
    centerX,
    plateTop + plateH - 84,
    2.4,
  );

  ctx.fillStyle = palette.inkMuted;
  ctx.font = `600 16px ${fonts.ui}`;
  drawTrackedCenteredText(ctx, meta.coordLabel, centerX, plateTop + plateH - 48, 1.8);

  ctx.restore();
}

function drawSonTaSeal(
  ctx: CanvasRenderingContext2D,
  provinceShort: string,
  canhUpper: string,
  palette: Palette,
  fonts: { display: string; ui: string },
) {
  const size = 204;
  const cx = POSTCARD_WIDTH - INNER_FRAME - 98;
  const cy = 1618;
  const half = size / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((-3 * Math.PI) / 180);

  ctx.shadowColor = palette.sealShadow;
  ctx.shadowBlur = 22;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;

  drawRoundedRectPath(ctx, -half, -half, size, size, 10);
  ctx.fillStyle = palette.sealFill;
  ctx.fill();

  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  ctx.save();
  drawRoundedRectPath(ctx, -half, -half, size, size, 10);
  ctx.clip();
  ctx.strokeStyle = "rgba(246, 229, 212, 0.08)";
  ctx.lineWidth = 1.2;
  for (let i = -size; i < size; i += 14) {
    ctx.beginPath();
    ctx.moveTo(i, -half);
    ctx.lineTo(i + 40, half);
    ctx.stroke();
  }
  ctx.restore();

  drawRoundedRectPath(ctx, -half + 10, -half + 10, size - 20, size - 20, 5);
  ctx.strokeStyle = palette.sealInk;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  drawRoundedRectPath(ctx, -half + 17, -half + 17, size - 34, size - 34, 3);
  ctx.strokeStyle = "rgba(246, 229, 212, 0.45)";
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = palette.sealInk;
  ctx.textBaseline = "middle";
  ctx.font = `600 13px ${fonts.ui}`;
  ctx.globalAlpha = 0.84;
  drawTrackedCenteredText(ctx, "NGHE KỂ", 0, -half + 40, 3.2);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = "rgba(246, 229, 212, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-half + 34, -half + 56);
  ctx.lineTo(half - 34, -half + 56);
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = palette.sealInk;
  const maxSealTextWidth = size - 48;
  let provFontSize = provinceShort.length > 11 ? 21 : 24;
  ctx.font = `600 ${provFontSize}px ${fonts.display}`;
  let provLines = wrapVietnameseLines(ctx, provinceShort, maxSealTextWidth, 2);
  if (provLines.length === 2 && provFontSize > 20) {
    provFontSize = 20;
    ctx.font = `600 ${provFontSize}px ${fonts.display}`;
    provLines = wrapVietnameseLines(ctx, provinceShort, maxSealTextWidth, 2);
  }

  if (provLines.length === 1) {
    ctx.fillText(provLines[0] ?? "", 0, -2);
  } else {
    ctx.fillText(provLines[0] ?? "", 0, -15);
    ctx.fillText(provLines[1] ?? "", 0, 12);
  }

  ctx.beginPath();
  ctx.moveTo(-half + 34, 38);
  ctx.lineTo(-10, 38);
  ctx.moveTo(10, 38);
  ctx.lineTo(half - 34, 38);
  ctx.stroke();
  drawCornerDiamond(ctx, 0, 38, 3, palette.sealInk);

  ctx.font = `600 15px ${fonts.ui}`;
  drawTrackedCenteredText(ctx, canhUpper, 0, 62, 2.2);

  ctx.restore();
}

export async function renderMemoryPostcard(
  canvas: HTMLCanvasElement,
  payload: PostcardPayload,
  style: PostcardStyle,
  canhLabel: string,
): Promise<void> {
  canvas.width = POSTCARD_WIDTH;
  canvas.height = POSTCARD_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  if (typeof document !== "undefined" && "fonts" in document) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 1200)),
      ]);
    } catch {
      // Ignore in test environments without FontFaceSet
    }
  }

  const palette = PALETTES[style];
  const fonts = resolveCanvasFontFamilies();

  ctx.fillStyle = palette.paperBg;
  ctx.fillRect(0, 0, POSTCARD_WIDTH, POSTCARD_HEIGHT);

  drawCartographicHeaderPlate(ctx, payload, palette, fonts);

  const eyebrowText = (
    payload.categoryLabel ??
    (payload.kind === "province" ? "Dấu ấn 34 miền đất Việt" : "Ký ức địa điểm")
  ).toLocaleUpperCase("vi-VN");
  ctx.save();
  ctx.font = `600 18px ${fonts.ui}`;
  const badgeTextWidth = ctx.measureText(eyebrowText).width + eyebrowText.length * 1.4;
  const badgeW = Math.min(POSTCARD_WIDTH - 240, badgeTextWidth + 56);
  const badgeH = 42;
  const badgeX = 112;
  const badgeY = 112;
  drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 21);
  ctx.fillStyle = palette.badgeBg;
  ctx.fill();
  ctx.strokeStyle = palette.badgeBorder;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(badgeX + 22, badgeY + badgeH / 2, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = palette.accent;
  ctx.fill();

  ctx.fillStyle = palette.badgeInk;
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  let bx = badgeX + 36;
  for (const ch of Array.from(eyebrowText)) {
    ctx.fillText(ch, bx, badgeY + badgeH / 2 + 1);
    bx += ctx.measureText(ch).width + 1.4;
  }
  ctx.restore();

  const dividerY = 812;
  ctx.save();
  const ruleGrad = ctx.createLinearGradient(350, dividerY, 730, dividerY);
  ruleGrad.addColorStop(0, "transparent");
  ruleGrad.addColorStop(0.5, palette.accent);
  ruleGrad.addColorStop(1, "transparent");
  ctx.strokeStyle = ruleGrad;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(350, dividerY);
  ctx.lineTo(526, dividerY);
  ctx.moveTo(554, dividerY);
  ctx.lineTo(730, dividerY);
  ctx.stroke();
  drawCornerDiamond(ctx, 540, dividerY, 5.5, palette.accent);
  ctx.restore();

  const quoteText = payload.quote.trim() || extractBestPostcardQuote(payload.title);
  const quoteFontSize = quoteText.length > 155 ? 42 : quoteText.length > 115 ? 46 : 50;
  const quoteLineHeight = Math.round(quoteFontSize * 1.48);

  ctx.save();
  ctx.font = `italic 500 112px ${fonts.display}`;
  ctx.fillStyle = palette.accent;
  ctx.globalAlpha = palette.quoteMarkAlpha;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("“", CONTENT_LEFT - 14, 862);
  ctx.restore();

  ctx.save();
  ctx.font = `italic 400 ${quoteFontSize}px ${fonts.display}`;
  ctx.fillStyle = palette.inkPrimary;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const quoteLines = wrapVietnameseLines(ctx, `${quoteText}”`, CONTENT_MAX_WIDTH, 6);
  const quoteBlockHeight = quoteLines.length * quoteLineHeight;
  const quoteZoneTop = 948;
  const quoteZoneHeight = 440;
  const quoteStartY =
    quoteZoneTop + Math.max(0, Math.round((quoteZoneHeight - quoteBlockHeight) / 2));

  quoteLines.forEach((line, idx) => {
    ctx.fillText(line, CONTENT_LEFT, quoteStartY + idx * quoteLineHeight);
  });
  ctx.restore();

  const metaMaxWidth = 576;
  const accentRuleY = 1448;
  ctx.save();
  ctx.fillStyle = palette.accent;
  ctx.fillRect(CONTENT_LEFT, accentRuleY, 68, 2.5);

  ctx.font = `500 37px ${fonts.display}`;
  ctx.fillStyle = palette.inkPrimary;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  const titleLines = wrapVietnameseLines(ctx, payload.title, metaMaxWidth, 2);
  let cursorY = accentRuleY + 28;
  for (const line of titleLines) {
    ctx.fillText(line, CONTENT_LEFT, cursorY);
    cursorY += 48;
  }

  cursorY += 10;
  ctx.font = `500 23px ${fonts.ui}`;
  ctx.fillStyle = palette.inkSecondary;
  const placeLines = wrapVietnameseLines(ctx, payload.placeLabel, metaMaxWidth, 2);
  for (const line of placeLines) {
    ctx.fillText(line, CONTENT_LEFT, cursorY);
    cursorY += 34;
  }

  if (payload.visitedAtLabel) {
    cursorY += 6;
    ctx.font = `500 19px ${fonts.ui}`;
    ctx.fillStyle = palette.inkMuted;
    const visitLines = wrapVietnameseLines(ctx, payload.visitedAtLabel, metaMaxWidth, 1);
    if (visitLines[0]) {
      ctx.fillText(visitLines[0], CONTENT_LEFT, cursorY);
    }
  }
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = palette.frameOuter;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(
    OUTER_FRAME,
    OUTER_FRAME,
    POSTCARD_WIDTH - OUTER_FRAME * 2,
    POSTCARD_HEIGHT - OUTER_FRAME * 2,
  );

  ctx.strokeStyle = palette.frameInner;
  ctx.lineWidth = 1;
  ctx.strokeRect(
    INNER_FRAME,
    INNER_FRAME,
    POSTCARD_WIDTH - INNER_FRAME * 2,
    POSTCARD_HEIGHT - INNER_FRAME * 2,
  );

  const corners: readonly [number, number][] = [
    [INNER_FRAME, INNER_FRAME],
    [POSTCARD_WIDTH - INNER_FRAME, INNER_FRAME],
    [INNER_FRAME, POSTCARD_HEIGHT - INNER_FRAME],
    [POSTCARD_WIDTH - INNER_FRAME, POSTCARD_HEIGHT - INNER_FRAME],
  ];
  for (const [cx, cy] of corners) {
    drawCornerDiamond(ctx, cx, cy, 4.5, palette.accent);
  }
  ctx.restore();

  const footerRuleY = 1766;
  ctx.save();
  ctx.strokeStyle = palette.ruleStroke;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(CONTENT_LEFT, footerRuleY);
  ctx.lineTo(POSTCARD_WIDTH - CONTENT_LEFT, footerRuleY);
  ctx.stroke();

  ctx.fillStyle = palette.inkMuted;
  ctx.font = `600 18px ${fonts.ui}`;
  ctx.textBaseline = "middle";
  drawTrackedCenteredText(
    ctx,
    "NGHE KỂ · DƯ ĐỊA CHÍ 34 TỈNH THÀNH VIỆT NAM",
    POSTCARD_WIDTH / 2,
    1810,
    2.6,
  );
  ctx.restore();

  drawSonTaSeal(
    ctx,
    formatSealProvinceLabel(payload.provinceName),
    canhLabel.toLocaleUpperCase("vi-VN"),
    palette,
    fonts,
  );
}
