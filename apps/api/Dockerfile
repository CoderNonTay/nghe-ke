# syntax=docker/dockerfile:1.7
# Multi-stage Dockerfile cho @nghe-ke/api (NestJS + @nghe-ke/db migration runner)
# Build từ thư mục gốc monorepo: docker build -f apps/api/Dockerfile -t ngheke-api .

FROM node:24-alpine AS base
WORKDIR /app
RUN npm install -g pnpm@12.21.0

# 1. Biên dịch @nghe-ke/shared, @nghe-ke/db và @nghe-ke/api
FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY workers/moderator/package.json ./workers/moderator/package.json
COPY tools/seed-import/package.json ./tools/seed-import/package.json

RUN pnpm install --frozen-lockfile --filter @nghe-ke/api...

# Chỉ copy thư mục mã nguồn & migration Phase 1A — tuyệt đối không copy tệp .env
COPY packages/shared/tsconfig.json ./packages/shared/tsconfig.json
COPY packages/shared/src ./packages/shared/src
COPY packages/db/tsconfig.json ./packages/db/tsconfig.json
COPY packages/db/src ./packages/db/src
COPY packages/db/migrations ./packages/db/migrations
COPY apps/api/tsconfig.json ./apps/api/tsconfig.json
COPY apps/api/src ./apps/api/src

RUN pnpm --filter @nghe-ke/shared build \
    && pnpm --filter @nghe-ke/db build \
    && pnpm --filter @nghe-ke/api build

# 2. Cài riêng dependency production cho runtime
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/db/package.json ./packages/db/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY apps/mobile/package.json ./apps/mobile/package.json
COPY workers/moderator/package.json ./workers/moderator/package.json
COPY tools/seed-import/package.json ./tools/seed-import/package.json

RUN pnpm install --frozen-lockfile --prod --filter @nghe-ke/api...

# 3. Runtime tối giản, chạy bằng người dùng non-root
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000
ENV NODE_OPTIONS="--max-old-space-size=448"

RUN addgroup -g 1001 -S ngheke \
    && adduser -u 1001 -S -G ngheke ngheke

COPY --from=prod-deps --chown=ngheke:ngheke /app/package.json ./package.json
COPY --from=prod-deps --chown=ngheke:ngheke /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=prod-deps --chown=ngheke:ngheke /app/node_modules ./node_modules

COPY --from=prod-deps --chown=ngheke:ngheke /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=prod-deps --chown=ngheke:ngheke /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=builder --chown=ngheke:ngheke /app/packages/shared/dist ./packages/shared/dist

COPY --from=prod-deps --chown=ngheke:ngheke /app/packages/db/package.json ./packages/db/package.json
COPY --from=prod-deps --chown=ngheke:ngheke /app/packages/db/node_modules ./packages/db/node_modules
COPY --from=builder --chown=ngheke:ngheke /app/packages/db/dist ./packages/db/dist
COPY --from=builder --chown=ngheke:ngheke /app/packages/db/migrations ./packages/db/migrations

COPY --from=prod-deps --chown=ngheke:ngheke /app/apps/api/package.json ./apps/api/package.json
COPY --from=prod-deps --chown=ngheke:ngheke /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder --chown=ngheke:ngheke /app/apps/api/dist ./apps/api/dist

USER ngheke
EXPOSE 4000

CMD ["node", "apps/api/dist/main.js"]
