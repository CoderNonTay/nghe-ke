import { z } from "zod";
import {
  LocationTypeSchema,
  OriginDeclarationSchema,
  ProvinceCodeSchema,
  StoryCategorySchema,
} from "../schemas.js";

const LatitudeSchema = z.number().finite().min(-90).max(90);
const LongitudeSchema = z.number().finite().min(-180).max(180);

export const MapUnlockStateSchema = z.enum(["LOCKED", "UNLOCKED", "OWN"]);
export type MapUnlockState = z.infer<typeof MapUnlockStateSchema>;

export const MapQuerySortSchema = z.enum(["hot", "new"]).default("hot");
export type MapQuerySort = z.infer<typeof MapQuerySortSchema>;

export const MapPinSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  title: z.string(),
  category: StoryCategorySchema,
  origin_declaration: OriginDeclarationSchema,
  location_type: LocationTypeSchema,
  lat: LatitudeSchema,
  lng: LongitudeSchema,
  unlock_radius_m: z.number().int(),
  place_label: z.string(),
  ward_display_name: z.string(),
  province_code: ProvinceCodeSchema,
  unlock_state: MapUnlockStateSchema,
});
export type MapPin = z.infer<typeof MapPinSchema>;

export const MapProvinceClusterSchema = z.object({
  province_code: ProvinceCodeSchema,
  name: z.string(),
  story_count: z.number().int().nonnegative(),
  lat: LatitudeSchema,
  lng: LongitudeSchema,
});
export type MapProvinceCluster = z.infer<typeof MapProvinceClusterSchema>;

export const MapCellClusterSchema = z.object({
  h3: z.string(),
  story_count: z.number().int().nonnegative(),
  lat: LatitudeSchema,
  lng: LongitudeSchema,
  label: z.string(),
});
export type MapCellCluster = z.infer<typeof MapCellClusterSchema>;

export const MapClustersResponseSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("province"),
    clusters: z.array(MapProvinceClusterSchema),
  }),
  z.object({
    mode: z.literal("cell"),
    clusters: z.array(MapCellClusterSchema),
  }),
  z.object({
    mode: z.literal("pins"),
    pins: z.array(MapPinSchema),
    truncated: z.boolean(),
  }),
]);
export type MapClustersResponse = z.infer<typeof MapClustersResponseSchema>;
export type MapClusterMode = MapClustersResponse["mode"];
