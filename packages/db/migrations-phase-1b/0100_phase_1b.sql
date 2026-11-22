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
