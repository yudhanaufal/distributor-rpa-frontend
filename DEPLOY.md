# Deploy Production ke VPS (Docker)

Arsitektur: **container nginx menyajikan hasil build Vite** (port 80 di dalam
container) dan **mem-proxy `/api/...` ke backend**, sehingga browser hanya
berbicara ke satu origin (bebas CORS). TLS/HTTPS ditangani reverse proxy di
host VPS (Caddy/Nginx/Traefik).

```
Internet ──HTTPS──> Reverse proxy (host, TLS)
                        └──> 127.0.0.1:8080  (container frontend/nginx)
                                 ├── /            -> SPA (index.html, /assets/*)
                                 └── /api/...     -> backend (API_PROXY_TARGET)
```

## Berkas yang dibuat

| Berkas | Fungsi |
|---|---|
| `Dockerfile` | Multi-stage: build dengan Node 22, sajikan dengan nginx 1.27 Alpine |
| `deploy/nginx/default.conf.template` | Konfigurasi nginx (SPA fallback, cache, proxy `/api`, gzip) |
| `docker-compose.yml` | Menjalankan container, port, env, healthcheck |
| `.dockerignore` | Menjaga build context tetap kecil & tidak membawa `.env` lokal |

## 1. Prasyarat VPS

- Linux (Ubuntu/Debian disarankan), Docker Engine 24+ dan Compose v2.

```bash
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker "$USER"   # logout/login agar berlaku
docker compose version
```

## 2. Kirim proyek ke VPS

```bash
rsync -av --exclude node_modules --exclude dist \
  ./ user@IP_VPS:/opt/rpafrost-frontend/
```

Atau `git clone` repositori di VPS. **Jangan** mengirim `node_modules`.

## 3. Konfigurasi `.env`

`docker compose` otomatis membaca `.env` di root proyek. Tambahkan/atur:

```dotenv
# --- Dibaca Vite saat BUILD (perubahan wajib rebuild) ---
VITE_API_BASE_URL=/api/v1
VITE_APP_NAME=CV RPA FROST
VITE_APP_VERSION=0.1.0

# --- Dibaca saat container berjalan ---
# Origin backend di network Docker bersama.
# Port INTERNAL container (8080), bukan port host (8282).
API_PROXY_TARGET=http://rpa_distributor_api:8080

# Nama network milik backend. Cek dengan:
#   docker inspect rpa_distributor_api \
#     --format '{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}'
BACKEND_NETWORK=rpa-distributor-prod_default

# Port container di host. Default bind loopback (hanya reverse proxy host
# yang bisa mengakses). Pakai FRONTEND_BIND=0.0.0.0 hanya untuk uji tanpa TLS.
FRONTEND_BIND=127.0.0.1
FRONTEND_PORT=8080
```

Skenario backend:

- **Backend container di network Docker yang sama (default)** →
  `API_PROXY_TARGET=http://rpa_distributor_api:8080` dan
  `BACKEND_NETWORK=rpa-distributor-prod_default`. Frontend ikut masuk ke
  network backend, jadi port 8282 tidak perlu terekspos ke internet.
  Backend **harus sudah berjalan** sebelum `docker compose up` frontend
  (network `external` harus ada). Nama container/network bisa berbeda —
  sesuaikan lewat dua variabel di atas.
- **Backend berjalan langsung di host VPS** → set
  `API_PROXY_TARGET=http://host.docker.internal:8282`. Backend harus listen di
  `0.0.0.0` (bukan hanya `127.0.0.1`). Network `backend_net` masih wajib ada
  karena `external: true`; bila tidak ada, jalankan
  `docker network create rpa-distributor-prod_default` sekali.
- **Backend di domain publik ber-HTTPS** → set
  `VITE_API_BASE_URL=https://api.domain-anda.com/api/v1`, lalu build ulang.
  Proxy `/api/` tidak terpakai. Backend wajib mengizinkan CORS origin frontend
  **dan** mengirim header `Access-Control-Expose-Headers: X-Request-ID` agar
  kode referensi error 500 tetap terbaca di browser.

> `VITE_*` ditanam ke bundel JS saat build. Setelah mengubahnya selalu jalankan
> `docker compose up -d --build`.

## 4. Build & jalankan

```bash
cd /opt/rpafrost-frontend
docker compose build
docker compose up -d
docker compose ps
curl http://127.0.0.1:8080/healthz      # -> ok
```

## 5. Pasang HTTPS (wajib untuk produksi)

JWT dikirim lewat header `Authorization`; jangan pakai HTTP polos.

**Caddy** (`/etc/caddy/Caddyfile`, TLS otomatis):

```caddyfile
app.domain-anda.com {
    reverse_proxy 127.0.0.1:8080
}
```

**Nginx host + certbot** (ringkas):

```nginx
server {
    listen 443 ssl http2;
    server_name app.domain-anda.com;

    # ssl_certificate ...; ssl_certificate_key ...;   (dari certbot)

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Jangan rewrite path: teruskan `/api/...` apa adanya.

## 6. Update aplikasi

```bash
cd /opt/rpafrost-frontend
git pull                                   # atau rsync ulang
docker compose up -d --build
docker image prune -f
```

## 7. Operasional

```bash
docker compose logs -f frontend    # log nginx
docker compose restart frontend
docker compose down
```

## Catatan perilaku

- **Refresh di route dalam** (mis. `/transaksi/barang-keluar`) aman berkat
  `try_files $uri $uri/ /index.html`.
- **Cache**: `/assets/*` (nama ber-hash) di-cache 1 tahun `immutable`;
  `index.html` selalu `no-cache`, jadi user langsung mendapat versi baru.
- **Error 500**: header `X-Request-ID` dari backend diteruskan nginx apa adanya
  sehingga notifikasi "Kode Referensi" di frontend tetap berfungsi.
- **Gzip** aktif untuk HTML/CSS/JS/JSON/SVG; tidak ada Brotli (bawaan nginx).
- Healthcheck container memakai `GET /healthz` (dilayani nginx, bukan backend).
