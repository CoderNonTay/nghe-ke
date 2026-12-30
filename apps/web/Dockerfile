# syntax=docker/dockerfile:1.7
# Multi-stage Dockerfile cho @nghe-ke/web (Next.js App Router)
# Build từ thư mục gốc monorepo: docker build -f apps/web/Dockerfile -t ngheke-web .

FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@12.21.0

# 1. Biên dịch @nghe-ke/shared và @nghe-ke/web
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY workers/moderator/package.json ./workers/moderator/package.json
COPY tools/seed-import/package.json ./tools/seed-import/package.json

RUN pnpm install --frozen-lockfile --filter @nghe-ke/web...

# Chỉ copy mã nguồn cần thiết & văn bản pháp lý — tuyệt đối không copy tệp .env
COPY packages/shared/tsconfig.json ./packages/shared/tsconfig.json
COPY packages/shared/src ./packages/shared/src
COPY apps/web/tsconfig.json ./apps/web/tsconfig.json
COPY apps/web/next.config.ts ./apps/web/next.config.ts
COPY apps/web/next-env.d.ts ./apps/web/next-env.d.ts
COPY apps/web/src ./apps/web/src
COPY docs/phap-ly ./docs/phap-ly

ENV NEXT_BUILD_STANDALONE=1
RUN pnpm --filter @nghe-ke/shared build \
    && pnpm --filter @nghe-ke/web build

# 2. Giai đoạn tương thích kiểm tra workspace prod-deps (tools/check-infra-config.mjs);
# Docker BuildKit tự bỏ qua stage không được tham chiếu khi build runner từ .next/standalone.
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY workers/moderator/package.json ./workers/moderator/package.json
COPY tools/seed-import/package.json ./tools/seed-import/package.json

RUN pnpm install --frozen-lockfile --prod --filter @nghe-ke/web...

# 3. Runtime tối giản dùng Next.js standalone (TECH-P0-14), khóa heap cho container 512 MB, non-root
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NODE_OPTIONS="--max-old-space-size=320" UV_THREADPOOL_SIZE=4

RUN addgroup -g 1001 -S ngheke \
    && adduser -u 1001 -S -G ngheke ngheke

# Chỉ copy gói .next/standalone, tài nguyên tĩnh và văn bản pháp lý — không copy next.config.ts hay .env
COPY --from=builder --chown=ngheke:ngheke /app/apps/web/.next/standalone ./
COPY --from=builder --chown=ngheke:ngheke /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=ngheke:ngheke /app/docs/phap-ly ./docs/phap-ly

WORKDIR /app/apps/web
USER ngheke
EXPOSE 3000

CMD ["node", "server.js"]
