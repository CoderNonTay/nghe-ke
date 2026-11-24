# PostgreSQL 16 + PostGIS 3.5 + pgvector — dùng chung cho dev, staging và production
# Tham chiếu: docs/15-ke-hoach-code-chi-tiet.md (S0-02) & docs/16-ke-hoach-golive-chi-tiet.md (mục 3.2–3.3)
FROM postgis/postgis:16-3.5

RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-16-pgvector \
    && rm -rf /var/lib/apt/lists/*

COPY init/00-extensions.sql /docker-entrypoint-initdb.d/00-extensions.sql
