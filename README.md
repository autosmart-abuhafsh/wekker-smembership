# Wekker's Membership System

Digital Customer Membership, Loyalty Program, Transaction & Engagement Platform untuk **Special Ayam Kremes Rempah Wekker's (Wekker's Lunch Box · Sejak 2017, Pemalang)**.

## Fitur Utama
- **Portal Landing & Registrasi Member**: Katalog menu, promo aktif, hadiah poin, dan pendaftaran member mandiri.
- **Kartu Member Digital Eksklusif**: Kartu dua sisi (Flip Card depan & belakang) dengan QR verifikasi kasir, badge tier loyalitas, modal pratinjau cetak dua sisi, unduh **PDF** & **PNG 1200×720**, serta cetak langsung.
- **Dark & Light Mode**: Pengaturan tema gelap/terang otomatis & manual yang tersimpan di browser.
- **Portal Kasir, Admin, & Owner**: Verifikasi QR member, pencatatan transaksi & kalkulasi poin otomatis, manajemen reward, laporan CSV/PDF, serta audit log.
- **Integrasi Database Google Apps Script**: Tersedia script siap pakai terpisah (`code.gs` & `setup.gs`) di menu **Owner / Admin → Pengaturan** untuk sinkronisasi ke Google Sheets.

---

## Panduan Push ke GitHub, GitHub Pages & Deploy ke Vercel (`vercel.app`)

### 1. Push ke Repository GitHub & GitHub Pages
Repository ini sudah menyertakan konfigurasi relative asset (`base: './'`) dan workflow otomatis `.github/workflows/deploy-pages.yml` untuk GitHub Pages:
```bash
git init
git add .
git commit -m "feat: Wekker's Membership System"
git branch -M main
git remote add origin https://github.com/<username>/<repo-wekkers>.git
git push -u origin main
```
Untuk mengaktifkan pratinjau halaman di **GitHub Pages**:
1. Buka repository di GitHub → **Settings → Pages**.
2. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions** (bukan *Deploy from a branch*).
3. Setiap push ke `main` akan menjalankan `npm run build` dan menerbitkan folder `dist/` secara otomatis tanpa blank screen.
> Catatan: GitHub Pages hanya menyajikan antarmuka statis. Untuk login akun Member/Owner, database SQLite/Apps Script, dan transaksi penuh, deploy aplikasi ke **Vercel** atau server **Node.js**.

### 2. Pemisahan Portal Login & Keamanan Pengaturan
- **Portal Login Member**: khusus akun Member/Pelanggan untuk mengakses Kartu Member QR, saldo poin, riwayat transaksi, dan penukaran reward.
- **Portal Login Owner**: khusus Pemilik Usaha (Owner), Admin Restoran, dan Kasir.
- **Password Pengaturan**: akses ke menu **Owner / Admin → Pengaturan** dilindungi verifikasi password di server (dapat diubah di dalam menu Pengaturan atau diatur melalui variabel lingkungan `SETTINGS_ACCESS_PASSWORD`).

### 3. Deploy Penuh ke Vercel
1. Login ke [vercel.com](https://vercel.com) lalu pilih **Add New... → Project** dan import repository GitHub Anda.
2. Pada pengaturan project di Vercel:
   - **Framework Preset**: Vite (atau biarkan otomatis membaca `vercel.json`).
   - **Node.js Version**: Pilih **22.x** (wajib untuk dukungan bawaan `node:sqlite`).
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
3. Tambahkan **Environment Variables** berikut di Vercel Settings:
   - `SESSION_SECRET`: string acak minimal 32 karakter agar sesi login tetap valid di lingkungan serverless.
   - `OWNER_BOOTSTRAP_PASSCODE`: passcode rahasia aktivasi Owner pertama kali (opsional).
   - `SETTINGS_ACCESS_PASSWORD`: password opsional untuk membuka menu Pengaturan.
   - `APPS_SCRIPT_URL` & `APPS_SCRIPT_SECRET`: opsional (bisa juga diisi langsung dari menu **Pengaturan** setelah login sebagai Owner/Admin).
4. Klik **Deploy**. Aplikasi dapat diakses melalui domain `https://<project-anda>.vercel.app`.

> **Catatan Persistensi di Vercel**: Filesystem `/tmp` di Vercel Serverless bersifat sementara (*ephemeral*). Hubungkan **Google Apps Script (`code.gs` & `setup.gs`)** di menu **Owner / Admin → Pengaturan** agar data member, transaksi, poin, dan reward tersimpan permanen di Google Sheets.

---

## Panduan Setup Database Google Apps Script (`code.gs` & `setup.gs`)
1. Buat **Google Spreadsheet** baru di Google Drive Anda.
2. Buka **Extensions → Apps Script**.
3. Isi file `code.gs` dengan kode dari tab **`code.gs`** pada halaman **Pengaturan** di aplikasi Wekker's.
4. Buat file script baru bernama **`setup.gs`** lalu salin kode dari tab **`setup.gs`**.
5. Pilih fungsi `setupWekkersDatabase` pada toolbar editor Apps Script lalu klik **Run** dan izinkan akses Spreadsheet.
6. Salin `WEKKERS_API_SECRET` yang muncul dari dialog/Execution Log.
7. Klik **Deploy → New deployment → Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
8. Salin **Web App URL** (`https://script.google.com/macros/s/.../exec`) dan **Secret Token** ke menu **Owner / Admin → Pengaturan → Integrasi Server Database Google Apps Script**, lalu klik **Simpan Konfigurasi**, **Test Koneksi**, dan **Sinkronkan Semua Data**.

---

## Menjalankan Secara Lokal
```bash
npm install
npm run dev
```
Aplikasi berjalan pada `http://localhost:3000`.

