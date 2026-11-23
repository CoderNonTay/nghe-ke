/**
 * Tệp kiểu dữ liệu PostgreSQL sinh tự động từ migration Phase 1A (TD-11 / S0-02).
 * KHÔNG sửa tay. Chạy lại bằng:
 *   DATABASE_URL=postgres://... pnpm --filter @nghe-ke/db exec tsx src/cli/codegen.ts
 *   hoặc không cần Docker: pnpm --filter @nghe-ke/db exec tsx src/cli/codegen.ts --pglite
 */

export type ColumnType<SelectType, InsertType = SelectType, UpdateType = InsertType> = {
  readonly __select__: SelectType;
  readonly __insert__: InsertType;
  readonly __update__: UpdateType;
};
export type Generated<T> = T extends ColumnType<infer S, infer I, infer U>
  ? ColumnType<S, I | undefined, U>
  : ColumnType<T, T | undefined, T>;
export type GeneratedAlways<T> = ColumnType<T, never, never>;

/** Table: public.admin_audit_logs */
export interface AdminAuditLogsTable {
  id: Generated<string>;
  actor_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  detail: Generated<Record<string, unknown> | unknown[]>;
  created_at: Generated<Date | string>;
}

/** Table: public.analytics_events */
export interface AnalyticsEventsTable {
  id: GeneratedAlways<string>;
  user_id: string | null;
  anon_id: string | null;
  event_name: string;
  props: Generated<Record<string, unknown> | unknown[]>;
  created_at: Generated<Date | string>;
}

/** Table: public.auth_identities */
export interface AuthIdentitiesTable {
  id: Generated<string>;
  user_id: string;
  provider: string;
  provider_subject: string;
  created_at: Generated<Date | string>;
}

/** Table: public.bookmarks */
export interface BookmarksTable {
  user_id: string;
  story_id: string;
  created_at: Generated<Date | string>;
}

/** Table: public.comments */
export interface CommentsTable {
  id: Generated<string>;
  story_id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  is_spoiler_zone: Generated<boolean>;
  status: Generated<string>;
  report_count: Generated<number>;
  created_at: Generated<Date | string>;
}

/** Table: public.compliance_account_archives */
export interface ComplianceAccountArchivesTable {
  id: Generated<string>;
  user_id: string;
  username_encrypted: Uint8Array | null;
  email_encrypted: Uint8Array | null;
  provider_subjects_encrypted: Uint8Array | null;
  phone_hash: string | null;
  phone_encrypted: Uint8Array | null;
  phone_verified_at: Date | string | null;
  posting_suspended_until: Date | string | null;
  was_account_suspended: Generated<boolean>;
  dismissed_urgent_reports_count: Generated<number>;
  phone_cooldown_until: Date | string | null;
  archived_at: Generated<Date | string>;
  purge_after: Generated<Date | string>;
}

/** Table: public.compliance_security_logs */
export interface ComplianceSecurityLogsTable {
  id: GeneratedAlways<string>;
  user_id: string | null;
  action_type: string;
  ip_address: string | null;
  user_agent: string | null;
  reference_id: string | null;
  created_at: Generated<Date | string>;
  purge_after: Generated<Date | string>;
}

/** Materialized view: public.map_province_clusters */
export interface MapProvinceClustersTable {
  province_code: string | null;
  story_count: string | null;
  center_lat: number | null;
  center_lng: number | null;
}

/** Table: public.moderation_jobs */
export interface ModerationJobsTable {
  id: Generated<string>;
  story_id: string;
  job_status: Generated<string>;
  leased_by: string | null;
  lease_until: Date | string | null;
  attempts: Generated<number>;
  tier_flags: Generated<Record<string, unknown> | unknown[]>;
  max_similarity: number | null;
  ai_model: string | null;
  ai_scores_json: Record<string, unknown> | unknown[] | null;
  ai_verdict: string | null;
  system_decision: string | null;
  human_final_verdict: string | null;
  human_reason_code: string | null;
  human_note: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | string | null;
  created_at: Generated<Date | string>;
}

/** Table: public.moderation_training_samples */
export interface ModerationTrainingSamplesTable {
  id: Generated<string>;
  job_id: string;
  story_snapshot: Record<string, unknown> | unknown[];
  ai_output: Record<string, unknown> | unknown[] | null;
  human_verdict: string;
  human_reason: string | null;
  ai_agreed: boolean;
  created_at: Generated<Date | string>;
}

/** Table: public.pioneer_rewards */
export interface PioneerRewardsTable {
  h3_res7: string;
  story_id: string;
  user_id: string;
  created_at: Generated<Date | string>;
}

/** Table: public.provinces */
export interface ProvincesTable {
  code: string;
  name: string;
  unit_type: string;
  merged_from: string | null;
  center_lat: number;
  center_lng: number;
}

/** Table: public.push_tokens */
export interface PushTokensTable {
  id: Generated<string>;
  user_id: string;
  token: string;
  platform: string;
  created_at: Generated<Date | string>;
}

/** Table: public.quest_definitions */
export interface QuestDefinitionsTable {
  code: string;
  title: string;
  reward_dom_lua: number;
  daily_limit: Generated<number>;
  is_active: Generated<boolean>;
}

/** Table: public.reading_progress */
export interface ReadingProgressTable {
  user_id: string;
  story_id: string;
  max_scroll_pct: Generated<number>;
  dwell_seconds: Generated<number>;
  completed_at: Date | string | null;
  updated_at: Generated<Date | string>;
}

/** Table: public.referrals */
export interface ReferralsTable {
  invitee_id: string;
  inviter_id: string;
  rewarded_at: Date | string | null;
  created_at: Generated<Date | string>;
}

/** Table: public.refresh_tokens */
export interface RefreshTokensTable {
  id: Generated<string>;
  user_id: string;
  family_id: string;
  token_hash: string;
  device_label: string | null;
  expires_at: Date | string;
  revoked_at: Date | string | null;
  created_at: Generated<Date | string>;
}

/** Table: public.reports */
export interface ReportsTable {
  id: Generated<string>;
  reporter_id: string;
  target_type: string;
  target_id: string;
  reason_code: string;
  note: string | null;
  status: Generated<string>;
  resolved_by: string | null;
  resolved_at: Date | string | null;
  created_at: Generated<Date | string>;
}

/** Table: public.social_follows */
export interface SocialFollowsTable {
  follower_id: string;
  followee_id: string;
  created_at: Generated<Date | string>;
}

/** Table: public.stories */
export interface StoriesTable {
  id: Generated<string>;
  author_id: string;
  slug: string;
  title: string;
  category: string;
  origin_declaration: string;
  source_note: string | null;
  location_type: string;
  display_geog: string;
  unlock_radius_m: number;
  h3_res7: string;
  h3_res9: string;
  province_code: string;
  ward_code: string | null;
  ward_display_name: string;
  place_label: string;
  hook_preview_content: string;
  word_count: number;
  reading_time_sec: number;
  price_dom_lua: Generated<number>;
  price_xu_vang: Generated<number>;
  is_premium: Generated<boolean>;
  cover_image_url: string | null;
  media_assets: Generated<Record<string, unknown> | unknown[]>;
  status: Generated<string>;
  removed_reason: string | null;
  unlock_count: Generated<number>;
  complete_read_count: Generated<number>;
  reaction_count: Generated<number>;
  comment_count: Generated<number>;
  trending_score: Generated<number>;
  published_at: Date | string | null;
  created_at: Generated<Date | string>;
  updated_at: Generated<Date | string>;
}

/** Table: public.story_bodies */
export interface StoryBodiesTable {
  story_id: string;
  full_body_content: string;
  pending_revision_json: Record<string, unknown> | unknown[] | null;
}

/** Table: public.story_embeddings */
export interface StoryEmbeddingsTable {
  story_id: string;
  model_name: Generated<string>;
  embedding: string;
}

/** Table: public.story_locations_private */
export interface StoryLocationsPrivateTable {
  story_id: string;
  raw_submitted_geog: string;
  author_location_note: string | null;
  editor_telemetry: Generated<Record<string, unknown> | unknown[]>;
}

/** Table: public.story_reactions */
export interface StoryReactionsTable {
  user_id: string;
  story_id: string;
  reaction_type: string;
  created_at: Generated<Date | string>;
}

/** Table: public.story_unlocks */
export interface StoryUnlocksTable {
  id: Generated<string>;
  user_id: string;
  story_id: string;
  unlock_method: string;
  amount_paid: Generated<number>;
  stamp_label: string | null;
  unlocked_at: Generated<Date | string>;
}

/** Table: public.user_blocks */
export interface UserBlocksTable {
  blocker_id: string;
  blocked_id: string;
  created_at: Generated<Date | string>;
}

/** Table: public.user_consents */
export interface UserConsentsTable {
  id: Generated<string>;
  user_id: string;
  consent_type: string;
  policy_version: string;
  granted: boolean;
  created_at: Generated<Date | string>;
}

/** Table: public.user_last_checkins */
export interface UserLastCheckinsTable {
  user_id: string;
  last_geog: string;
  last_accuracy_m: number | null;
  last_checked_at: Date | string;
  spoof_flag_count: Generated<number>;
}

/** Table: public.user_quest_claims */
export interface UserQuestClaimsTable {
  user_id: string;
  quest_code: string;
  claim_date: Date | string;
  seq: Generated<number>;
  created_at: Generated<Date | string>;
}

/** Table: public.user_streaks */
export interface UserStreaksTable {
  user_id: string;
  current_streak: Generated<number>;
  last_checkin_date: Date | string | null;
}

/** Table: public.users */
export interface UsersTable {
  id: Generated<string>;
  username: string;
  display_name: string;
  email: string | null;
  avatar_url: string | null;
  bio: string | null;
  role: Generated<string>;
  status: Generated<string>;
  is_creator: Generated<boolean>;
  is_system_account: Generated<boolean>;
  is_founding_creator: Generated<boolean>;
  trust_level: Generated<number>;
  phone_hash: string | null;
  phone_encrypted: Uint8Array | null;
  phone_verified_at: Date | string | null;
  age_confirmed_at: Date | string | null;
  posting_suspended_until: Date | string | null;
  referral_code: string;
  referred_by: string | null;
  created_at: Generated<Date | string>;
  last_active_at: Date | string | null;
  deleted_at: Date | string | null;
}

/** Table: public.wallet_ledger_entries */
export interface WalletLedgerEntriesTable {
  id: Generated<string>;
  user_id: string;
  currency_type: string;
  delta_amount: number;
  balance_after: number;
  tx_type: string;
  reference_type: string | null;
  reference_id: string | null;
  idempotency_key: string;
  created_at: Generated<Date | string>;
}

/** Table: public.wallets */
export interface WalletsTable {
  user_id: string;
  dom_lua_balance: Generated<number>;
  xu_vang_balance: Generated<number>;
  ngoc_ke_balance: Generated<number>;
  ngoc_ke_pending: Generated<number>;
  updated_at: Generated<Date | string>;
}

export interface DB {
  admin_audit_logs: AdminAuditLogsTable;
  analytics_events: AnalyticsEventsTable;
  auth_identities: AuthIdentitiesTable;
  bookmarks: BookmarksTable;
  comments: CommentsTable;
  compliance_account_archives: ComplianceAccountArchivesTable;
  compliance_security_logs: ComplianceSecurityLogsTable;
  map_province_clusters: MapProvinceClustersTable;
  moderation_jobs: ModerationJobsTable;
  moderation_training_samples: ModerationTrainingSamplesTable;
  pioneer_rewards: PioneerRewardsTable;
  provinces: ProvincesTable;
  push_tokens: PushTokensTable;
  quest_definitions: QuestDefinitionsTable;
  reading_progress: ReadingProgressTable;
  referrals: ReferralsTable;
  refresh_tokens: RefreshTokensTable;
  reports: ReportsTable;
  social_follows: SocialFollowsTable;
  stories: StoriesTable;
  story_bodies: StoryBodiesTable;
  story_embeddings: StoryEmbeddingsTable;
  story_locations_private: StoryLocationsPrivateTable;
  story_reactions: StoryReactionsTable;
  story_unlocks: StoryUnlocksTable;
  user_blocks: UserBlocksTable;
  user_consents: UserConsentsTable;
  user_last_checkins: UserLastCheckinsTable;
  user_quest_claims: UserQuestClaimsTable;
  user_streaks: UserStreaksTable;
  users: UsersTable;
  wallet_ledger_entries: WalletLedgerEntriesTable;
  wallets: WalletsTable;
}
