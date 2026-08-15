# Deploy Frontend PDF Locker dengan Docker

Stack ini menjalankan satu container: **frontend** — nginx yang menyajikan hasil
build Vite dan mem-proxy `/api` ke backend. Backend & MySQL ada di repo terpisah
(BE) dengan `docker-compose.yml`-nya sendiri.

```
Browser ──> :80 frontend (nginx) ──/api──> backend:4000 ──> mysql:3306
                └── file statis (dist)     └─ jaringan pdf-locker-net (dibuat stack BE)
```

Browser hanya bicara ke satu origin — nginx yang meneruskan `/api` ke backend.
Karena itu tidak ada urusan CORS, dan alamat backend tidak perlu ditulis di mana
pun selain di dalam jaringan Docker.

> **Stack BE harus sudah jalan lebih dulu.** Jaringan `pdf-locker-net` dibuat di
> sana. Kalau belum, compose di sini berhenti dengan
> `network pdf-locker-net declared as external, but could not be found`.

---

## 1. Prasyarat

Docker Engine + plugin compose sudah terpasang, dan stack BE sudah `up`
(lihat `DEPLOY.md` di repo BE). Cek:

```bash
docker network ls | grep pdf-locker-net
```

---

## 2. Clone & siapkan `.env`

Kedua repo boleh ditaruh di mana saja — tidak ada lagi keharusan bersebelahan,
karena masing-masing punya compose sendiri.

```bash
git clone <url-repo-FE> FE
cd FE
cp .env.docker.example .env
nano .env
```

| Variabel            | Isi dengan                                                  |
| ------------------- | ----------------------------------------------------------- |
| `FRONTEND_PORT`     | `80`, atau port lain kalau 80 sudah dipakai                  |
| `VITE_API_BASE_URL` | **biarkan kosong** (default: URL relatif + proxy nginx)      |

Isi `VITE_API_BASE_URL` hanya kalau backend nanti dipisah ke domain lain. Nilainya
dibakar ke dalam bundle saat build, bukan dibaca saat container jalan — jadi
setiap kali berubah, frontend wajib di-build ulang. Kalau diisi, `CORS_ORIGIN`
di `.env` repo BE juga harus diisi origin frontend ini.

---

## 3. Buka port di firewall

```bash
sudo ufw allow 80/tcp     # sesuaikan kalau FRONTEND_PORT diubah
```

Kalau VM-nya di cloud (GCP/AWS/Azure), buka juga port itu di security group /
firewall rule milik provider — ini yang paling sering terlupa.

---

## 4. Jalankan

```bash
docker compose up -d --build
```

Build pertama ~2–4 menit (npm install + `vite build`). Selanjutnya cukup
`docker compose up -d`.

---

## 5. Verifikasi

```bash
docker compose ps                   # Up (healthy)
curl http://localhost/api/health    # menembus nginx sampai ke backend
```

Yang diharapkan:

```json
{"success":true,"data":{"status":"ok","database":"connected"}}
```

Lalu buka `http://<ip-vm>` di browser, upload satu PDF, dan coba buka kembali
file `-locked.pdf` hasilnya di halaman Open.

---

## 6. Operasional harian

```bash
# lihat log akses & error nginx
docker compose logs -f frontend

# deploy versi baru setelah git pull
git pull && docker compose up -d --build

# stop
docker compose down
```

Urutan mematikan semuanya: `docker compose down` di sini dulu, baru di repo BE
(BE yang memiliki jaringannya).

---

## 7. Troubleshooting

| Gejala                                                           | Penyebab & solusi                                                                                                             |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `network pdf-locker-net declared as external, but could not be found` | Stack BE belum jalan. `docker compose up -d` di repo BE dulu                                                              |
| `bind: address already in use`                                    | Port 80 dipakai proses lain (apache/nginx host). Ubah `FRONTEND_PORT` di `.env`, lalu `docker compose up -d`                     |
| Halaman terbuka, semua aksi "tidak bisa terhubung ke server"      | Backend mati atau tidak sejaringan. Cek `docker compose logs backend` di repo BE, dan pastikan container FE ada di `pdf-locker-net` |
| `/api/health` balas **502 Bad Gateway**                           | nginx jalan tapi backend tidak terjangkau — biasanya container backend restart karena `.env` BE bermasalah                       |
| Upload PDF besar gagal **413**                                    | Naikkan `MAX_FILE_SIZE_MB` di `.env` repo BE **dan** `client_max_body_size` di `docker/nginx.conf` sini, lalu `up -d --build`     |
| Halaman blank, console: request ke `localhost:4001`               | Bundle ter-build dengan `VITE_API_BASE_URL` salah/undefined. Kosongkan di `.env`, lalu `docker compose up -d --build`             |

Cek isi jaringan kalau curiga soal konektivitas:

```bash
docker network inspect pdf-locker-net --format '{{range .Containers}}{{.Name}} {{end}}'
```

Harus muncul container frontend, backend, dan mysql.

---

## 8. Catatan produksi

- **HTTPS belum ada.** Aplikasi ini menyajikan HTTP polos. Untuk publik, taruh
  Caddy/Traefik/nginx reverse proxy di depannya, arahkan ke port `FRONTEND_PORT`,
  dan set `FRONTEND_PORT` ke port lokal (mis. `8080`).
- File di `/assets` di-cache 1 tahun (nama file mengandung hash isi), sedangkan
  `index.html` tidak — jadi deploy baru langsung terlihat tanpa hard refresh.
