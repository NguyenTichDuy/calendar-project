# --- Build stage -------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /repo

RUN corepack enable
# Toolchain to compile the better-sqlite3 native addon on Alpine (musl), in
# case a prebuilt binary isn't available for this platform.
RUN apk add --no-cache python3 make g++

# Copy workspace manifests first for better layer caching.
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/api/package.json apps/api/package.json

# Install the api workspace (and its deps).
RUN pnpm install --frozen-lockfile --filter api...

# Copy sources and build.
COPY tsconfig.base.json ./
COPY apps/api ./apps/api
RUN pnpm --filter api build

# Prune dev dependencies so only production deps are carried forward.
RUN pnpm --filter api --prod deploy /app

# --- Runtime stage -----------------------------------------------------------
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
# SQLite file lives on a mounted volume so data survives container restarts.
ENV DB_PATH=/app/data/app.db

# "pnpm deploy" produced a self-contained app dir (node_modules + package.json).
COPY --from=build /app ./
COPY --from=build /repo/apps/api/dist ./dist

# Ensure the data directory exists (also used as a volume mount point).
RUN mkdir -p /app/data

EXPOSE 3000
CMD ["node", "dist/main.js"]
