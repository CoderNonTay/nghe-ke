import { Inject, Injectable, Optional } from "@nestjs/common";
import type { SqlExecutor } from "@nghe-ke/db";
import {
  type MapClustersResponse,
  MapClustersResponseSchema,
  type StoryCategory,
} from "@nghe-ke/shared";
import { SQL_EXECUTOR } from "../../common/db.tokens.js";
import {
  type GeoBbox,
  parseBbox,
  parseMapSort,
  parseOptionalCategory,
  parseZoom,
  type ResolvedMapSort,
  resolveMapMode,
} from "./bbox.js";
import { buildMapCacheKey, MapCache } from "./map-cache.js";

const MAX_PINS_PER_RESPONSE = 300;
const PINS_QUERY_LIMIT = MAX_PINS_PER_RESPONSE + 1;

export type MapClustersResult = MapClustersResponse;

export interface GetMapClustersParams {
  bbox: string | undefined;
  zoom: string | number | undefined;
  category?: string | undefined;
  sort?: string | undefined;
  viewerId: string | null;
}

interface ProvinceClusterRow {
  province_code: string;
  name: string;
  story_count: number | string;
  lat: number | string;
  lng: number | string;
}

interface CellClusterRow {
  h3: string;
  story_count: number | string;
  lat: number | string;
  lng: number | string;
  label: string | null;
}

interface PinRow {
  id: string;
  slug: string;
  title: string;
  category: string;
  origin_declaration: string;
  location_type: string;
  lat: number | string;
  lng: number | string;
  unlock_radius_m: number | string;
  place_label: string;
  ward_display_name: string;
  province_code: string;
  unlock_state: string;
}

/**
 * Dịch vụ truy vấn bản đồ 3 tầng zoom (province / cell / pins) theo docs/06 mục 4.2, 4.3, 5.2 và docs/15 S2-02.
 * Chỉ đọc cột tọa độ hiển thị công khai `display_geog` từ bảng `stories` và tâm đất liền cố định từ `provinces`.
 */
@Injectable()
export class MapService {
  private readonly cache: MapCache;

  constructor(
    @Inject(SQL_EXECUTOR) private readonly db: SqlExecutor,
    @Optional() @Inject(MapCache) cache?: MapCache,
  ) {
    this.cache = cache ?? new MapCache();
  }

  async getClusters(params: GetMapClustersParams): Promise<MapClustersResult> {
    const bbox = parseBbox(params.bbox);
    const zoomFloor = parseZoom(params.zoom);
    const category = parseOptionalCategory(params.category);
    const sort = parseMapSort(params.sort);
    const mode = resolveMapMode(bbox, zoomFloor);
    const viewerId = params.viewerId;

    if (mode === "province") {
      return this.getProvinceClusters(bbox, category, viewerId);
    }
    if (mode === "cell") {
      return this.getCellClusters(bbox, category, viewerId);
    }
    return this.getPins(bbox, category, sort, viewerId);
  }

  private async getProvinceClusters(
    bbox: GeoBbox,
    category: StoryCategory | null,
    viewerId: string | null,
  ): Promise<MapClustersResult> {
    const cacheKey = viewerId === null ? buildMapCacheKey({ mode: "province", category, bbox }) : null;
    if (cacheKey) {
      const cached = this.cache.get<MapClustersResult>(cacheKey);
      if (cached) return cached;
    }

    let canUseMaterializedView = category === null;
    if (canUseMaterializedView && viewerId !== null) {
      const hasBlocks = await this.viewerHasBlocks(viewerId);
      if (hasBlocks) {
        canUseMaterializedView = false;
      }
    }

    const res = canUseMaterializedView
      ? await this.db.query<ProvinceClusterRow>(
          `SELECT m.province_code,
                  p.name,
                  m.story_count::int AS story_count,
                  p.center_lat AS lat,
                  p.center_lng AS lng
             FROM map_province_clusters m
             JOIN provinces p ON p.code = m.province_code
            WHERE m.story_count > 0
            ORDER BY m.province_code ASC`,
        )
      : await this.db.query<ProvinceClusterRow>(
          `SELECT s.province_code,
                  p.name,
                  count(*)::int AS story_count,
                  p.center_lat AS lat,
                  p.center_lng AS lng
             FROM stories s
             JOIN provinces p ON p.code = s.province_code
            WHERE s.status = 'PUBLISHED'
              AND ($1::varchar IS NULL OR s.category = $1::varchar)
              AND ($2::uuid IS NULL OR NOT EXISTS (
                    SELECT 1
                      FROM user_blocks ub
                     WHERE (ub.blocker_id = $2::uuid AND ub.blocked_id = s.author_id)
                        OR (ub.blocker_id = s.author_id AND ub.blocked_id = $2::uuid)
                  ))
            GROUP BY s.province_code, p.name, p.center_lat, p.center_lng
            ORDER BY s.province_code ASC`,
          [category, viewerId],
        );

    const validated = MapClustersResponseSchema.parse({
      mode: "province",
      clusters: res.rows.map((row) => ({
        province_code: row.province_code,
        name: row.name,
        story_count: Number(row.story_count),
        lat: Number(row.lat),
        lng: Number(row.lng),
      })),
    });

    if (cacheKey) {
      this.cache.set(cacheKey, validated);
    }
    return validated;
  }

  private async getCellClusters(
    bbox: GeoBbox,
    category: StoryCategory | null,
    viewerId: string | null,
  ): Promise<MapClustersResult> {
    const cacheKey = viewerId === null ? buildMapCacheKey({ mode: "cell", category, bbox }) : null;
    if (cacheKey) {
      const cached = this.cache.get<MapClustersResult>(cacheKey);
      if (cached) return cached;
    }

    // Giữ nguyên `s.display_geog && ST_MakeEnvelope(...)::geography` (KHÔNG ép ::geometry ở WHERE) để giữ chỉ mục GIST.
    const res = await this.db.query<CellClusterRow>(
      `SELECT s.h3_res7 AS h3,
              count(*)::int AS story_count,
              avg(ST_Y(s.display_geog::geometry)) AS lat,
              avg(ST_X(s.display_geog::geometry)) AS lng,
              COALESCE(mode() WITHIN GROUP (ORDER BY s.ward_display_name), '') AS label
         FROM stories s
        WHERE s.status = 'PUBLISHED'
          AND s.display_geog && ST_MakeEnvelope($1::float8, $2::float8, $3::float8, $4::float8, 4326)::geography
          AND ($5::varchar IS NULL OR s.category = $5::varchar)
          AND ($6::uuid IS NULL OR NOT EXISTS (
                SELECT 1
                  FROM user_blocks ub
                 WHERE (ub.blocker_id = $6::uuid AND ub.blocked_id = s.author_id)
                    OR (ub.blocker_id = s.author_id AND ub.blocked_id = $6::uuid)
              ))
        GROUP BY s.h3_res7
        ORDER BY story_count DESC, s.h3_res7 ASC`,
      [bbox.minLng, bbox.minLat, bbox.maxLng, bbox.maxLat, category, viewerId],
    );

    const validated = MapClustersResponseSchema.parse({
      mode: "cell",
      clusters: res.rows.map((row) => ({
        h3: row.h3,
        story_count: Number(row.story_count),
        lat: Number(row.lat),
        lng: Number(row.lng),
        label: row.label ?? "",
      })),
    });

    if (cacheKey) {
      this.cache.set(cacheKey, validated);
    }
    return validated;
  }

  private async getPins(
    bbox: GeoBbox,
    category: StoryCategory | null,
    sort: ResolvedMapSort,
    viewerId: string | null,
  ): Promise<MapClustersResult> {
    const orderByClause =
      sort === "new"
        ? "s.published_at DESC NULLS LAST, s.id DESC"
        : "s.trending_score DESC, s.published_at DESC NULLS LAST, s.id DESC";

    const res = await this.db.query<PinRow>(
      `SELECT s.id,
              s.slug,
              s.title,
              s.category,
              s.origin_declaration,
              s.location_type,
              ST_Y(s.display_geog::geometry) AS lat,
              ST_X(s.display_geog::geometry) AS lng,
              s.unlock_radius_m,
              s.place_label,
              s.ward_display_name,
              s.province_code,
              CASE
                WHEN $6::uuid IS NOT NULL AND s.author_id = $6::uuid THEN 'OWN'
                WHEN u.id IS NOT NULL THEN 'UNLOCKED'
                ELSE 'LOCKED'
              END AS unlock_state
         FROM stories s
         LEFT JOIN story_unlocks u
           ON u.story_id = s.id AND u.user_id = $6::uuid
        WHERE s.status = 'PUBLISHED'
          AND s.display_geog && ST_MakeEnvelope($1::float8, $2::float8, $3::float8, $4::float8, 4326)::geography
          AND ($5::varchar IS NULL OR s.category = $5::varchar)
          AND ($6::uuid IS NULL OR NOT EXISTS (
                SELECT 1
                  FROM user_blocks ub
                 WHERE (ub.blocker_id = $6::uuid AND ub.blocked_id = s.author_id)
                    OR (ub.blocker_id = s.author_id AND ub.blocked_id = $6::uuid)
              ))
        ORDER BY ${orderByClause}
        LIMIT $7::int`,
      [bbox.minLng, bbox.minLat, bbox.maxLng, bbox.maxLat, category, viewerId, PINS_QUERY_LIMIT],
    );

    const truncated = res.rows.length > MAX_PINS_PER_RESPONSE;
    const rows = truncated ? res.rows.slice(0, MAX_PINS_PER_RESPONSE) : res.rows;

    return MapClustersResponseSchema.parse({
      mode: "pins",
      pins: rows.map((row) => ({
        id: row.id,
        slug: row.slug,
        title: row.title,
        category: row.category,
        origin_declaration: row.origin_declaration,
        location_type: row.location_type,
        lat: Number(row.lat),
        lng: Number(row.lng),
        unlock_radius_m: Number(row.unlock_radius_m),
        place_label: row.place_label,
        ward_display_name: row.ward_display_name,
        province_code: row.province_code,
        unlock_state: row.unlock_state,
      })),
      truncated,
    });
  }

  private async viewerHasBlocks(viewerId: string): Promise<boolean> {
    const res = await this.db.query<{ has_blocks: boolean }>(
      `SELECT EXISTS (
         SELECT 1
           FROM user_blocks
          WHERE blocker_id = $1::uuid OR blocked_id = $1::uuid
       ) AS has_blocks`,
      [viewerId],
    );
    return res.rows[0]?.has_blocks === true;
  }
}
