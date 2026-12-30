import {
  type AntiqueLandmarkVignetteId,
  type AntiqueMapArtStyle,
  type AntiqueMapThemeMode,
  type AntiquePaletteColorKey,
  type AntiqueVignettePalette,
  getAntiqueLandmarkDrawing,
  getAntiqueMapPalette,
  type StoryCategory,
} from "@nghe-ke/shared";
import React from "react";
import { Circle, Ellipse, Line, Path, Polygon, Rect, Svg } from "react-native-svg";

export interface AntiqueVignetteGlyphProps {
  readonly id: AntiqueLandmarkVignetteId;
  readonly artStyle: AntiqueMapArtStyle;
  readonly styleMode: AntiqueMapThemeMode;
  readonly scale?: number;
}

function resolveColor(
  palette: AntiqueVignettePalette,
  key: AntiquePaletteColorKey | undefined,
): string | undefined {
  if (key === undefined) return undefined;
  if (key === "none") return "none";
  return palette[key];
}

/**
 * Bộ >1.000 tiểu họa kiến trúc & danh thắng 2D Việt Nam vẽ tay bằng SVG thuần native (`react-native-svg`),
 * phủ đủ 34/34 tỉnh/thành từ Cột Cờ Lũng Cú tới Mũi Cà Mau cùng Quần đảo Hoàng Sa & Trường Sa.
 * Đọc chung một nguồn duy nhất `getAntiqueLandmarkDrawing` từ `@nghe-ke/shared`.
 */
export const AntiqueVignetteGlyph = React.memo(function AntiqueVignetteGlyph({
  id,
  artStyle,
  styleMode,
  scale = 1,
}: AntiqueVignetteGlyphProps) {
  const palette = getAntiqueMapPalette(artStyle, styleMode);
  const sw = artStyle === "woodblock" ? 1.5 : artStyle === "inkwash" ? 1.25 : 1.6;
  const emberOp = styleMode === "night" ? 0.95 : 0.44;
  const drawing = getAntiqueLandmarkDrawing(id);

  return (
    <Svg
      height={Math.round(drawing.height * 0.84 * scale)}
      viewBox={drawing.viewBox}
      width={Math.round(drawing.width * 0.84 * scale)}
    >
      {drawing.primitives.map((prim, idx) => {
        const key = `${id}-${prim.tag}-${idx}`;
        const fill = resolveColor(palette, "fill" in prim ? prim.fill : undefined);
        const stroke = resolveColor(palette, prim.stroke);
        const strokeWidth = prim.strokeWidth === "sw" ? sw : prim.strokeWidth;
        const fillOpacity =
          "fillOpacity" in prim
            ? prim.fillOpacity === "ember"
              ? emberOp
              : prim.fillOpacity
            : undefined;

        switch (prim.tag) {
          case "path":
            return (
              <Path
                d={prim.d}
                fill={fill}
                fillOpacity={fillOpacity}
                key={key}
                opacity={prim.opacity}
                stroke={stroke}
                strokeDasharray={prim.strokeDasharray}
                strokeLinecap={prim.strokeLinecap}
                strokeWidth={strokeWidth}
              />
            );
          case "rect":
            return (
              <Rect
                fill={fill}
                fillOpacity={fillOpacity}
                height={prim.height}
                key={key}
                opacity={prim.opacity}
                rx={prim.rx}
                stroke={stroke}
                strokeWidth={strokeWidth}
                width={prim.width}
                x={prim.x}
                y={prim.y}
              />
            );
          case "circle":
            return (
              <Circle
                cx={prim.cx}
                cy={prim.cy}
                fill={fill}
                fillOpacity={fillOpacity}
                key={key}
                opacity={prim.opacity}
                r={prim.r}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            );
          case "ellipse":
            return (
              <Ellipse
                cx={prim.cx}
                cy={prim.cy}
                fill={fill}
                fillOpacity={fillOpacity}
                key={key}
                opacity={prim.opacity}
                rx={prim.rx}
                ry={prim.ry}
                stroke={stroke}
                strokeDasharray={prim.strokeDasharray}
                strokeWidth={strokeWidth}
              />
            );
          case "polygon":
            return (
              <Polygon
                fill={fill}
                fillOpacity={fillOpacity}
                key={key}
                opacity={prim.opacity}
                points={prim.points}
                stroke={stroke}
                strokeWidth={strokeWidth}
              />
            );
          case "line":
            return (
              <Line
                key={key}
                opacity={prim.opacity}
                stroke={stroke}
                strokeLinecap={prim.strokeLinecap}
                strokeWidth={strokeWidth}
                x1={prim.x1}
                x2={prim.x2}
                y1={prim.y1}
                y2={prim.y2}
              />
            );
          default:
            return null;
        }
      })}
    </Svg>
  );
});

/**
 * Biểu tượng vị trí hiện tại (GPS) độc bản của Nghe Kể (TD-62):
 * "Ngọn Đèn Lữ Khách Đêm Sương" — vòng thiên văn mảnh, dáng đèn lồng thám hiểm thanh thoát,
 * tim lửa sống động tỏa sáng ấm và chấm neo tọa độ chính xác, không che lấp đường ngõ.
 */
export const AntiqueUserBeaconGlyph = React.memo(function AntiqueUserBeaconGlyph({
  artStyle,
  styleMode,
  size = 38,
}: {
  readonly artStyle: AntiqueMapArtStyle;
  readonly styleMode: AntiqueMapThemeMode;
  readonly size?: number;
}) {
  const p = getAntiqueMapPalette(artStyle, styleMode);
  const ringStroke = styleMode === "night" ? p.ember : p.stroke;
  const lanternFill = styleMode === "night" ? "#261B12" : "#FBF4E3";
  const flameOuter = styleMode === "night" ? "#E8A642" : "#B85A22";
  const flameCore = styleMode === "night" ? "#FFF7DF" : "#FFFDF6";

  return (
    <Svg height={size} viewBox="0 0 48 48" width={size}>
      {/* Vòng thiên văn mảnh 4 điểm tinh tú */}
      <Circle
        cx={24}
        cy={24}
        fill="none"
        opacity={0.58}
        r={20.5}
        stroke={ringStroke}
        strokeDasharray="2,4"
        strokeWidth={0.75}
      />
      <Circle cx={24} cy={3.5} fill={p.fillAccent} r={1.15} />
      <Circle cx={44.5} cy={24} fill={ringStroke} opacity={0.65} r={0.95} />
      <Circle cx={24} cy={44.5} fill={ringStroke} opacity={0.65} r={0.95} />
      <Circle cx={3.5} cy={24} fill={ringStroke} opacity={0.65} r={0.95} />
      {/* Quầng sáng sương mù ấm tỏa quanh thân đèn */}
      <Circle
        cx={24}
        cy={24}
        fill={p.ember}
        fillOpacity={styleMode === "night" ? 0.24 : 0.14}
        r={13.5}
      />
      {/* Móc treo & chóp mũ đèn lồng cổ */}
      <Circle cx={24} cy={10.2} fill="none" r={1.7} stroke={p.stroke} strokeWidth={1.1} />
      <Path d="M19.2 15.2 Q24 11.4 28.8 15.2 Z" fill={p.fillAccent} stroke={p.stroke} strokeWidth={1.05} />
      {/* Thân đèn lồng thanh thoát + nan khung mảnh */}
      <Path
        d="M24 14.5 C29.4 17.6 30.8 23.6 28.6 30 Q24 33.4 19.4 30 C17.2 23.6 18.6 17.6 24 14.5 Z"
        fill={lanternFill}
        stroke={p.stroke}
        strokeWidth={1.25}
      />
      <Path
        d="M21.4 16.4 C19.8 21.6 20 26.2 21.4 30.6 M26.6 16.4 C28.2 21.6 28 26.2 26.6 30.6"
        fill="none"
        opacity={0.72}
        stroke={p.ember}
        strokeWidth={0.75}
      />
      {/* Tim lửa sống động bên trong lồng đèn */}
      <Path d="M24 18.6 C26.8 22 27.3 25.8 24 29.2 C20.7 25.8 21.2 22 24 18.6 Z" fill={flameOuter} />
      <Path d="M24 21.6 C25.4 23.6 25.6 25.7 24 27.6 C22.4 25.7 22.6 23.6 24 21.6 Z" fill={flameCore} />
      {/* Đế đèn & chấm neo tọa độ chính xác */}
      <Path
        d="M20.4 31.6 Q24 33.6 27.6 31.6"
        fill="none"
        stroke={p.stroke}
        strokeLinecap="round"
        strokeWidth={1.25}
      />
      <Circle cx={24} cy={37.2} fill={p.fillAccent} r={2.1} stroke={flameCore} strokeWidth={1.1} />
    </Svg>
  );
});

/** Hoa gió la bàn cổ đặt ở góc bản đồ 2D. */
export const AntiqueCompassRoseGlyph = React.memo(function AntiqueCompassRoseGlyph({
  artStyle,
  styleMode,
  size = 44,
}: {
  readonly artStyle: AntiqueMapArtStyle;
  readonly styleMode: AntiqueMapThemeMode;
  readonly size?: number;
}) {
  const p = getAntiqueMapPalette(artStyle, styleMode);
  return (
    <Svg height={size} viewBox="0 0 72 72" width={size}>
      <Circle cx={36} cy={36} fill="none" opacity={0.65} r={28} stroke={p.stroke} strokeDasharray="2,3" strokeWidth={1} />
      <Circle cx={36} cy={36} fill="none" opacity={0.8} r={22} stroke={p.stroke} strokeWidth={1.1} />
      <Polygon fill={p.fillAccent} points="36,8 40,32 36,36 32,32" stroke={p.stroke} strokeWidth={1} />
      <Polygon fill={p.fillMain} points="36,64 40,40 36,36 32,40" stroke={p.stroke} strokeWidth={1} />
      <Polygon fill={p.fillMain} points="64,36 40,40 36,36 40,32" stroke={p.stroke} strokeWidth={1} />
      <Polygon fill={p.fillMain} points="8,36 32,40 36,36 32,32" stroke={p.stroke} strokeWidth={1} />
      <Circle cx={36} cy={36} fill={p.ember} r={3.5} stroke={p.stroke} strokeWidth={1} />
    </Svg>
  );
});

/** Ghim câu chuyện cổ điển: Ấn Triện vuông Son Ta (`woodblock` / `hybrid` đã mở) hoặc Đèn Lồng ánh dầu (`inkwash` / chưa mở). */
export const AntiqueStoryPinGlyph = React.memo(function AntiqueStoryPinGlyph({
  artStyle,
  styleMode,
  unlocked,
  selected,
  category,
}: {
  readonly artStyle: AntiqueMapArtStyle;
  readonly styleMode: AntiqueMapThemeMode;
  readonly unlocked: boolean;
  readonly selected: boolean;
  readonly category: StoryCategory;
}) {
  const p = getAntiqueMapPalette(artStyle, styleMode);
  const size = selected ? 34 : 28;

  if (artStyle === "woodblock" || (artStyle === "hybrid" && unlocked)) {
    const fill = unlocked ? p.fillAccent : p.fillMain;
    const glyphColor = unlocked ? "#FAF5EB" : p.fillAccent;
    return (
      <Svg height={Math.round(size * 1.15)} viewBox="0 0 36 42" width={size}>
        <Rect fill={fill} height={28} rx={4} stroke={p.stroke} strokeWidth={selected ? 2 : 1.5} width={28} x={4} y={4} />
        <Rect
          fill="none"
          height={21}
          rx={2}
          stroke={glyphColor}
          strokeDasharray={unlocked ? undefined : "2,2"}
          strokeWidth={1}
          width={21}
          x={7.5}
          y={7.5}
        />
        <Path
          d="M13 14 H23 M18 14 V24 M14 21 H22"
          stroke={glyphColor}
          strokeLinecap="round"
          strokeWidth={1.8}
        />
        <Polygon fill={fill} points="14,32 22,32 18,39" stroke={p.stroke} strokeWidth={1.2} />
      </Svg>
    );
  }

  const core = category === "LEGEND_MYSTERY" ? p.fillAccent : unlocked ? p.fillWater : p.ember;
  return (
    <Svg height={Math.round(size * 1.2)} viewBox="0 0 38 46" width={size}>
      <Circle cx={19} cy={18} fill={core} opacity={styleMode === "night" ? 0.28 : 0.16} r={15} />
      <Polygon fill={core} points="19,5 27,11 26,23 19,28 12,23 11,11" stroke={p.stroke} strokeWidth={selected ? 1.9 : 1.4} />
      <Circle cx={19} cy={16.5} fill="#FFF7E0" opacity={0.92} r={3.2} />
      <Line stroke={p.stroke} strokeLinecap="round" strokeWidth={1.4} x1={19} x2={19} y1={28} y2={41} />
      <Circle cx={19} cy={42} fill={p.stroke} r={2.2} />
    </Svg>
  );
});
