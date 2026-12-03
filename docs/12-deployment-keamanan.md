# 12 — Deployment, Keamanan & Privasi

| Atribut | Keterangan |
|---------|------------|
| Versi | 1.0 |
| Tanggal | 10 November 2026 |
| Penyusun | Inayatul Sholihah |

## Daftar Isi
1. [Lingkungan](#1-lingkungan)
2. [Variabel Lingkungan](#2-variabel-lingkungan)
3. [Deployment (Vercel + Neon)](#3-deployment-vercel--neon)
4. [Build Android](#4-build-android)
5. [CI/CD](#5-cicd)
6. [Keamanan](#6-keamanan)
7. [Privasi & Etika Data Anak](#7-privasi--etika-data-anak)
8. [Pemantauan & Cadangan](#8-pemantauan--cadangan)

---

## 1. Lingkungan

| Lingkungan | Aplikasi (frontend + API) | Basis Data | Kegunaan |
|------------|---------------------------|------------|----------|
| Lokal (dev) | `localhost:8000` (atau Vite `localhost:5173` + proxy `/api`) | SQLite `backend/dev.db` | Pengembangan |
| Produksi | **Vercel Hobby**, satu proyek & satu domain HTTPS, mis. `https://kartesia.vercel.app` | PostgreSQL **Neon** | Uji coba lapangan |

**Satu domain.** Vercel Services menjalankan dua layanan dalam satu proyek (`vercel.json`): frontend Vite di `/` (CDN, fallback SPA ke `index.html`) dan FastAPI sebagai Vercel Function di `/api/*` (path utuh diteruskan, jadi rute tetap `/api/v1/...`). Jangan memisahkan frontend dan backend ke domain berbeda: cookie refresh `SameSite=Lax` tidak terkirim lintas domain.

## 2. Variabel Lingkungan

Nilai rahasia **hanya** diisi di dashboard Vercel (Settings → Environment Variables) dan GitHub Secrets, atau `backend/.env` lokal. Tidak pernah di kode, dokumen, atau Git. `backend/.env` ada di `.gitignore` dan `.vercelignore`.

| Variabel | Produksi (Vercel, scope **Production**) | Rahasia? | Keterangan |
|----------|------------------------------------------|----------|------------|
| `APP_ENV` | `production` | Tidak | Penjaga produksi: fungsi **menolak start** bila `JWT_SECRET` lemah/contoh, `DATABASE_URL` masih SQLite, atau `CORS_ORIGINS` = `*`. Juga mematikan `/api/docs`. |
| `DATABASE_URL` | Connection string Neon versi **pooled** (host mengandung `-pooler`) | **Ya** | Tempel apa adanya (`postgresql://…?sslmode=require&channel_binding=require`). Aplikasi mengubahnya ke `asyncpg` + SSL dan mematikan cache prepared statement untuk pooler. |
| `JWT_SECRET` | Acak, ≥ 32 karakter | **Ya** | Buat sendiri, mis. `python -c "import secrets; print(secrets.token_urlsafe(64))"`. Berbeda dari development. Mengganti nilainya membuat semua pengguna login ulang. |
| `GROQ_API_KEY` | Kunci dari console.groq.com | **Ya** | Kosongkan untuk mematikan Syna. |
| `GROQ_MODEL` | `openai/gpt-oss-120b` | Tidak | |
| `CORS_ORIGINS` | URL produksi, mis. `https://kartesia.vercel.app` | Tidak | Satu domain sehingga CORS praktis tidak dipakai. **Jangan** `*`. |
| `VERCEL` | (diisi otomatis oleh Vercel, jangan diisi) | Tidak | Mengaktifkan mode serverless: tanpa pool koneksi (NullPool) dan IP pengunjung dari `X-Forwarded-For` yang ditimpa Vercel. |
| `JWT_ACCESS_TTL_MIN`, `JWT_REFRESH_TTL_DAYS`, `ASSISTANT_RATE_PER_MIN` | Opsional | Tidak | Bawaan 15 menit, 7 hari, 12/menit. |
| `LOGIN_FAILS_PER_ACCOUNT_IP`, `LOGIN_FAILS_PER_ACCOUNT_HOUR`, `LOGIN_FAILS_PER_IP_15MIN`, `LOGIN_IP_ATTEMPTS_PER_MIN` | Opsional | Tidak | Pembatas login berlapis, bawaan 5 gagal/5 menit (akun+IP), 20 gagal/jam (akun), 50 gagal/15 menit (IP), 120 percobaan/menit (IP). `LOGIN_RATE_PER_MIN` lama tidak dipakai lagi. |

`COOKIE_SECURE` tidak perlu diisi: di produksi selalu dipaksa `true`. Frontend tidak butuh variabel apa pun (`VITE_API_URL` dibiarkan kosong).

**GitHub Secret** (Settings → Secrets and variables → Actions): `NEON_DIRECT_DATABASE_URL` = connection string Neon versi **direct** (tanpa `-pooler`), khusus untuk migrasi.

## 3. Deployment (Vercel + Neon)

### 3.1 Siapkan database Neon
1. Buat proyek di [neon.tech](https://neon.tech) (paket Free), region **AWS Asia Pacific (Singapore)**.
2. Salin dua connection string dari dashboard Neon: **pooled** (untuk Vercel) dan **direct** (untuk migrasi).
3. Data siswa tersimpan di Neon, jadi tidak hilang saat redeploy.

### 3.2 Migrasi skema & seed (GitHub Actions, manual)
Vercel Function tidak punya tahap "start", jadi migrasi **tidak** berjalan otomatis saat deploy.
1. Isi GitHub Secret `NEON_DIRECT_DATABASE_URL`.
2. GitHub → **Actions → "Migrasi database Neon" → Run workflow** (`.github/workflows/db-migrate.yml`): `alembic upgrade head` lalu `python -m app.seed` (idempoten, **tanpa** akun demo).
3. Jalankan lagi setiap ada migrasi baru (folder `backend/alembic/versions`) **sebelum** deploy kode yang membutuhkannya.

### 3.3 Buat proyek Vercel
1. Push repositori ke GitHub (tanpa `.env`).
2. Vercel → **Add New → Project** → impor repositori. **Root Directory**: root repositori. **Framework Preset**: **Services** (membaca `vercel.json`).
3. Isi Environment Variables (tabel §2) dengan scope **Production** saja. Jangan memberi `DATABASE_URL` produksi ke scope *Preview*, supaya deploy pratinjau tidak menulis ke database siswa.
4. Deploy. Cek `https://<proyek>.vercel.app/api/v1/health` → `{"status":"ok"}`, lalu buka aplikasinya.

### 3.4 Akun pertama
- Akun demo tidak dibuat di produksi (kata sandinya publik).
- Guru mendaftar lewat halaman Daftar, membuat kelas, lalu membagikan kode kelas ke siswa.

### 3.5 Batasan Vercel Hobby yang relevan
- Hanya untuk penggunaan pribadi/non-komersial (Terms of Service Vercel).
- Body permintaan/respons ≤ 4,5 MB (foto profil dibatasi 1 MB; aman). Durasi fungsi ≤ 300 detik (Syna ±2 detik; aman).
- Permintaan pertama setelah lama sepi bisa lebih lambat (cold start Python).
- Pembatas percobaan (login, Syna) tersimpan di memori instance; di serverless tiap instance punya hitungannya sendiri sehingga batasnya lebih longgar.
- Vercel Services masih **Beta**.

### 3.6 Image Docker / Render (alternatif, tidak dipakai di Vercel)
`Dockerfile`, `.dockerignore`, `render.yaml`, dan `backend/scripts/start.sh` tetap tersedia untuk hosting berbasis container (Render/Fly/VPS). Di sana start container menjalankan migrasi → seed → uvicorn `--proxy-headers`. Catatan: di belakang proxy yang tidak menimpa `X-Forwarded-For`, opsi `--forwarded-allow-ips "*"` membuat IP pengunjung bisa dipalsukan; batasi ke jaringan proxy.

### 3.7 Menguji dengan PostgreSQL secara lokal
`TEST_DATABASE_URL=postgresql+asyncpg://user@localhost/kartesia_test pytest` menjalankan seluruh tes backend pada database **kosong khusus tes** (tabel dihapus & dibuat ulang).

## 4. Build Android

1. `cd frontend && npm run build && npx cap sync android`.
2. Buka `npx cap open android` di Android Studio.
3. Atur `versionCode`/`versionName` di `android/app/build.gradle`.
4. Ikon & splash: `@capacitor/assets` dari logo 1024×1024.
5. Buat keystore (sekali saja; **simpan cadangan di tempat aman, jangan di-commit**):
   ```bash
   keytool -genkey -v -keystore kartesiusku.jks -alias kartesiusku -keyalg RSA -keysize 2048 -validity 10000
   ```
6. *Build → Generate Signed Bundle/APK* → APK (untuk dibagikan langsung ke siswa) atau AAB (Play Store).
7. Distribusi uji coba: tautan unduh APK (Google Drive/GitHub Releases) atau Google Play *internal testing*.
8. `minSdkVersion 26` (Android 8.0); izin hanya `INTERNET`.

## 5. CI/CD

GitHub Actions (`.github/workflows/ci.yml`):

| Job | Langkah |
|-----|---------|
| `frontend` | `npm ci` → `npm run lint` → `npm run typecheck` → `npm run test` → `npm run build` |
| `backend` | `pip install -e .[dev]` → `ruff check` → `mypy app` → `pytest` (Postgres service container) |
| `e2e` (main saja) | Jalankan backend + frontend → `npx playwright test` |

Deploy otomatis: push ke `main` → produksi; pull request → preview/staging.

## 6. Keamanan

| Area | Kontrol |
|------|---------|
| Transport | HTTPS wajib (otomatis di Vercel/Render); HSTS |
| Kata sandi | Argon2id; minimal 6 (siswa) / 8 (guru) karakter |
| Token | Access 15 menit; refresh 7 hari, dirotasi & disimpan sebagai hash; dicabut saat logout |
| Penyimpanan token | Web: refresh token di cookie `httpOnly; Secure; SameSite=Lax`; Android: Capacitor Secure Storage |
| Otorisasi | `require_role()` per endpoint + cek kepemilikan kelas di service |
| Validasi input | Pydantic dengan batas panjang; JSON jawaban divalidasi per tipe soal |
| Rate limit | Login 5/menit/IP; endpoint umum 100/menit/pengguna |
| CORS | Hanya origin yang terdaftar |
| Kunci jawaban | Tidak dikirim ke klien sebelum waktunya |
| Header | `X-Content-Type-Options`, `Content-Security-Policy` dasar, `Referrer-Policy` |
| Dependensi | Dependabot + `npm audit` / `pip-audit` di CI |
| Rahasia | Hanya di variabel lingkungan platform; tidak di kode |

Acuan: OWASP Top 10 dan OWASP ASVS level 1.

## 7. Privasi & Etika Data Anak

Mengacu pada **UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi** (data anak termasuk data pribadi yang memerlukan perlakuan khusus dan persetujuan orang tua/wali) serta etika penelitian.

1. **Minimisasi data:** hanya nama tampilan, username, kata sandi (hash), aktivitas belajar.
2. **Persetujuan:** surat izin sekolah, *informed consent* guru, dan persetujuan orang tua/wali sebelum uji coba.
3. **Tujuan terbatas:** data hanya untuk pembelajaran dan penelitian ini.
4. **Anonimisasi:** ekspor penelitian memakai `research_code`; identitas informan dalam laporan disamarkan.
5. **Tanpa pihak ketiga:** tidak ada iklan, pelacak analitik pihak ketiga, atau pengiriman data ke layanan AI.
6. **Hak pengguna:** guru/admin dapat menghapus akun siswa atas permintaan.
7. **Kebijakan privasi** singkat dan mudah dipahami tersedia di aplikasi (menu Profil → Privasi).
8. **Retensi:** akun dihapus setelah penelitian selesai; data anonim disimpan sesuai kebutuhan laporan.
9. **Foto profil & gender (opsional):**
   - Foto diperkecil ke 256×256 dan di-encode ulang **di perangkat** sebelum diunggah, sehingga metadata EXIF (termasuk lokasi GPS) terbuang.
   - Server memeriksa ulang isi file (magic bytes harus cocok dengan Content-Type), ukuran ≤ 1 MB, dimensi 32–1024 px; hanya PNG/JPEG/WebP (SVG ditolak).
   - Foto hanya dapat dilihat oleh siswa itu sendiri dan guru di kelasnya; disajikan dengan `Cache-Control: private`, `X-Content-Type-Options: nosniff`, dan CSP `sandbox`.
   - Gender bersifat opsional (ada pilihan "Tidak ingin menyebutkan") dan **tidak** ditampilkan ke guru maupun siswa lain.
11. **Asisten AI tanya-jawab (Groq):**
   - Data yang dikirim ke Groq **hanya** teks pertanyaan dan percakapan sesi itu (maks. 6 giliran). Tidak ada nama, username, kelas, foto, skor, atau ID pengguna; field `user` tidak dikirim.
   - Pertanyaan yang memuat email atau nomor HP ditolak di perangkat **dan** di server sebelum dikirim.
   - Riwayat percakapan hanya disimpan di sesi browser siswa, tidak di database.
   - Guru dapat mematikan asisten per kelas (`classes.assistant_enabled`, migrasi `28a973a97841`). Siswa diberi tahu bahwa jawaban dibuat AI dan bisa keliru; penilaian tetap oleh aplikasi.
   - `GROQ_API_KEY` disimpan di variabel lingkungan server (`backend/.env` / pengaturan platform hosting), tidak pernah di frontend atau git. Batas 12 pertanyaan/menit/siswa (`ASSISTANT_RATE_PER_MIN`).
   - Disarankan meminta persetujuan sekolah/orang tua sebelum mengaktifkan asisten pada uji coba.
   - **Syna (identitas asisten):** nama panggilan siswa hanya dipakai untuk sapaan di perangkat ("Halo, [nama]! Ada yang bisa Syna bantu?") dan **tidak** dikirim ke Groq. Suara Syna memakai Web Speech API; bila browser memilih suara *online* (mis. "Google Bahasa Indonesia" di Chrome, "Microsoft Gadis Online" di Edge), teks yang diucapkan, termasuk nama panggilan pada sapaan, diproses oleh layanan suara milik browser tersebut. Siswa dapat mematikan suara lewat tombol "Suara aktif/mati" (`preferences.syna_voice`).
10. **Audio:** musik latar & efek suara dibangkitkan oleh aplikasi (Web Audio API), orisinal dan bebas lisensi. Sapaan suara memakai text-to-speech bawaan browser; teks tidak dikirim ke layanan pihak ketiga oleh aplikasi.

## 8. Pemantauan & Cadangan

- Log terstruktur (JSON) di backend, tanpa mencatat kata sandi/token.
- Pemantauan uptime gratis (mis. UptimeRobot) pada `/api/v1/health`; saat uji coba, ping berkala untuk menghindari *cold start*.
- Backup harian otomatis dari penyedia database + ekspor manual sebelum dan sesudah setiap sesi uji coba.
- Catatan insiden di `docs/log/insiden.md` bila terjadi gangguan saat uji coba.
