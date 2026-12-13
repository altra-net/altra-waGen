# altra-waGen v2.0 (MySQL/MariaDB + Baileys + Socket.io)

Aplikasi WhatsApp Gateway Multi-Device berbasis Node.js, Express, `@whiskeysockets/baileys`, Socket.io, Sequelize (MySQL/MariaDB), dan Tailwind CSS.

## Instalasi Cepat

1. **Buat database MySQL / MariaDB:**
   ```sql
   CREATE DATABASE IF NOT EXISTS altra_wagen
     CHARACTER SET utf8mb4
     COLLATE utf8mb4_unicode_ci;
   ```
2. **Install dependensi:**
   ```bash
   npm install
   ```
3. **Konfigurasi environment:**
   ```bash
   cp .env.example .env
   nano .env
   ```
4. **Jalankan dengan PM2:**
   ```bash
   pm2 start ecosystem.config.js
   pm2 save
   ```
5. **Konfigurasi Nginx (Opsional):**
   Salin `nginx/altra-wagen.conf` ke `/etc/nginx/sites-available/altra-wagen`, sesuaikan `server_name`, lalu reload Nginx.
