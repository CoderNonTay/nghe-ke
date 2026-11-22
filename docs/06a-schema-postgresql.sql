-- =====================================================================
-- NGHE KỂ — SCHEMA POSTGRESQL (bản tham chiếu cho migration đầu tiên)
-- Phiên bản 1.0 — 16/11/2026
--
-- Yêu cầu : PostgreSQL 16+ với extension postgis, vector (pgvector), citext
-- Quy ước : docs/10-quyet-dinh-ky-thuat-va-quy-uoc.md (KT-05, KT-14, KT-15, KT-16)
-- Giải thích thiết kế: docs/06-thiet-ke-co-so-du-lieu-va-api.md
--
-- Cấu trúc tệp:
--   PHẦN A — Phase 1A (ra mắt, chưa có tiền thật)
--   PHẦN B — Phase 1B (Xu Vàng, VIP, nhuận bút) — chỉ chạy khi mở tính năng
--
-- Các khối nằm giữa "-- @postgis-begin" và "-- @postgis-end" dùng hàm/chỉ mục
-- riêng của PostGIS.
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS citext;

-- =====================================================================
-- PHẦN A — PHASE 1A
-- =====================================================================

-- ---------------------------------------------------------------------
-- A1. Tài khoản & xác thực
-- ---------------------------------------------------------------------

-- Xóa tài khoản = xóa trắng dữ liệu cá nhân trên dòng này và đặt status = 'DELETED'.
-- KHÔNG xóa dòng, để sổ cái và truyện đã ẩn danh vẫn giữ được khóa ngoại.
CREATE TABLE users (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username                citext NOT NULL UNIQUE,
    display_name            varchar(60) NOT NULL,
    email                   citext UNIQUE,
    avatar_url              text,
    bio                     varchar(300),
    role                    varchar(16) NOT NULL DEFAULT 'MEMBER'
                            CHECK (role IN ('MEMBER', 'MODERATOR', 'ADMIN')),
    status                  varchar(16) NOT NULL DEFAULT 'ACTIVE'
                            CHECK (status IN ('ACTIVE', 'SUSPENDED', 'DELETED')),
    is_creator              boolean NOT NULL DEFAULT false,
    is_system_account       boolean NOT NULL DEFAULT false,   -- tài khoản ban biên tập
    is_founding_creator     boolean NOT NULL DEFAULT false,   -- "Người Giữ Lửa sáng lập"
    trust_level             smallint NOT NULL DEFAULT 0 CHECK (trust_level BETWEEN 0 AND 2),
    phone_hash              varchar(64) UNIQUE,               -- HMAC-SHA256 với pepper, để kiểm tra trùng
    phone_encrypted         bytea,                            -- mã hóa ở tầng ứng dụng
    phone_verified_at       timestamptz,
    age_confirmed_at        timestamptz,                      -- xác nhận đủ 16 tuổi
    posting_suspended_until timestamptz,
    referral_code           varchar(12) NOT NULL UNIQUE,
    referred_by             uuid REFERENCES users(id),
    created_at              timestamptz NOT NULL DEFAULT now(),
    last_active_at          timestamptz,
    deleted_at              timestamptz
);

CREATE TABLE auth_identities (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          uuid NOT NULL REFERENCES users(id),
    provider         varchar(16) NOT NULL CHECK (provider IN ('GOOGLE', 'APPLE')),
    provider_subject varchar(255) NOT NULL,
    created_at       timestamptz NOT NULL DEFAULT now(),
    UNIQUE (provider, provider_subject)
);
CREATE INDEX idx_auth_identities_user ON auth_identities (user_id);

CREATE TABLE refresh_tokens (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id      uuid NOT NULL REFERENCES users(id),
    family_id    uuid NOT NULL,                 -- cùng một chuỗi xoay vòng
    token_hash   varchar(64) NOT NULL UNIQUE,
    device_label varchar(120),
    expires_at   timestamptz NOT NULL,
    revoked_at   timestamptz,
    created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);
CREATE INDEX idx_refresh_tokens_family ON refresh_tokens (family_id);

-- Bằng chứng đồng ý theo Luật Bảo vệ dữ liệu cá nhân: mỗi lần đồng ý/rút lại ghi một dòng.
CREATE TABLE user_consents (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        uuid NOT NULL REFERENCES users(id),
    consent_type   varchar(24) NOT NULL
                   CHECK (consent_type IN ('TERMS', 'PRIVACY', 'LOCATION', 'PUSH')),
    policy_version varchar(16) NOT NULL,
    granted        boolean NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_user_consents_user ON user_consents (user_id, consent_type, created_at DESC);

CREATE TABLE push_tokens (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    uuid NOT NULL REFERENCES users(id),
    token      varchar(255) NOT NULL UNIQUE,
    platform   varchar(8) NOT NULL CHECK (platform IN ('IOS', 'ANDROID')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_push_tokens_user ON push_tokens (user_id);

-- ---------------------------------------------------------------------
-- A2. Địa giới hành chính (34 tỉnh/thành từ 01/7/2025, không còn cấp huyện)
-- Đối chiếu mã với Quyết định 19/2025/QĐ-TTg trước khi dùng cho production.
-- ---------------------------------------------------------------------

CREATE TABLE provinces (
    code        varchar(2) PRIMARY KEY,
    name        varchar(60) NOT NULL,
    unit_type   varchar(12) NOT NULL CHECK (unit_type IN ('TINH', 'THANH_PHO')),
    merged_from varchar(160),
    center_lat  double precision NOT NULL,
    center_lng  double precision NOT NULL
);

INSERT INTO provinces (code, name, unit_type, merged_from, center_lat, center_lng) VALUES
    ('01', 'Hà Nội',          'THANH_PHO', NULL,                                                21.0285, 105.8542),
    ('04', 'Cao Bằng',        'TINH',      NULL,                                                22.6657, 106.2579),
    ('08', 'Tuyên Quang',     'TINH',      'Tuyên Quang, Hà Giang',                             21.8236, 105.2142),
    ('11', 'Điện Biên',       'TINH',      NULL,                                                21.3860, 103.0230),
    ('12', 'Lai Châu',        'TINH',      NULL,                                                22.3964, 103.4582),
    ('14', 'Sơn La',          'TINH',      NULL,                                                21.3256, 103.9188),
    ('15', 'Lào Cai',         'TINH',      'Lào Cai, Yên Bái',                                  22.4856, 103.9707),
    ('19', 'Thái Nguyên',     'TINH',      'Thái Nguyên, Bắc Kạn',                              21.5942, 105.8482),
    ('20', 'Lạng Sơn',        'TINH',      NULL,                                                21.8537, 106.7615),
    ('22', 'Quảng Ninh',      'TINH',      NULL,                                                20.9599, 107.0425),
    ('24', 'Bắc Ninh',        'TINH',      'Bắc Ninh, Bắc Giang',                               21.1861, 106.0763),
    ('25', 'Phú Thọ',         'TINH',      'Phú Thọ, Vĩnh Phúc, Hòa Bình',                      21.3227, 105.4020),
    ('31', 'Hải Phòng',       'THANH_PHO', 'Hải Phòng, Hải Dương',                              20.8449, 106.6881),
    ('33', 'Hưng Yên',        'TINH',      'Hưng Yên, Thái Bình',                               20.6464, 106.0511),
    ('37', 'Ninh Bình',       'TINH',      'Ninh Bình, Hà Nam, Nam Định',                       20.2506, 105.9745),
    ('38', 'Thanh Hóa',       'TINH',      NULL,                                                19.8067, 105.7852),
    ('40', 'Nghệ An',         'TINH',      NULL,                                                18.6796, 105.6813),
    ('42', 'Hà Tĩnh',         'TINH',      NULL,                                                18.3428, 105.9057),
    ('44', 'Quảng Trị',       'TINH',      'Quảng Trị, Quảng Bình',                             16.8163, 107.1003),
    ('46', 'Huế',             'THANH_PHO', NULL,                                                16.4637, 107.5909),
    ('48', 'Đà Nẵng',         'THANH_PHO', 'Đà Nẵng, Quảng Nam',                                16.0544, 108.2022),
    ('51', 'Quảng Ngãi',      'TINH',      'Quảng Ngãi, Kon Tum',                               15.1214, 108.8044),
    ('52', 'Gia Lai',         'TINH',      'Gia Lai, Bình Định',                                13.9833, 108.0000),
    ('56', 'Khánh Hòa',       'TINH',      'Khánh Hòa, Ninh Thuận',                             12.2388, 109.1967),
    ('66', 'Đắk Lắk',         'TINH',      'Đắk Lắk, Phú Yên',                                  12.6667, 108.0500),
    ('68', 'Lâm Đồng',        'TINH',      'Lâm Đồng, Đắk Nông, Bình Thuận',                    11.9404, 108.4583),
    ('75', 'Đồng Nai',        'TINH',      'Đồng Nai, Bình Phước',                              10.9574, 106.8427),
    ('79', 'Hồ Chí Minh',     'THANH_PHO', 'TP. Hồ Chí Minh, Bình Dương, Bà Rịa – Vũng Tàu',    10.7769, 106.7009),
    ('80', 'Tây Ninh',        'TINH',      'Tây Ninh, Long An',                                 11.3352, 106.1099),
    ('82', 'Đồng Tháp',       'TINH',      'Đồng Tháp, Tiền Giang',                             10.4550, 105.6327),
    ('86', 'Vĩnh Long',       'TINH',      'Vĩnh Long, Bến Tre, Trà Vinh',                      10.2537, 105.9722),
    ('91', 'An Giang',        'TINH',      'An Giang, Kiên Giang',                              10.3864, 105.4352),
    ('92', 'Cần Thơ',         'THANH_PHO', 'Cần Thơ, Sóc Trăng, Hậu Giang',                     10.0452, 105.7469),
    ('96', 'Cà Mau',          'TINH',      'Cà Mau, Bạc Liêu',                                   9.1768, 105.1524);

-- ---------------------------------------------------------------------
-- A3. Truyện & không gian địa lý
-- ---------------------------------------------------------------------

-- Bảng công khai. KHÔNG chứa tọa độ gốc và KHÔNG chứa toàn văn truyện.
CREATE TABLE stories (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id            uuid NOT NULL REFERENCES users(id),
    slug                 varchar(140) NOT NULL UNIQUE,           -- dùng cho trang web SEO
    title                varchar(120) NOT NULL,
    category             varchar(24) NOT NULL
                         CHECK (category IN ('CULTURE_HISTORY', 'STREET_LIFE', 'LEGEND_MYSTERY')),
    origin_declaration   varchar(24) NOT NULL
                         CHECK (origin_declaration IN ('REAL_HISTORICAL', 'ORAL_FOLKLORE', 'INSPIRED_FICTION')),
    source_note          varchar(500),                           -- nguồn tham khảo, bắt buộc với REAL_HISTORICAL
    location_type        varchar(24) NOT NULL
                         CHECK (location_type IN ('PUBLIC_LANDMARK', 'FUZZY_ZONE')),
    display_geog         geography(Point, 4326) NOT NULL,        -- tọa độ ĐÃ làm mờ (nếu là vùng mờ)
    unlock_radius_m      integer NOT NULL CHECK (unlock_radius_m BETWEEN 50 AND 1000),
    h3_res7              varchar(16) NOT NULL,
    h3_res9              varchar(16) NOT NULL,
    province_code        varchar(2) NOT NULL REFERENCES provinces(code),
    ward_code            varchar(16),
    ward_display_name    varchar(80) NOT NULL,
    place_label          varchar(120) NOT NULL,                  -- "Khu vực Hồ Xuân Hương"
    hook_preview_content text NOT NULL,                          -- đoạn đọc thử miễn phí
    word_count           integer NOT NULL CHECK (word_count > 0),
    reading_time_sec     integer NOT NULL CHECK (reading_time_sec > 0),
    price_dom_lua        integer NOT NULL DEFAULT 20 CHECK (price_dom_lua >= 0),
    price_xu_vang        integer NOT NULL DEFAULT 10 CHECK (price_xu_vang >= 0),
    is_premium           boolean NOT NULL DEFAULT false,         -- "Truyện Tuyển Chọn" (Phase 1B)
    cover_image_url      text,
    media_assets         jsonb NOT NULL DEFAULT '{}'::jsonb,     -- chờ sẵn cho Phase 1.5 (audio)
    status               varchar(24) NOT NULL DEFAULT 'DRAFT'
                         CHECK (status IN ('DRAFT', 'PENDING_MODERATION', 'NEEDS_REVISION',
                                           'PUBLISHED', 'REJECTED', 'HIDDEN_PENDING_REVIEW', 'REMOVED')),
    removed_reason       varchar(200),
    unlock_count         integer NOT NULL DEFAULT 0,
    complete_read_count  integer NOT NULL DEFAULT 0,
    reaction_count       integer NOT NULL DEFAULT 0,
    comment_count        integer NOT NULL DEFAULT 0,
    trending_score       double precision NOT NULL DEFAULT 0,
    published_at         timestamptz,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_stories_author ON stories (author_id, created_at DESC);
CREATE INDEX idx_stories_published ON stories (published_at DESC) WHERE status = 'PUBLISHED';
CREATE INDEX idx_stories_province ON stories (province_code) WHERE status = 'PUBLISHED';
CREATE INDEX idx_stories_province_ward ON stories (province_code, ward_code) WHERE status = 'PUBLISHED' AND ward_code IS NOT NULL;
CREATE INDEX idx_stories_h3_res7 ON stories (h3_res7) WHERE status = 'PUBLISHED';
CREATE INDEX idx_stories_trending ON stories (trending_score DESC) WHERE status = 'PUBLISHED';

-- @postgis-begin
CREATE INDEX idx_stories_display_geog ON stories USING GIST (display_geog);
-- @postgis-end

-- Toàn văn truyện, tách riêng để một câu SELECT * trên stories không bao giờ lộ phần trả phí.
-- Chỉ service mở khóa và service kiểm duyệt được đọc bảng này.
CREATE TABLE story_bodies (
    story_id              uuid PRIMARY KEY REFERENCES stories(id) ON DELETE CASCADE,
    full_body_content     text NOT NULL,
    pending_revision_json jsonb
);

-- Tọa độ gốc do tác giả chấm. Chỉ Admin và service kiểm duyệt được đọc.
CREATE TABLE story_locations_private (
    story_id             uuid PRIMARY KEY REFERENCES stories(id) ON DELETE CASCADE,
    raw_submitted_geog   geography(Point, 4326) NOT NULL,
    author_location_note varchar(300),
    editor_telemetry     jsonb NOT NULL DEFAULT '{}'::jsonb      -- paste_ratio, thời gian soạn…
);

CREATE TABLE story_embeddings (
    story_id   uuid PRIMARY KEY REFERENCES stories(id) ON DELETE CASCADE,
    model_name varchar(60) NOT NULL DEFAULT 'bge-m3',
    embedding  vector(1024) NOT NULL
);
CREATE INDEX idx_story_embeddings_hnsw ON story_embeddings USING hnsw (embedding vector_cosine_ops);

-- ---------------------------------------------------------------------
-- A4. Mở khóa, vị trí, tiến độ đọc
-- ---------------------------------------------------------------------

CREATE TABLE story_unlocks (
    id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       uuid NOT NULL REFERENCES users(id),
    story_id      uuid NOT NULL REFERENCES stories(id),
    unlock_method varchar(24) NOT NULL
                  CHECK (unlock_method IN ('GPS_DIRECT', 'WALK_BY_POCKET', 'DOM_LUA',
                                           'XU_VANG', 'VIP_PASS', 'PARTNER_QR', 'SYSTEM_GRANT')),
    amount_paid   integer NOT NULL DEFAULT 0 CHECK (amount_paid >= 0),
    stamp_label   varchar(120),             -- "Đã thu thập thực địa tại <phường/xã>" — chỉ cấp phường, không tọa độ
    unlocked_at   timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, story_id)              -- không bao giờ trừ điểm hai lần cho cùng một truyện
);
CREATE INDEX idx_story_unlocks_user ON story_unlocks (user_id, unlocked_at DESC);
CREATE INDEX idx_story_unlocks_story ON story_unlocks (story_id);

-- Đúng MỘT dòng cho mỗi người dùng: lần quét GPS gần nhất, để tính vận tốc chống giả mạo.
-- Không lưu lịch sử di chuyển. Tác vụ định kỳ xóa dòng quá 30 ngày.
CREATE TABLE user_last_checkins (
    user_id         uuid PRIMARY KEY REFERENCES users(id),
    last_geog       geography(Point, 4326) NOT NULL,
    last_accuracy_m integer,
    last_checked_at timestamptz NOT NULL,
    spoof_flag_count integer NOT NULL DEFAULT 0
);

CREATE TABLE reading_progress (
    user_id        uuid NOT NULL REFERENCES users(id),
    story_id       uuid NOT NULL REFERENCES stories(id),
    max_scroll_pct smallint NOT NULL DEFAULT 0 CHECK (max_scroll_pct BETWEEN 0 AND 100),
    dwell_seconds  integer NOT NULL DEFAULT 0 CHECK (dwell_seconds >= 0),
    completed_at   timestamptz,
    updated_at     timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, story_id)
);

CREATE TABLE bookmarks (
    user_id    uuid NOT NULL REFERENCES users(id),
    story_id   uuid NOT NULL REFERENCES stories(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, story_id)
);

-- ---------------------------------------------------------------------
-- A5. Mạng xã hội
-- ---------------------------------------------------------------------

CREATE TABLE social_follows (
    follower_id uuid NOT NULL REFERENCES users(id),
    followee_id uuid NOT NULL REFERENCES users(id),
    created_at  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (follower_id, followee_id),
    CHECK (follower_id <> followee_id)
);
CREATE INDEX idx_social_follows_followee ON social_follows (followee_id);

CREATE TABLE story_reactions (
    user_id       uuid NOT NULL REFERENCES users(id),
    story_id      uuid NOT NULL REFERENCES stories(id),
    reaction_type varchar(16) NOT NULL
                  CHECK (reaction_type IN ('CAPTIVATING', 'NOSTALGIC', 'CHILLING')),
    created_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, story_id)
);
CREATE INDEX idx_story_reactions_story ON story_reactions (story_id);

CREATE TABLE comments (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id        uuid NOT NULL REFERENCES stories(id),
    user_id         uuid NOT NULL REFERENCES users(id),
    parent_id       uuid REFERENCES comments(id),
    body            varchar(1000) NOT NULL,
    is_spoiler_zone boolean NOT NULL DEFAULT true,   -- true: chỉ người đã mở khóa mới thấy
    status          varchar(16) NOT NULL DEFAULT 'VISIBLE'
                    CHECK (status IN ('VISIBLE', 'HIDDEN_AUTO', 'HIDDEN_MOD', 'DELETED')),
    report_count    integer NOT NULL DEFAULT 0,
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_comments_story ON comments (story_id, is_spoiler_zone, created_at DESC);
CREATE INDEX idx_comments_user ON comments (user_id, created_at DESC);

CREATE TABLE user_blocks (
    blocker_id uuid NOT NULL REFERENCES users(id),
    blocked_id uuid NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id)
);

CREATE TABLE reports (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id uuid NOT NULL REFERENCES users(id),
    target_type varchar(12) NOT NULL CHECK (target_type IN ('STORY', 'COMMENT', 'USER')),
    target_id   uuid NOT NULL,
    reason_code varchar(24) NOT NULL
                CHECK (reason_code IN ('ABOUT_ME_OR_MY_PLACE', 'ILLEGAL', 'DEFAMATION', 'SPAM',
                                       'AI_SLOP', 'PLAGIARISM', 'WRONG_LOCATION',
                                       'FACT_CORRECTION', 'OTHER')),
    note        varchar(1000),
    status      varchar(24) NOT NULL DEFAULT 'OPEN'
                CHECK (status IN ('OPEN', 'RESOLVED_ACTIONED', 'RESOLVED_DISMISSED')),
    resolved_by uuid REFERENCES users(id),
    resolved_at timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (reporter_id, target_type, target_id)
);
CREATE INDEX idx_reports_open ON reports (created_at) WHERE status = 'OPEN';
CREATE INDEX idx_reports_target ON reports (target_type, target_id);

-- ---------------------------------------------------------------------
-- A6. Kiểm duyệt
-- ---------------------------------------------------------------------

CREATE TABLE moderation_jobs (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    story_id            uuid NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    job_status          varchar(12) NOT NULL DEFAULT 'QUEUED'
                        CHECK (job_status IN ('QUEUED', 'LEASED', 'SCORED', 'DONE', 'FAILED')),
    leased_by           varchar(60),
    lease_until         timestamptz,
    attempts            integer NOT NULL DEFAULT 0,
    tier_flags          jsonb NOT NULL DEFAULT '{}'::jsonb,     -- cờ hành vi và trùng lặp
    max_similarity      real,
    ai_model            varchar(80),
    ai_scores_json      jsonb,
    ai_verdict          varchar(12) CHECK (ai_verdict IN ('APPROVE', 'REVIEW', 'REVISE', 'REJECT')),
    system_decision     varchar(12) CHECK (system_decision IN ('APPROVE', 'REVIEW', 'REVISE', 'REJECT')),
    human_final_verdict varchar(12) CHECK (human_final_verdict IN ('APPROVE', 'REVISE', 'REJECT')),
    human_reason_code   varchar(8),
    human_note          varchar(1000),
    reviewed_by         uuid REFERENCES users(id),
    reviewed_at         timestamptz,
    created_at          timestamptz NOT NULL DEFAULT now()
);
-- Mỗi truyện chỉ có tối đa một việc kiểm duyệt đang mở.
CREATE UNIQUE INDEX uq_moderation_jobs_open
    ON moderation_jobs (story_id) WHERE job_status IN ('QUEUED', 'LEASED', 'SCORED');
CREATE INDEX idx_moderation_jobs_queue ON moderation_jobs (job_status, created_at);

-- Cách worker "nhận khoán" một lô việc (đặt trong MỘT câu lệnh để không tranh chấp):
--   UPDATE moderation_jobs
--      SET job_status = 'LEASED', leased_by = $1,
--          lease_until = now() + interval '5 minutes', attempts = attempts + 1
--    WHERE id IN (
--          SELECT id FROM moderation_jobs
--           WHERE job_status = 'QUEUED'
--              OR (job_status = 'LEASED' AND lease_until < now())
--           ORDER BY created_at
--           LIMIT 10
--           FOR UPDATE SKIP LOCKED)
--   RETURNING *;

-- Dữ liệu vàng cho việc cải tiến prompt và fine-tune sau này.
CREATE TABLE moderation_training_samples (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id         uuid NOT NULL REFERENCES moderation_jobs(id) ON DELETE CASCADE,
    story_snapshot jsonb NOT NULL,          -- tiêu đề, nội dung, tỉnh, nhãn — KHÔNG có định danh tác giả
    ai_output      jsonb,
    human_verdict  varchar(12) NOT NULL,
    human_reason   varchar(1000),
    ai_agreed      boolean NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE admin_audit_logs (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id    uuid NOT NULL REFERENCES users(id),
    action      varchar(60) NOT NULL,
    target_type varchar(24),
    target_id   uuid,
    detail      jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_admin_audit_logs_time ON admin_audit_logs (created_at DESC);

-- ---------------------------------------------------------------------
-- A7. Ví & sổ cái
-- ---------------------------------------------------------------------

CREATE TABLE wallets (
    user_id          uuid PRIMARY KEY REFERENCES users(id),
    dom_lua_balance  integer NOT NULL DEFAULT 0,
    xu_vang_balance  integer NOT NULL DEFAULT 0,      -- dùng từ Phase 1B
    ngoc_ke_balance  integer NOT NULL DEFAULT 0,      -- dùng từ Phase 1B (đã qua kỳ giữ, rút được)
    ngoc_ke_pending  integer NOT NULL DEFAULT 0,      -- dùng từ Phase 1B (đang trong kỳ giữ)
    updated_at       timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT chk_non_negative_balances
        CHECK (dom_lua_balance >= 0 AND xu_vang_balance >= 0
               AND ngoc_ke_balance >= 0 AND ngoc_ke_pending >= 0)
);

-- Sổ cái chỉ-ghi-thêm. Mọi thay đổi số dư đều có đúng một dòng ở đây.
CREATE TABLE wallet_ledger_entries (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         uuid NOT NULL REFERENCES users(id),
    currency_type   varchar(16) NOT NULL
                    CHECK (currency_type IN ('DOM_LUA', 'XU_VANG', 'NGOC_KE', 'NGOC_KE_PENDING')),
    delta_amount    integer NOT NULL,
    balance_after   integer NOT NULL CHECK (balance_after >= 0),
    tx_type         varchar(32) NOT NULL,   -- QUEST_REWARD, UNLOCK_SPEND, REFERRAL_REWARD, IAP_PURCHASE, TIP…
    reference_type  varchar(24),
    reference_id    varchar(64),
    idempotency_key varchar(120) NOT NULL UNIQUE,
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_ledger_user ON wallet_ledger_entries (user_id, created_at DESC);

CREATE FUNCTION forbid_ledger_mutation() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'LEDGER_IS_APPEND_ONLY';
END;
$$;

CREATE TRIGGER trg_ledger_append_only
    BEFORE UPDATE OR DELETE ON wallet_ledger_entries
    FOR EACH ROW EXECUTE FUNCTION forbid_ledger_mutation();

-- Cửa DUY NHẤT để thay đổi số dư (KT-16). Gọi bên trong giao dịch của nghiệp vụ.
--   * Khóa dòng ví để tuần tự hóa mọi biến động của cùng một người dùng.
--   * Gọi lại với cùng idempotency_key thì không làm gì và trả về số dư của lần đầu.
--   * Số dư âm → lỗi INSUFFICIENT_BALANCE, giao dịch bên ngoài phải rollback.
--   * Đốm Lửa cộng thêm bị chặn ở trần 300 (PRD mục 4.2); phần vượt trần bị bỏ.
CREATE FUNCTION wallet_apply(
    p_user_id         uuid,
    p_currency        varchar,
    p_delta           integer,
    p_tx_type         varchar,
    p_reference_type  varchar,
    p_reference_id    varchar,
    p_idempotency_key varchar
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
    c_dom_lua_cap CONSTANT integer := 300;
    v_current     integer;
    v_new         integer;
    v_replayed    integer;
BEGIN
    IF p_delta = 0 THEN
        RAISE EXCEPTION 'WALLET_ZERO_DELTA';
    END IF;

    SELECT CASE p_currency
               WHEN 'DOM_LUA'         THEN dom_lua_balance
               WHEN 'XU_VANG'         THEN xu_vang_balance
               WHEN 'NGOC_KE'         THEN ngoc_ke_balance
               WHEN 'NGOC_KE_PENDING' THEN ngoc_ke_pending
           END
      INTO v_current
      FROM wallets
     WHERE user_id = p_user_id
       FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'WALLET_NOT_FOUND';
    END IF;
    IF v_current IS NULL THEN
        RAISE EXCEPTION 'WALLET_UNKNOWN_CURRENCY';
    END IF;

    SELECT balance_after INTO v_replayed
      FROM wallet_ledger_entries
     WHERE idempotency_key = p_idempotency_key;
    IF FOUND THEN
        RETURN v_replayed;
    END IF;

    v_new := v_current + p_delta;
    IF v_new < 0 THEN
        RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
    END IF;
    IF p_currency = 'DOM_LUA' AND p_delta > 0 AND v_new > c_dom_lua_cap THEN
        v_new := GREATEST(v_current, c_dom_lua_cap);
    END IF;

    UPDATE wallets
       SET dom_lua_balance = CASE WHEN p_currency = 'DOM_LUA'         THEN v_new ELSE dom_lua_balance END,
           xu_vang_balance = CASE WHEN p_currency = 'XU_VANG'         THEN v_new ELSE xu_vang_balance END,
           ngoc_ke_balance = CASE WHEN p_currency = 'NGOC_KE'         THEN v_new ELSE ngoc_ke_balance END,
           ngoc_ke_pending = CASE WHEN p_currency = 'NGOC_KE_PENDING' THEN v_new ELSE ngoc_ke_pending END,
           updated_at      = now()
     WHERE user_id = p_user_id;

    INSERT INTO wallet_ledger_entries
        (user_id, currency_type, delta_amount, balance_after, tx_type,
         reference_type, reference_id, idempotency_key)
    VALUES
        (p_user_id, p_currency, v_new - v_current, v_new, p_tx_type,
         p_reference_type, p_reference_id, p_idempotency_key);

    RETURN v_new;
END;
$$;

-- Trình tự mở khóa từ xa bằng Đốm Lửa (đặt trong MỘT giao dịch):
--   1. INSERT INTO story_unlocks (...) ON CONFLICT (user_id, story_id) DO NOTHING RETURNING id;
--      Không trả về dòng nào → đã mở khóa từ trước → COMMIT, không trừ điểm.
--   2. SELECT wallet_apply($user, 'DOM_LUA', -price, 'UNLOCK_SPEND', 'STORY', $story,
--                          'unlock:' || $user || ':' || $story);
--      Lỗi INSUFFICIENT_BALANCE → ROLLBACK (dòng story_unlocks cũng biến mất).
--   3. UPDATE stories SET unlock_count = unlock_count + 1 WHERE id = $story;
--   4. COMMIT, rồi mới trả toàn văn từ story_bodies.

-- ---------------------------------------------------------------------
-- A8. Nhiệm vụ, điểm danh, mời bạn
-- ---------------------------------------------------------------------

CREATE TABLE quest_definitions (
    code           varchar(32) PRIMARY KEY,
    title          varchar(120) NOT NULL,
    reward_dom_lua integer NOT NULL CHECK (reward_dom_lua > 0),
    daily_limit    smallint NOT NULL DEFAULT 1 CHECK (daily_limit > 0),
    is_active      boolean NOT NULL DEFAULT true
);

INSERT INTO quest_definitions (code, title, reward_dom_lua, daily_limit, is_active) VALUES
    ('DAILY_CHECKIN',  'Điểm danh hằng ngày',                 5,  1, true),
    ('STREAK_7_BONUS', 'Thưởng chuỗi 7 ngày liên tiếp',       25, 1, true),
    ('READ_COMPLETE',  'Đọc trọn vẹn một câu chuyện',         5,  1, true),
    ('SHARE_CARD',     'Chia sẻ thẻ truyện',                  5,  1, true),
    ('WALK_BY_SCAN',   'Quét và bỏ túi truyện ngoài thực địa', 10, 1, true),
    ('REWARDED_AD',    'Xem quảng cáo nhận thưởng',           10, 5, false);  -- bật ở Phase 1B

-- claim_date tính theo múi giờ Asia/Ho_Chi_Minh (KT-15).
CREATE TABLE user_quest_claims (
    user_id    uuid NOT NULL REFERENCES users(id),
    quest_code varchar(32) NOT NULL REFERENCES quest_definitions(code),
    claim_date date NOT NULL,
    seq        smallint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, quest_code, claim_date, seq)
);

CREATE TABLE user_streaks (
    user_id           uuid PRIMARY KEY REFERENCES users(id),
    current_streak    integer NOT NULL DEFAULT 0,
    last_checkin_date date
);

-- Thưởng mời bạn: chỉ ghi nhận khi người được mời đã xác thực SĐT và mở khóa truyện đầu tiên.
CREATE TABLE referrals (
    invitee_id  uuid PRIMARY KEY REFERENCES users(id),
    inviter_id  uuid NOT NULL REFERENCES users(id),
    rewarded_at timestamptz,
    created_at  timestamptz NOT NULL DEFAULT now(),
    CHECK (invitee_id <> inviter_id)
);
CREATE INDEX idx_referrals_inviter ON referrals (inviter_id, rewarded_at);

-- Thưởng "Người Khai Mở": truyện đầu tiên được duyệt trong một ô H3 cấp 7 chưa có truyện nào.
CREATE TABLE pioneer_rewards (
    h3_res7    varchar(16) PRIMARY KEY,
    story_id   uuid NOT NULL REFERENCES stories(id),
    user_id    uuid NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------
-- A9. Đo lường nội bộ (KT-11). Không ghi tọa độ; chỉ ghi mã tỉnh trong props.
-- ---------------------------------------------------------------------

CREATE TABLE analytics_events (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id    uuid,
    anon_id    varchar(64),
    event_name varchar(48) NOT NULL,
    props      jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_analytics_events_name_time ON analytics_events (event_name, created_at);
CREATE INDEX idx_analytics_events_user_time ON analytics_events (user_id, created_at);

-- ---------------------------------------------------------------------
-- A10. Gom cụm bản đồ theo tỉnh (zoom xa). Làm mới sau mỗi lần xuất bản/gỡ truyện.
-- ---------------------------------------------------------------------

-- @postgis-begin
CREATE MATERIALIZED VIEW map_province_clusters AS
SELECT s.province_code,
       count(*)      AS story_count,
       p.center_lat  AS center_lat,
       p.center_lng  AS center_lng
  FROM stories s
  JOIN provinces p ON p.code = s.province_code
 WHERE s.status = 'PUBLISHED'
 GROUP BY s.province_code, p.center_lat, p.center_lng;

CREATE UNIQUE INDEX uq_map_province_clusters ON map_province_clusters (province_code);
-- Làm mới: REFRESH MATERIALIZED VIEW CONCURRENTLY map_province_clusters;
-- @postgis-end

-- ---------------------------------------------------------------------
-- A11. Lưu trữ tuân thủ 24 tháng (Điều 27 Nghị định 147/2024 & Điều 26 NĐ 53/2022)
-- Chỉ phục vụ nghĩa vụ pháp lý; API ứng dụng không bao giờ đọc các bảng này
-- ngoại trừ kiểm tra chống lạm dụng SĐT vừa xóa để lách khóa quyền đăng.
-- Tác vụ định kỳ hằng đêm xóa cứng mọi dòng có purge_after < now().
-- ---------------------------------------------------------------------

CREATE TABLE compliance_account_archives (
    id                             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                        uuid NOT NULL REFERENCES users(id),
    username_encrypted             bytea,
    email_encrypted                bytea,
    provider_subjects_encrypted    bytea,
    phone_hash                     varchar(64),
    phone_encrypted                bytea,
    phone_verified_at              timestamptz,
    posting_suspended_until        timestamptz,
    was_account_suspended          boolean NOT NULL DEFAULT false,
    dismissed_urgent_reports_count integer NOT NULL DEFAULT 0 CHECK (dismissed_urgent_reports_count >= 0),
    phone_cooldown_until           timestamptz,
    archived_at                    timestamptz NOT NULL DEFAULT now(),
    purge_after                    timestamptz NOT NULL DEFAULT (now() + interval '24 months')
);
CREATE INDEX idx_compliance_archives_phone_hash ON compliance_account_archives (phone_hash) WHERE phone_hash IS NOT NULL;
CREATE INDEX idx_compliance_archives_purge ON compliance_account_archives (purge_after);

CREATE TABLE compliance_security_logs (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     uuid REFERENCES users(id),
    action_type varchar(32) NOT NULL
                CHECK (action_type IN ('SIGN_IN', 'SIGN_OUT', 'TOKEN_REFRESH_IP_CHANGE',
                                       'PHONE_VERIFIED', 'STORY_SUBMITTED', 'STORY_UPDATED',
                                       'COMMENT_POSTED', 'ACCOUNT_DELETED')),
    ip_address  inet,
    user_agent  varchar(300),
    reference_id uuid,
    created_at  timestamptz NOT NULL DEFAULT now(),
    purge_after timestamptz NOT NULL DEFAULT (now() + interval '24 months')
);
CREATE INDEX idx_compliance_logs_user_time ON compliance_security_logs (user_id, created_at DESC);
CREATE INDEX idx_compliance_logs_purge ON compliance_security_logs (purge_after);


-- =====================================================================
-- PHẦN B — PHASE 1B (chỉ chạy khi mở Xu Vàng, VIP, nhuận bút)
-- =====================================================================

CREATE TABLE iap_transactions (
    id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              uuid NOT NULL REFERENCES users(id),
    store                varchar(8) NOT NULL CHECK (store IN ('APPLE', 'GOOGLE')),
    product_id           varchar(80) NOT NULL,
    store_transaction_id varchar(120) NOT NULL UNIQUE,
    gross_amount_vnd     integer NOT NULL CHECK (gross_amount_vnd >= 0),
    net_amount_vnd       integer NOT NULL CHECK (net_amount_vnd >= 0),   -- tiền thực nhận từ Store
    xu_granted           integer NOT NULL DEFAULT 0,
    status               varchar(12) NOT NULL DEFAULT 'COMPLETED'
                         CHECK (status IN ('COMPLETED', 'REFUNDED')),
    event_payload        jsonb NOT NULL,
    purchased_at         timestamptz NOT NULL,
    refunded_at          timestamptz,
    created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_iap_transactions_user ON iap_transactions (user_id, purchased_at DESC);

CREATE TABLE vip_subscriptions (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                 uuid NOT NULL REFERENCES users(id),
    store                   varchar(8) NOT NULL CHECK (store IN ('APPLE', 'GOOGLE')),
    product_id              varchar(80) NOT NULL,
    original_transaction_id varchar(120) NOT NULL UNIQUE,
    status                  varchar(16) NOT NULL
                            CHECK (status IN ('ACTIVE', 'GRACE', 'EXPIRED', 'REFUNDED')),
    current_period_start    timestamptz NOT NULL,
    current_period_end      timestamptz NOT NULL,
    updated_at              timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_vip_subscriptions_user ON vip_subscriptions (user_id, current_period_end DESC);

-- Mỗi hội viên VIP chỉ sinh tối đa một phiếu đọc cho một truyện, trọn đời.
CREATE TABLE vip_read_logs (
    user_id       uuid NOT NULL REFERENCES users(id),
    story_id      uuid NOT NULL REFERENCES stories(id),
    period_month  date NOT NULL,            -- ngày đầu tháng của kỳ chia quỹ
    dwell_seconds integer NOT NULL CHECK (dwell_seconds >= 0),
    created_at    timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, story_id)
);
CREATE INDEX idx_vip_read_logs_period ON vip_read_logs (period_month, user_id);

-- Từng khoản nhuận bút phát sinh, kèm ngày được phép rút.
CREATE TABLE royalty_accruals (
    id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id               uuid NOT NULL REFERENCES users(id),
    source_type             varchar(16) NOT NULL CHECK (source_type IN ('XU_UNLOCK', 'TIP', 'VIP_POOL')),
    source_id               varchar(120) NOT NULL,
    ngoc_amount             integer NOT NULL CHECK (ngoc_amount > 0),
    available_at            timestamptz NOT NULL,      -- thời điểm phát sinh + 14 ngày
    status                  varchar(20) NOT NULL DEFAULT 'PENDING'
                            CHECK (status IN ('PENDING', 'AVAILABLE', 'REVERSED', 'CLAWBACK_OWED', 'CLAWBACK_SETTLED')),
    clawback_remaining_ngoc integer NOT NULL DEFAULT 0 CHECK (clawback_remaining_ngoc >= 0),
    created_at              timestamptz NOT NULL DEFAULT now(),
    UNIQUE (source_type, source_id, author_id)
);
CREATE INDEX idx_royalty_accruals_release ON royalty_accruals (status, available_at);

CREATE TABLE creator_payouts (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id           uuid NOT NULL REFERENCES users(id),
    ngoc_amount         integer NOT NULL CHECK (ngoc_amount > 0),
    gross_vnd           integer NOT NULL CHECK (gross_vnd > 0),
    tax_withheld_vnd    integer NOT NULL DEFAULT 0 CHECK (tax_withheld_vnd >= 0),
    net_vnd             integer NOT NULL CHECK (net_vnd >= 0),
    payee_info_encrypted bytea NOT NULL,    -- họ tên, số định danh, tài khoản ngân hàng — mã hóa ở tầng ứng dụng
    status              varchar(12) NOT NULL DEFAULT 'REQUESTED'
                        CHECK (status IN ('REQUESTED', 'APPROVED', 'PAID', 'REJECTED')),
    note                varchar(500),
    requested_at        timestamptz NOT NULL DEFAULT now(),
    processed_by        uuid REFERENCES users(id),
    processed_at        timestamptz
);
CREATE INDEX idx_creator_payouts_status ON creator_payouts (status, requested_at);
