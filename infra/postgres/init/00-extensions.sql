-- =====================================================================
-- NGHE KỂ — Khởi tạo extension bắt buộc khi tạo cụm PostgreSQL mới
-- Chạy một lần bằng quyền superuser qua /docker-entrypoint-initdb.d/
-- Tham chiếu: docs/15 S0-02 & docs/16 mục 3.3
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS citext;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
