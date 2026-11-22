-- =====================================================================
-- NGHE KỂ — 0002: VAI TRÒ & PHÂN QUYỀN (docs/15 S0-02)
--
-- ngheke_app   : vai trò API dùng ở production. KHÔNG phải superuser, không sở hữu bảng.
-- ngheke_audit : vai trò chỉ đọc 2 bảng lưu trữ tuân thủ, dùng khi trích xuất theo
--                yêu cầu hợp pháp của cơ quan chức năng (docs/16 mục 9.4 b).
--
-- Migration chỉ tạo vai trò dạng NOLOGIN. Người vận hành tạo tài khoản đăng nhập thật
-- ngoài migration (mật khẩu không bao giờ nằm trong repo), ví dụ:
--   CREATE ROLE ngheke_api LOGIN PASSWORD '...' IN ROLE ngheke_app;
-- =====================================================================

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ngheke_app') THEN
        CREATE ROLE ngheke_app NOLOGIN;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ngheke_audit') THEN
        CREATE ROLE ngheke_audit NOLOGIN;
    END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO ngheke_app, ngheke_audit;

-- Mặc định: đọc/ghi mọi bảng nghiệp vụ hiện có
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ngheke_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ngheke_app;

-- Bảng tạo sau này (Phase 1B) cũng được cấp quyền đọc/ghi mặc định
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ngheke_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO ngheke_app;

-- Bảng theo dõi migration do trình chạy migration tạo: ứng dụng không được đụng tới
DO $$
BEGIN
    IF to_regclass('public.schema_migrations') IS NOT NULL THEN
        EXECUTE 'REVOKE ALL ON schema_migrations FROM ngheke_app';
    END IF;
END
$$;

-- Danh mục: chỉ đọc
REVOKE INSERT, UPDATE, DELETE ON provinces, quest_definitions FROM ngheke_app;

-- Sổ cái: chỉ ghi thêm (lớp chặn thứ hai sau trigger trg_ledger_append_only)
REVOKE UPDATE, DELETE ON wallet_ledger_entries FROM ngheke_app;

-- Nhật ký tuân thủ: ứng dụng chỉ ghi và xóa bản đã quá hạn, KHÔNG đọc nội dung (IP, user agent).
-- DELETE ... WHERE purge_after < $1 cần quyền đọc đúng các cột dùng trong điều kiện.
REVOKE SELECT, UPDATE ON compliance_security_logs FROM ngheke_app;
GRANT SELECT (id, purge_after) ON compliance_security_logs TO ngheke_app;

-- Bản lưu trữ tài khoản đã xóa: ứng dụng chỉ được ghi, xóa bản quá hạn, và đọc cột chống lách cooldown/án phạt;
-- KHÔNG đọc username_encrypted, email_encrypted, provider_subjects_encrypted, phone_encrypted.
REVOKE SELECT, UPDATE ON compliance_account_archives FROM ngheke_app;
GRANT SELECT (id, user_id, phone_hash, posting_suspended_until,
              was_account_suspended, dismissed_urgent_reports_count,
              phone_cooldown_until, purge_after)
   ON compliance_account_archives TO ngheke_app;

-- Vai trò kiểm toán: chỉ đọc 2 bảng tuân thủ
GRANT SELECT ON compliance_security_logs, compliance_account_archives TO ngheke_audit;

-- wallet_apply chạy với quyền của người gọi; ngheke_app đã có SELECT/UPDATE trên wallets và
-- SELECT/INSERT trên wallet_ledger_entries.
GRANT EXECUTE ON FUNCTION wallet_apply(uuid, varchar, integer, varchar, varchar, varchar, varchar) TO ngheke_app;

-- Chỉ chủ sở hữu mới REFRESH được materialized view; ứng dụng gọi qua hàm SECURITY DEFINER.
CREATE OR REPLACE FUNCTION refresh_map_province_clusters() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
    REFRESH MATERIALIZED VIEW CONCURRENTLY map_province_clusters;
$$;
REVOKE ALL ON FUNCTION refresh_map_province_clusters() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION refresh_map_province_clusters() TO ngheke_app;
GRANT SELECT ON map_province_clusters TO ngheke_app;
