# syntax=docker/dockerfile:1

# ---------- Stage 1: build bundle ----------
FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Vite membakar nilai env ke dalam bundle saat BUILD, bukan saat container jalan.
# Jadi nilai ini tidak bisa diubah lewat `environment:` di compose — harus lewat
# build arg, dan image wajib di-build ulang kalau nilainya berubah.
#
# Nilai kosong (default) = frontend memanggil API dengan URL relatif, lalu nginx
# di container ini yang meneruskan /api ke backend. Efeknya browser hanya bicara
# ke satu origin, sehingga tidak ada masalah CORS sama sekali.
ARG VITE_API_BASE_URL=""

# Ditulis ke .env.production (bukan dioper sebagai variabel shell) supaya nilai
# kosong tetap terbaca Vite sebagai "didefinisikan tapi kosong", bukan undefined
# yang akan jatuh ke fallback http://localhost:4001 di src/api/client.ts.
RUN printf 'VITE_API_BASE_URL=%s\n' "$VITE_API_BASE_URL" > .env.production \
    && npm run build

# ---------- Stage 2: serve ----------
FROM nginx:1.27-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --quiet --spider http://127.0.0.1/ || exit 1
