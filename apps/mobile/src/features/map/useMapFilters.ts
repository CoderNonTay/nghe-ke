import type { LocationType, OriginDeclaration, StoryCategory } from "@nghe-ke/shared";
import { useCallback, useState } from "react";

/** Trạng thái mở khóa ghim trả về từ `GET /map/clusters` (khớp `packages/shared/src/schemas/map.ts`). */
export type MapUnlockState = "LOCKED" | "UNLOCKED" | "OWN";

export type MapQuerySort = "hot" | "new";

export interface MapPin {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly category: StoryCategory;
  readonly origin_declaration: OriginDeclaration;
  readonly location_type: LocationType;
  readonly lat: number;
  readonly lng: number;
  readonly unlock_radius_m: number;
  readonly place_label: string;
  readonly ward_display_name: string;
  readonly province_code: string;
  readonly unlock_state: MapUnlockState;
}

export interface MapProvinceCluster {
  readonly province_code: string;
  readonly name: string;
  readonly story_count: number;
  readonly lat: number;
  readonly lng: number;
}

export interface MapCellCluster {
  readonly h3: string;
  readonly story_count: number;
  readonly lat: number;
  readonly lng: number;
  readonly label: string;
}

export type MapClustersResponse =
  | { readonly mode: "province"; readonly clusters: readonly MapProvinceCluster[] }
  | { readonly mode: "cell"; readonly clusters: readonly MapCellCluster[] }
  | { readonly mode: "pins"; readonly pins: readonly MapPin[]; readonly truncated: boolean };

export type MapCategoryFilter = StoryCategory | "ALL";
export type MapUnlockStateFilter = "ALL" | "LOCKED" | "UNLOCKED";

export interface MapViewportBbox {
  readonly minLng: number;
  readonly minLat: number;
  readonly maxLng: number;
  readonly maxLat: number;
}

export interface MapViewportQueryInput {
  readonly bbox: MapViewportBbox;
  readonly zoom: number;
}

export interface MapFiltersState {
  readonly category: MapCategoryFilter;
  readonly sort: MapQuerySort;
  readonly unlockState: MapUnlockStateFilter;
}

export const MIN_PIN_ZOOM = 14;
export const STATUS_FILTER_DISABLED_HINT = "Phóng to để lọc theo trạng thái";

export const DEFAULT_MAP_FILTERS: MapFiltersState = Object.freeze({
  category: "ALL",
  sort: "hot",
  unlockState: "ALL",
});

export interface MapCategoryOption {
  readonly value: MapCategoryFilter;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: string;
}

export const MAP_CATEGORY_OPTIONS: readonly MapCategoryOption[] = [
  { value: "ALL", label: "Tất cả", shortLabel: "Tất cả", icon: "" },
  {
    value: "CULTURE_HISTORY",
    label: "🏮 Văn hóa – Lịch sử",
    shortLabel: "Văn hóa – Lịch sử",
    icon: "🏮",
  },
  {
    value: "STREET_LIFE",
    label: "🗣️ Chuyện phố phường",
    shortLabel: "Chuyện phố phường",
    icon: "🗣️",
  },
  {
    value: "LEGEND_MYSTERY",
    label: "🕯️ Truyền thuyết – Bí ẩn",
    shortLabel: "Truyền thuyết – Bí ẩn",
    icon: "🕯️",
  },
] as const;

export interface MapUnlockStateOption {
  readonly value: MapUnlockStateFilter;
  readonly label: string;
}

export const MAP_UNLOCK_STATE_OPTIONS: readonly MapUnlockStateOption[] = [
  { value: "ALL", label: "Mọi trạng thái" },
  { value: "LOCKED", label: "Chưa mở" },
  { value: "UNLOCKED", label: "Đã bỏ túi" },
] as const;

export interface MapSortOption {
  readonly value: MapQuerySort;
  readonly label: string;
}

export const MAP_SORT_OPTIONS: readonly MapSortOption[] = [
  { value: "hot", label: "Hot nhất" },
  { value: "new", label: "Mới nhất" },
] as const;

function formatCoord(value: number): string {
  return String(Number(value.toFixed(6)));
}

/**
 * Tạo chuỗi tham số truy vấn chuẩn cho `GET /map/clusters`:
 * `bbox=minLng,minLat,maxLng,maxLat&zoom=<số nguyên>&category=<mã?>&sort=hot|new` (docs/15 S2-02 & S2-05).
 */
export function buildMapClustersQuery(
  viewport: MapViewportQueryInput,
  filters: Pick<MapFiltersState, "category" | "sort">,
): string {
  const { bbox, zoom } = viewport;
  const bboxParam = `${formatCoord(bbox.minLng)},${formatCoord(bbox.minLat)},${formatCoord(bbox.maxLng)},${formatCoord(bbox.maxLat)}`;
  const zoomInt = Math.floor(Number.isFinite(zoom) ? zoom : 5);
  const parts = [`bbox=${bboxParam}`, `zoom=${zoomInt}`];

  if (filters.category !== "ALL") {
    parts.push(`category=${encodeURIComponent(filters.category)}`);
  }
  parts.push(`sort=${filters.sort}`);

  return parts.join("&");
}

/** Ở mức zoom < 14 bản đồ chỉ có cụm tỉnh/ô lưới, chưa thể lọc theo trạng thái mở khóa từng ghim. */
export function isStatusFilterDisabled(zoom: number): boolean {
  return !Number.isFinite(zoom) || zoom < MIN_PIN_ZOOM;
}

export interface FilteredPinsResult {
  readonly pins: readonly MapPin[];
  readonly statusFilterDisabled: boolean;
  readonly disabledHint: string | null;
}

/**
 * Lọc danh sách ghim theo trạng thái mở khóa ngay trên app (docs/15 S2-05).
 * - Khi `zoom < 14`: bỏ qua bộ lọc trạng thái, trả `statusFilterDisabled = true` cùng gợi ý phóng to.
 * - Khi `zoom >= 14`: `"LOCKED"` giữ ghim chưa mở; `"UNLOCKED"` giữ cả `"UNLOCKED"` lẫn `"OWN"`.
 */
export function filterPinsByUnlockState(
  pins: readonly MapPin[],
  stateFilter: MapUnlockStateFilter,
  zoom: number,
): FilteredPinsResult {
  if (isStatusFilterDisabled(zoom)) {
    return {
      pins,
      statusFilterDisabled: true,
      disabledHint: STATUS_FILTER_DISABLED_HINT,
    };
  }

  if (stateFilter === "ALL") {
    return {
      pins,
      statusFilterDisabled: false,
      disabledHint: null,
    };
  }

  const filtered = pins.filter((pin) => {
    if (stateFilter === "LOCKED") {
      return pin.unlock_state === "LOCKED";
    }
    return pin.unlock_state === "UNLOCKED" || pin.unlock_state === "OWN";
  });

  return {
    pins: filtered,
    statusFilterDisabled: false,
    disabledHint: null,
  };
}

export type MapFiltersAction =
  | { readonly type: "SET_CATEGORY"; readonly category: MapCategoryFilter }
  | { readonly type: "SET_SORT"; readonly sort: MapQuerySort }
  | { readonly type: "SET_UNLOCK_STATE"; readonly unlockState: MapUnlockStateFilter }
  | { readonly type: "RESET" };

/** Bộ chuyển trạng thái thuần cho bộ lọc bản đồ (lưu trong phiên, không lưu vĩnh viễn). */
export function mapFiltersReducer(
  state: MapFiltersState,
  action: MapFiltersAction,
): MapFiltersState {
  switch (action.type) {
    case "SET_CATEGORY":
      return state.category === action.category ? state : { ...state, category: action.category };
    case "SET_SORT":
      return state.sort === action.sort ? state : { ...state, sort: action.sort };
    case "SET_UNLOCK_STATE":
      return state.unlockState === action.unlockState
        ? state
        : { ...state, unlockState: action.unlockState };
    case "RESET":
      return DEFAULT_MAP_FILTERS;
  }
}

export interface UseMapFiltersOptions {
  /** Kiểm tra tài khoản trước khi bật lọc "Đã bỏ túi" (docs/15 S2-05 bẫy #2). */
  readonly onRequireAuth?: (onSignedIn: () => void) => boolean;
}

export interface UseMapFiltersResult {
  readonly filters: MapFiltersState;
  readonly setCategory: (category: MapCategoryFilter) => void;
  readonly setSort: (sort: MapQuerySort) => void;
  readonly setUnlockState: (unlockState: MapUnlockStateFilter) => void;
  readonly resetFilters: () => void;
}

/**
 * Quản lý bộ lọc danh mục, sắp xếp và trạng thái mở khóa của bản đồ trong phiên hiện tại.
 * - Khi khách bấm lọc "Đã bỏ túi", gọi `onRequireAuth` để mở tấm đăng nhập thay vì trả danh sách rỗng.
 */
export function useMapFilters(options: UseMapFiltersOptions = {}): UseMapFiltersResult {
  const { onRequireAuth } = options;
  const [filters, setFilters] = useState<MapFiltersState>(DEFAULT_MAP_FILTERS);

  const setCategory = useCallback((category: MapCategoryFilter) => {
    setFilters((prev) => mapFiltersReducer(prev, { type: "SET_CATEGORY", category }));
  }, []);

  const setSort = useCallback((sort: MapQuerySort) => {
    setFilters((prev) => mapFiltersReducer(prev, { type: "SET_SORT", sort }));
  }, []);

  const setUnlockState = useCallback(
    (unlockState: MapUnlockStateFilter) => {
      if (unlockState === "UNLOCKED" && onRequireAuth !== undefined) {
        onRequireAuth(() => {
          setFilters((prev) => mapFiltersReducer(prev, { type: "SET_UNLOCK_STATE", unlockState }));
        });
        return;
      }
      setFilters((prev) => mapFiltersReducer(prev, { type: "SET_UNLOCK_STATE", unlockState }));
    },
    [onRequireAuth],
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_MAP_FILTERS);
  }, []);

  return {
    filters,
    setCategory,
    setSort,
    setUnlockState,
    resetFilters,
  };
}
