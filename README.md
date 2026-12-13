# 🚀 altra-waGen

**altra-waGen** adalah aplikasi **WhatsApp Gateway Multi-Device** berbasis Node.js dan `@whiskeysockets/baileys` yang dilengkapi dengan dashboard web modern (Tailwind CSS + Dark/Light Mode), pembaruan status & QR Code *real-time* via Socket.io, autentikasi sesi tersimpan di MySQL/MariaDB, REST API, serta dukungan Webhook.

---

## ✨ Fitur Utama

- **Multi-Device / Multi-Session:** Kelola banyak nomor WhatsApp sekaligus dalam satu server.
- **QR Code & Pairing Code Real-Time:** Hubungkan perangkat menggunakan scan QR Code atau kode pairing 8 digit langsung dari dashboard via Socket.io.
- **Auto-Reconnect & Session Guard:** Otomatis menyambung ulang jika koneksi terputus, serta membersihkan sesi secara aman saat *logged out* atau *badSession*.
- **Autentikasi & Keamanan:** Login dashboard menggunakan `bcrypt` + `express-session` yang disimpan di MySQL (`express-mysql-session`), proteksi koneksi WebSocket, dan fitur ubah password.
- **REST API Gateway:** Kirim pesan teks, gambar, video, dan dokumen (via URL atau Base64) dengan validasi `API Key` per device.
- **Webhook Pesan Masuk:** Teruskan pesan masuk ke server eksternal secara otomatis melalui HTTP POST.
- **Log Pesan & Dashboard Modern:** Pantau statistik device aktif, riwayat 50 pesan terakhir (inbound/outbound), dan uji coba kirim pesan langsung dari UI.

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express.js, `@whiskeysockets/baileys`, Socket.io
- **Database:** MySQL / MariaDB (Sequelize ORM + `mysql2`)
- **Session Store:** `express-session` + `express-mysql-session`
- **Frontend:** EJS, Tailwind CSS (Dark/Light Mode)
- **Process Manager & Proxy:** PM2 + Nginx Reverse Proxy

---

## 📁 Struktur Folder Proyek

```text
altra-waGen/
├── config/
│   └── database.js          # Konfigurasi koneksi Sequelize MySQL/MariaDB
├── controllers/
│   ├── apiController.js     # Handler REST API (/api/*)
│   ├── authController.js    # Handler Login, Logout, Ubah Password
│   └── dashboardController.js # Handler manajemen device & test kirim pesan
├── middlewares/
│   ├── apiKeyMiddleware.js  # Validasi header Authorization / x-api-key
│   └── authMiddleware.js    # Proteksi rute dashboard & AJAX
├── models/
│   ├── Device.js            # Tabel devices
│   ├── MessageLog.js        # Tabel message_logs
│   ├── User.js              # Tabel users
│   └── index.js             # Inisialisasi relasi, sync & seed admin
├── nginx/
│   └── altra-wagen.conf     # Template konfigurasi Nginx + WebSocket
├── routes/
│   ├── apiRoutes.js         # Routing REST API
│   └── webRoutes.js         # Routing Dashboard & Auth
├── services/
│   └── baileysService.js    # Core engine Baileys Multi-Session & Webhook
├── views/
│   ├── dashboard.ejs        # Halaman utama dashboard
│   └── login.ejs            # Halaman login
├── sessions/                # Penyimpanan kredensial sesi Baileys (otomatis)
├── logs/                    # File log PM2
├── .env.example             # Contoh konfigurasi environment
├── ecosystem.config.js      # Konfigurasi PM2 (fork mode, limit RAM)
├── package.json
└── server.js                # Entry point aplikasi
```

---

## 📋 Prasyarat

- **Node.js** v18.x atau lebih baru (disarankan v20 LTS)
- **MySQL** 8.x atau **MariaDB** 10.6+
- **PM2** (untuk deployment production): `npm install -g pm2`
- **Nginx** (opsional, untuk reverse proxy & SSL)

---

## ⚙️ Panduan Instalasi

### 1. Buat Database MySQL / MariaDB
Masuk ke MySQL/MariaDB lalu buat database dengan charset `utf8mb4` (wajib agar pesan berisi emoji tidak error):

```sql
CREATE DATABASE IF NOT EXISTS altra_wagen
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 2. Install Dependensi
Masuk ke direktori proyek dan jalankan:

```bash
cd ~
git clone https://github.com/altra-net/altra-waGen.git
cd altra-waGen
npm install

```

### 3. Konfigurasi Environment (`.env`)
Salin file `.env.example` menjadi `.env`:

```bash
cp .env.example .env
nano .env
```

Sesuaikan nilai variabel berikut:

```env
PORT=3000
SESSION_SECRET=ganti_dengan_secret_key_acak_yang_panjang
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin123

# Database MySQL / MariaDB
DB_HOST=127.0.0.1
DB_PORT=3306
DB_NAME=altra_wagen
DB_USER=root
DB_PASS=password_db_anda
DB_TIMEZONE=+08:00

# Set ke true jika sudah menggunakan HTTPS di belakang Nginx
USE_HTTPS=false
```

---

## ▶️ Menjalankan Aplikasi

### Mode Development
```bash
npm run dev
```

### Mode Production (PM2 — Disarankan)
> **Penting:** `altra-waGen` wajib dijalankan dalam **1 instance (`exec_mode: 'fork'`)** karena Baileys menyimpan state socket di memori lokal. Konfigurasi ini sudah diatur di `ecosystem.config.js`.

```bash
mkdir -p logs
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

Pasang `pm2-logrotate` agar file log tidak memenuhi disk:
```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 10M
pm2 set pm2-logrotate:retain 7
pm2 set pm2-logrotate:compress true
```

Buka dashboard di `http://localhost:3000` dan login menggunakan akun default dari `.env` (`admin` / `admin123`). **Segera ubah password** setelah login pertama kali.

---

## 🌐 Konfigurasi Nginx Reverse Proxy & SSL

1. Salin file konfigurasi Nginx:
   ```bash
   sudo cp nginx/altra-wagen.conf /etc/nginx/sites-available/altra-wagen
   sudo nano /etc/nginx/sites-available/altra-wagen
   ```
   Ganti `wa.domainanda.com` dengan domain/subdomain Anda.

2. Aktifkan konfigurasi dan reload Nginx:
   ```bash
   sudo ln -s /etc/nginx/sites-available/altra-wagen /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

3. Pasang SSL gratis dengan Certbot (jika menggunakan domain publik):
   ```bash
   sudo apt install certbot python3-certbot-nginx -y
   sudo certbot --nginx -d wa.domainanda.com
   ```
   Setelah SSL aktif, ubah `USE_HTTPS=true` di file `.env` lalu jalankan `pm2 restart altra-waGen`.

---

## 📡 Dokumentasi REST API

Semua endpoint `/api/*` memerlukan **API Key** yang bisa didapatkan dari kartu device di Dashboard. Kirimkan melalui salah satu header berikut:
- `Authorization: Bearer <API_KEY>`
- `x-api-key: <API_KEY>`

### 1. Kirim Pesan Teks
`POST /api/send-message`

```bash
curl -X POST http://localhost:3000/api/send-message \
  -H "Authorization: Bearer awg_xxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "628123456789",
    "message": "Halo, ini pesan dari altra-waGen!"
  }'
```
*(Parameter `to` mendukung format `08xxx`, `628xxx`, maupun JID Grup `120363xxxx@g.us`.)*

**Respons Sukses (`200 OK`):**
```json
{
  "status": true,
  "message": "Pesan terkirim",
  "data": {
    "id": "BAE5F1234567890"
  }
}
```

### 2. Kirim Media (Gambar, Video, PDF/Dokumen)
`POST /api/send-media`

**Menggunakan URL:**
```bash
curl -X POST http://localhost:3000/api/send-media \
  -H "x-api-key: awg_xxxxxxxxxxxx" \
  -H "Content-Type: application/json" \
  -d '{
    "to": "628123456789",
    "mediaUrl": "https://example.com/invoice.pdf",
    "filename": "Invoice-001.pdf",
    "caption": "Berikut terlampir invoice Anda."
  }'
```

**Menggunakan Base64:**
```json
{
  "to": "628123456789",
  "base64": "data:image/png;base64,iVBORw0KGgoAAAANS...",
  "caption": "Bukti transaksi"
}
```

### 3. Cek Status Koneksi Device
`GET /api/device-status`

```bash
curl -X GET http://localhost:3000/api/device-status \
  -H "x-api-key: awg_xxxxxxxxxxxx"
```

**Respons:**
```json
{
  "status": true,
  "data": {
    "sessionId": "dev_a1b2c3d4",
    "name": "CS Utama",
    "phoneNumber": "628123456789",
    "connection": "connected"
  }
}
```

---

## 🔔 Format Payload Webhook

Jika **Webhook URL** diatur pada suatu device, setiap pesan masuk (selain `status@broadcast`) akan dikirimkan ke URL tersebut melalui `POST` JSON:

```json
{
  "sessionId": "dev_a1b2c3d4",
  "from": "628123456789@s.whatsapp.net",
  "pushName": "Budi Santoso",
  "message": "Halo admin, mau tanya info produk.",
  "timestamp": 1734000000
}
```

---

## 🛠️ Troubleshooting

| Masalah | Penyebab & Solusi |
|---|---|
| **QR Code tidak muncul di Dashboard** | Pastikan koneksi WebSocket `/socket.io/` tidak diblokir Nginx (cek tab Network → WS di browser, harus status `101`). |
| **Error `ER_ACCESS_DENIED_ERROR`** | Periksa kembali `DB_USER`, `DB_PASS`, dan `DB_NAME` di file `.env`. |
| **Device terus menerus terputus (`conflict`)** | Jangan jalankan PM2 dalam `cluster` mode. Pastikan `instances: 1` dan `exec_mode: 'fork'` di `ecosystem.config.js`. |
| **Gagal login setelah aktifkan HTTPS** | Pastikan `app.set('trust proxy', 1)` aktif di `server.js` dan header `X-Forwarded-Proto` sudah terpasang di Nginx. |

---

## 📄 Lisensi

Proyek ini dibuat untuk kebutuhan internal dan pengembangan WhatsApp Gateway. Gunakan secara bijak dan patuhi kebijakan penggunaan WhatsApp untuk menghindari pemblokiran nomor.
