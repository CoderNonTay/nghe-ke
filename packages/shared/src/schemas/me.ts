import { z } from "zod";
import { ConsentTypeSchema, UserRoleSchema } from "./auth.js";

export const MeSchema = z.object({
  id: z.string().uuid(),
  username: z.string(),
  display_name: z.string(),
  avatar_url: z.string().nullable(),
  bio: z.string().nullable(),
  role: UserRoleSchema,
  is_creator: z.boolean(),
  is_founding_creator: z.boolean(),
  trust_level: z.number().int(),
  phone_verified: z.boolean(),
  phone_last3: z.string().length(3).nullable(),
  age_confirmed: z.boolean(),
  posting_suspended_until: z.string().datetime().nullable(),
  referral_code: z.string(),
  created_at: z.string().datetime(),
  wallet: z.object({
    dom_lua_balance: z.number().int(),
    dom_lua_cap: z.number().int(),
  }),
});
export type Me = z.infer<typeof MeSchema>;

export const PatchMeBodySchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(2, "Tên hiển thị phải từ 2 đến 60 ký tự.")
    .max(60, "Tên hiển thị phải từ 2 đến 60 ký tự.")
    .optional(),
  bio: z
    .string()
    .trim()
    .max(300, "Giới thiệu bản thân tối đa 300 ký tự.")
    .nullable()
    .optional(),
});
export type PatchMeBody = z.infer<typeof PatchMeBodySchema>;

export const ConsentBodySchema = z.object({
  consent_type: ConsentTypeSchema,
  policy_version: z.string().trim().min(1).max(16),
  granted: z.boolean(),
});
export type ConsentBody = z.infer<typeof ConsentBodySchema>;

export const DeleteMeStoriesModeSchema = z.enum(["remove", "anonymize"]);
export type DeleteMeStoriesMode = z.infer<typeof DeleteMeStoriesModeSchema>;

export const DeleteMeBodySchema = z.object({
  stories: DeleteMeStoriesModeSchema,
  confirm_username: z.string().trim().min(1).max(80),
});
export type DeleteMeBody = z.infer<typeof DeleteMeBodySchema>;

export const PassportProvinceSchema = z.object({
  province_code: z.string().length(2),
  name: z.string(),
  stamped: z.boolean(),
  count: z.number().int().min(0),
  first_stamped_at: z.string().datetime().nullable(),
});
export type PassportProvince = z.infer<typeof PassportProvinceSchema>;

export const PassportResponseSchema = z.object({
  visited: z.number().int().min(0).max(34),
  total: z.literal(34),
  provinces: z.array(PassportProvinceSchema).length(34),
});
export type PassportResponse = z.infer<typeof PassportResponseSchema>;
