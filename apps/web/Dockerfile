# --- Build stage -------------------------------------------------------------
FROM node:20-alpine AS build
WORKDIR /repo

# Enable pnpm via corepack.
RUN corepack enable

# Copy workspace manifests first for better layer caching.
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./
COPY apps/web/package.json apps/web/package.json

# Install only the web workspace (and its deps).
RUN pnpm install --frozen-lockfile --filter web...

# Copy sources and build.
COPY tsconfig.base.json ./
COPY apps/web ./apps/web
RUN pnpm --filter web build

# --- Runtime stage (static files via nginx) ----------------------------------
FROM nginx:alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
