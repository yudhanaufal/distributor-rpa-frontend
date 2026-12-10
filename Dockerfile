# syntax=docker/dockerfile:1

# ============================================================
# Stage 1 — Build aplikasi Vue 3 + Vite
# ============================================================
FROM node:22-alpine AS build

WORKDIR /app

# Variabel VITE_* dibaca Vite saat BUILD, bukan saat container berjalan.
# Ubah lewat `--build-arg` (docker build) atau `build.args` (docker compose).
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_APP_NAME="CV RPA FROST"
ARG VITE_APP_VERSION=0.1.0

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_APP_NAME=$VITE_APP_NAME \
    VITE_APP_VERSION=$VITE_APP_VERSION

# Cache layer dependency terpisah dari source agar rebuild cepat.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ============================================================
# Stage 2 — Sajikan hasil build dengan nginx
# ============================================================
FROM nginx:1.27-alpine AS runtime

# Target reverse proxy untuk request /api/... (dipakai bila
# VITE_API_BASE_URL relatif, mis. /api/v1).
# Isi dengan ORIGIN backend saja, TANPA path & TANPA trailing slash.
ENV API_PROXY_TARGET=http://host.docker.internal:8282

# Hapus konfigurasi default; template di /etc/nginx/templates diproses
# otomatis oleh entrypoint resmi nginx (envsubst) saat container start.
RUN rm -f /etc/nginx/conf.d/default.conf
COPY deploy/nginx/default.conf.template /etc/nginx/templates/default.conf.template

COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null 2>&1 || exit 1

STOPSIGNAL SIGQUIT
