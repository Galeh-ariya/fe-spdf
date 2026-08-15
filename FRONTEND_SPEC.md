# Spesifikasi Frontend — PDF Locker

Dokumen ini adalah spesifikasi lengkap untuk membangun frontend aplikasi PDF Locker.
Baca seluruh dokumen sampai selesai sebelum menulis kode apa pun.

Backend sudah selesai dibangun terpisah dan berjalan di `http://localhost:4001`.
Frontend ini **hanya mengonsumsi API tersebut** — jangan menulis logic enkripsi,
dekripsi, atau rendering PDF di sisi client.

---

## 1. Konteks aplikasi

PDF Locker punya dua fungsi yang dipisah jadi dua halaman:

1. **Kunci PDF** — user pilih file PDF biasa, upload, lalu mengunduh versi terkunci.
   User tidak pernah diberi tahu passwordnya.

2. **Buka PDF** — user pilih file PDF terkunci tadi, upload, lalu melihat isinya
   sebagai gambar di browser. Tidak bisa diunduh, tidak bisa dicetak dari viewer.

### Prioritas pengerjaan

Fokus utama adalah **fungsi dan integrasi ke backend berjalan benar**.
Tampilan cukup sederhana dan rapi — jangan habiskan waktu untuk animasi,
ilustrasi, atau komponen dekoratif. Kalau ada trade-off antara "kelihatan bagus"
dan "alurnya jalan", pilih yang kedua.

### Yang HARUS dipatuhi

- Frontend **tidak pernah** menerima password. Tidak ada state, variabel, atau
  tampilan apa pun yang memuat password PDF.
- Frontend **tidak pernah** menerima byte PDF di halaman preview. Yang diterima
  hanya gambar PNG per halaman.
- Satu-satunya tempat file PDF diunduh adalah hasil dari halaman "Kunci PDF".
- Tidak ada halaman login, tidak ada token autentikasi, tidak ada header `Authorization`.

---

## 2. Tech stack (sudah final, jangan diganti)

| Kebutuhan | Package |
|---|---|
| Build tool | Vite |
| Framework | React 18 + TypeScript (strict) |
| Routing | `react-router-dom` v6 |
| HTTP client | `axios` |
| Styling | CSS biasa dalam satu file global (`src/styles/global.css`) |

### Larangan

- **JANGAN** pasang `pdf.js`, `react-pdf`, `pdfjs-dist`, atau library PDF apa pun.
  Rendering sepenuhnya tugas backend. Kalau kamu merasa butuh library PDF di sini,
  berarti ada yang salah dengan pemahamanmu terhadap arsitektur — berhenti dan tanya user.
- **JANGAN** pasang UI library berat (MUI, Ant Design, Chakra). CSS biasa saja cukup.
- **JANGAN** pasang state management library (Redux, Zustand). `useState` sudah cukup.
- **JANGAN** pakai Tailwind kecuali user memintanya secara eksplisit.

---

## 3. Kontrak API backend

Base URL diambil dari `import.meta.env.VITE_API_BASE_URL` (nilainya `http://localhost:4001`).

Semua response error dari backend berbentuk:
```json
{ "success": false, "message": "Pesan yang bisa dibaca manusia", "code": "KODE_ERROR" }
```

Semua response sukses berbentuk:
```json
{ "success": true, "data": { } }
```

### `GET /api/health`
Cek backend hidup. Dipakai untuk menampilkan indikator status koneksi.

Response:
```json
{ "success": true, "data": { "status": "ok", "database": "connected" } }
```

### `POST /api/documents/encrypt`
Body: `FormData` dengan field bernama `file`.

Response 200 berupa **binary PDF**, bukan JSON. Header yang perlu dibaca:
- `Content-Type: application/pdf`
- `Content-Disposition: attachment; filename="<nama>-locked.pdf"`
- `X-Document-Id: <uuid>`

Karena response-nya binary, panggilan axios **wajib** memakai `responseType: "blob"`.

⚠️ **Jebakan penting:** kalau backend mengembalikan error (misal 400), response tetap
datang sebagai blob berisi JSON, bukan objek JSON. Interceptor error harus mendeteksi
kasus ini dan mengubah blob jadi teks dulu sebelum di-parse. Tanpa penanganan ini,
pesan error akan muncul sebagai `[object Blob]` di UI.

### `POST /api/documents/session`
Body: `FormData` dengan field bernama `file`.

Response 200:
```json
{ "success": true, "data": { "sessionId": "uuid", "pageCount": 12, "filename": "laporan.pdf", "expiresIn": 600 } }
```

Kemungkinan error:
| HTTP | code | Arti |
|---|---|---|
| 404 | `DOCUMENT_NOT_FOUND` | File tidak terdaftar di sistem |
| 400 | `INVALID_FILE` | Bukan PDF, atau PDF tidak terenkripsi |
| 503 | — | Server sedang penuh, coba lagi nanti |

### `GET /api/documents/session/:sessionId/page/:pageNo`
`pageNo` dimulai dari 1. Response berupa binary PNG.

Endpoint ini bisa dipasang **langsung sebagai `src` pada tag `<img>`** — tidak perlu
lewat axios. Ini cara paling sederhana dan otomatis mendapat lazy loading dari browser.

```tsx
<img src={`${BASE_URL}/api/documents/session/${sessionId}/page/${n}`} loading="lazy" />
```

Kemungkinan error: 404 dengan code `SESSION_EXPIRED` atau `PAGE_NOT_FOUND`.
Karena dipasang via `<img>`, tangani kegagalannya lewat event `onError`.

### `DELETE /api/documents/session/:sessionId`
Menghapus session lebih awal. Panggil saat user meninggalkan halaman preview.

---

## 4. Alur halaman

### Halaman "Kunci PDF" (`/`)

```
State: idle -> uploading -> success | error

idle       : tampilkan area pilih file + tombol "Kunci PDF" (disabled kalau belum ada file)
uploading  : tombol jadi loading, tampilkan progress upload kalau memungkinkan
success    : tampilkan nama file hasil + tombol "Unduh file terkunci"
             + peringatan bahwa file ini hanya bisa dibuka lewat aplikasi ini
error      : tampilkan pesan error, biarkan user coba lagi tanpa reset file
```

Setelah sukses, blob hasil disimpan di state. Tombol unduh memicu download dengan
`URL.createObjectURL(blob)` + elemen `<a download>` sementara.

⚠️ **Wajib:** panggil `URL.revokeObjectURL()` setelah download selesai atau saat
komponen unmount, supaya blob tidak menggantung di memori.

Tampilkan juga `X-Document-Id` sebagai informasi kecil (berguna untuk debugging user).

### Halaman "Buka PDF" (`/buka`)

```
State: idle -> uploading -> viewing | error

idle     : area pilih file + tombol "Buka PDF"
uploading: loading state
viewing  : tampilkan viewer — daftar gambar halaman, vertikal, scrollable
error    : pesan error sesuai code dari backend
```

Saat `viewing`:
- Tampilkan nama file dan jumlah halaman di bagian atas.
- Tampilkan hitung mundur sisa waktu session (dari `expiresIn`, dalam detik).
- Saat session habis, otomatis kembali ke state `idle` dengan pesan
  "Sesi berakhir. Unggah file lagi untuk melanjutkan."
- Sediakan tombol "Tutup" yang memanggil `DELETE` lalu kembali ke `idle`.

### Pembersihan session (penting)

Session harus dihapus di backend saat user pergi. Pasang tiga pemicu:

1. `useEffect` cleanup saat komponen viewer unmount → panggil `DELETE` via axios.
2. Event `beforeunload` (user menutup tab / refresh) → gunakan `navigator.sendBeacon`,
   karena axios tidak dijamin selesai saat halaman ditutup.
3. Tombol "Tutup" manual.

Karena `sendBeacon` hanya bisa mengirim POST, dan endpoint backend adalah DELETE,
gunakan pendekatan ini: pada `beforeunload`, panggil `fetch` dengan opsi
`keepalive: true` yang mendukung method DELETE.

```ts
fetch(`${BASE_URL}/api/documents/session/${sessionId}`, {
  method: "DELETE",
  keepalive: true,
});
```

---

## 5. Struktur folder & tanggung jawab tiap file

User akan membuat folder dan file kosong secara manual. **Tugasmu adalah mengisi
setiap file** sesuai tanggung jawabnya di bawah ini.

```
frontend/
├── src/
│   ├── api/
│   │   ├── client.ts
│   │   └── documents.api.ts
│   ├── components/
│   │   ├── Navbar.tsx
│   │   ├── FilePicker.tsx
│   │   ├── PageViewer.tsx
│   │   ├── StatusMessage.tsx
│   │   └── SessionTimer.tsx
│   ├── hooks/
│   │   └── usePreviewSession.ts
│   ├── pages/
│   │   ├── EncryptPage.tsx
│   │   └── OpenPage.tsx
│   ├── types/
│   │   └── document.ts
│   ├── utils/
│   │   ├── download.ts
│   │   └── formatError.ts
│   ├── styles/
│   │   └── global.css
│   ├── App.tsx
│   └── main.tsx
├── .env
├── .env.example
└── vite.config.ts
```

### `src/types/document.ts`
Semua interface: `ApiSuccess<T>`, `ApiError`, `SessionData`, `EncryptResult`,
`UploadState`. Tipe `UploadState` sebaiknya berupa discriminated union
(`{ status: "idle" } | { status: "uploading" } | ...`) supaya TypeScript bisa
menjamin state yang tidak mungkin tidak akan terjadi.

### `src/api/client.ts`
Instance axios dengan `baseURL` dari env dan `timeout: 60000` (render PDF besar
bisa lama). Pasang response interceptor yang:
- Menormalkan semua error menjadi bentuk `{ message, code, status }`.
- Menangani kasus khusus blob-berisi-JSON yang dijelaskan di bagian 3.
- Menangani kasus backend mati (`ERR_NETWORK`) dengan pesan yang jelas, bukan
  pesan mentah dari axios.

### `src/api/documents.api.ts`
Fungsi pemanggil API, satu fungsi per endpoint:
- `checkHealth()`
- `encryptDocument(file, onProgress?)` → `{ blob, filename, documentId }`
- `createSession(file)` → `SessionData`
- `deleteSession(sessionId)`
- `getPageUrl(sessionId, pageNo)` → string URL (bukan pemanggilan HTTP)

Untuk `encryptDocument`, ekstrak `filename` dari header `Content-Disposition`
dengan regex, dan sediakan fallback kalau header tidak ada atau formatnya tidak
terduga — jangan sampai UI menampilkan `undefined.pdf`.

### `src/utils/download.ts`
Fungsi `downloadBlob(blob, filename)` yang membuat object URL, memicu klik pada
anchor sementara, lalu me-revoke URL-nya.

### `src/utils/formatError.ts`
Memetakan `code` dari backend menjadi pesan bahasa Indonesia yang jelas untuk user.
Contoh pemetaan:
- `DOCUMENT_NOT_FOUND` → "File ini tidak terdaftar. Pastikan kamu mengunggah file yang dikunci lewat aplikasi ini."
- `SESSION_EXPIRED` → "Sesi berakhir. Unggah file lagi untuk melanjutkan."
- `INVALID_FILE` → "File tidak bisa dibaca. Pastikan yang diunggah adalah PDF."
- Fallback → pesan asli dari backend, atau pesan generik kalau kosong.

Tulis pesan error yang menjelaskan **apa yang terjadi dan apa yang bisa dilakukan
user berikutnya**. Jangan pakai pesan yang meminta maaf atau samar seperti
"Terjadi kesalahan".

### `src/components/FilePicker.tsx`
Komponen pilih file yang bisa dipakai ulang di kedua halaman. Props:
`onFileSelect`, `accept`, `disabled`, `selectedFile`.

Fitur:
- Klik untuk membuka file dialog.
- Drag and drop.
- Validasi ekstensi `.pdf` di sisi client sebagai filter awal (backend tetap
  yang jadi penentu akhir).
- Tampilkan nama dan ukuran file yang terpilih, dengan tombol untuk menghapus pilihan.

### `src/components/StatusMessage.tsx`
Komponen menampilkan pesan sukses / error / info. Props: `type`, `message`.

### `src/components/SessionTimer.tsx`
Hitung mundur berbasis `expiresIn`. Props: `expiresIn`, `onExpire`.

⚠️ Gunakan **timestamp target** (`Date.now() + expiresIn * 1000`), bukan variabel
counter yang dikurangi tiap detik. `setInterval` tidak akurat dan akan melenceng
kalau tab tidak aktif.

### `src/components/PageViewer.tsx`
Menampilkan semua halaman sebagai daftar gambar vertikal. Props:
`sessionId`, `pageCount`, `onSessionError`.

- Setiap halaman pakai `<img loading="lazy">` dengan URL langsung dari
  `getPageUrl()`.
- Sediakan placeholder/skeleton selama gambar belum termuat.
- Tampilkan nomor halaman di bawah setiap gambar.
- `onError` pada `<img>` memanggil `onSessionError` supaya halaman induk bisa
  menampilkan pesan session berakhir.
- Gambar diberi `draggable={false}` dan CSS `user-select: none` sebagai friksi
  ringan. Ini bukan keamanan sungguhan — jangan tambahkan blokir klik kanan atau
  deteksi DevTools, karena mudah dilewati dan hanya mengganggu user.

### `src/hooks/usePreviewSession.ts`
Custom hook yang membungkus seluruh siklus hidup session: membuat session,
menyimpan state, menghapus saat unmount, memasang listener `beforeunload`.

Return: `{ session, status, error, openFile, closeSession }`.

Halaman `OpenPage` seharusnya jadi sangat tipis karena semua kerumitan ada di sini.

### `src/pages/EncryptPage.tsx`
Halaman "Kunci PDF" sesuai alur di bagian 4.

### `src/pages/OpenPage.tsx`
Halaman "Buka PDF" sesuai alur di bagian 4. Pakai `usePreviewSession`.

### `src/components/Navbar.tsx`
Navigasi dua tautan: "Kunci PDF" (`/`) dan "Buka PDF" (`/buka`).
Tandai tautan aktif dengan `NavLink` dari react-router-dom.
Tampilkan indikator kecil status koneksi backend (hijau/merah) dari `checkHealth()`.

### `src/App.tsx`
Setup `BrowserRouter`, `Navbar`, dan `Routes` untuk dua halaman.
Tambahkan route fallback `*` yang mengarahkan ke `/`.

### `src/main.tsx`
Entry point. Import `global.css` di sini.

### `src/styles/global.css`
CSS global sederhana. Cukup pakai satu set CSS variable di `:root` untuk warna,
spasi, dan radius, lalu class-class utilitas kecil. Tidak perlu CSS Modules
atau styled-components.

Panduan tampilan minimum:
- Lebar konten maksimal 720px, terpusat.
- Kontras teks memadai, ukuran font dasar 16px.
- Fokus keyboard terlihat jelas (`:focus-visible`).
- Responsif sampai lebar 360px.
- Gambar halaman PDF: `width: 100%`, `height: auto`, dengan border tipis dan
  bayangan halus agar batas halaman terlihat.

Jangan buat sistem desain yang rumit. Target: rapi, terbaca, tidak berantakan.

---

## 6. Environment variables

`.env.example`:
```
VITE_API_BASE_URL=http://localhost:4001
```

Buat juga `.env` dengan isi yang sama. Pastikan `.env` masuk `.gitignore`
(Vite sudah menyertakannya secara default, tapi periksa lagi).

⚠️ Di Vite, environment variable **wajib** diawali `VITE_` agar terbaca di client.
Aksesnya lewat `import.meta.env.VITE_API_BASE_URL`, bukan `process.env`.

Backend berjalan di port **4001**, frontend di port **5173** (default Vite).
Backend sudah dikonfigurasi mengizinkan CORS dari `http://localhost:5173`.

Kalau muncul error CORS, jangan mencoba mengakalinya dari sisi frontend dengan
proxy atau mode `no-cors` — laporkan ke user supaya `CORS_ORIGIN` di `.env`
backend diperiksa.

---

## 7. Urutan pengerjaan

Kerjakan berurutan, jangan lompat:

1. `.env.example`, `.env`, cek `vite.config.ts`
2. `types/document.ts`
3. `api/client.ts` — termasuk penanganan blob-error
4. `api/documents.api.ts`
5. `utils/download.ts`, `utils/formatError.ts`
6. `styles/global.css`
7. `components/StatusMessage.tsx`, `components/FilePicker.tsx`
8. `pages/EncryptPage.tsx` — **hentikan di sini, uji alur kunci PDF sampai file
   benar-benar terunduh dan meminta password saat dibuka**
9. `components/SessionTimer.tsx`, `components/PageViewer.tsx`
10. `hooks/usePreviewSession.ts`
11. `pages/OpenPage.tsx`
12. `components/Navbar.tsx`, `App.tsx`, `main.tsx`

Langkah 8 adalah titik pemeriksaan. Jangan lanjut ke viewer sebelum alur pertama
terbukti jalan dari ujung ke ujung.

---

## 8. Kriteria selesai

- [ ] `npm run dev` jalan tanpa error, aplikasi terbuka di `http://localhost:5173`.
- [ ] Indikator status backend di navbar menunjukkan terhubung.
- [ ] Pilih PDF di halaman "Kunci PDF" → klik tombol → file terunduh.
- [ ] File hasil unduhan, saat dibuka di Chrome atau Adobe Reader, **meminta password**.
- [ ] File hasil tadi diunggah di halaman "Buka PDF" → semua halaman tampil sebagai gambar.
- [ ] Mengunggah PDF acak yang tidak terdaftar → muncul pesan yang jelas,
      bukan `[object Object]` atau `[object Blob]`.
- [ ] Timer session berjalan mundur dan otomatis menutup viewer saat habis.
- [ ] Menutup viewer atau menutup tab memicu penghapusan session di backend
      (verifikasi lewat log backend).
- [ ] Tidak ada satu pun tempat di kode frontend yang memuat atau menampilkan password.
- [ ] Tidak ada tautan atau tombol untuk mengunduh PDF dari halaman preview.
- [ ] `npm run build` sukses tanpa error TypeScript.
- [ ] Tidak ada warning React soal memory leak atau state update pada komponen
      yang sudah unmount.

---

## 9. Hal yang perlu dilaporkan ke user

1. Kalau ada endpoint backend yang responsnya berbeda dari kontrak di bagian 3,
   sebutkan perbedaannya — jangan diam-diam menyesuaikan frontend ke bentuk yang salah.
2. Kalau muncul error CORS, sebutkan pesan error lengkapnya.
3. Perintah `npm install` final yang dipakai.

Kalau ada bagian spesifikasi yang tidak bisa diimplementasikan sesuai deskripsi,
**berhenti dan tanya user** — jangan mengganti pendekatan ke arah yang melanggar
aturan di bagian 1.