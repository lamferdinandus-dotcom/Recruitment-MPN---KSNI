# RecruitMPN KSNI — Frontend Hosting (Vercel / GitHub Pages)

Paket ini memisahkan **Frontend** (tampilan cepat, layar penuh, link pendek) dari **Backend Google Apps Script** (Google Sheets + Gemini AI).

## Isi Folder
- `index.html` — Aplikasi RecruitMPN lengkap (termasuk favicon KSNI & semua fitur terbaru).
- `config.js` — Pengaturan `GAS_API_URL` (`/exec`) dan `API_TOKEN`.
- `gas-bridge.js` — Adapter otomatis `google.script.run` -> `fetch()` POST `text/plain` anti-CORS.
- `vercel.json` — Konfigurasi caching & clean URLs untuk Vercel.

## Cara Deploy Cepat
1. Update `Code.gs` di Google Apps Script lalu **Deploy -> Manage deployments -> Edit -> New version -> Who has access: Anyone -> Deploy**.
2. Pastikan URL `/exec` di `config.js` sesuai dengan URL Web App Anda.
3. Upload seluruh folder ini ke GitHub lalu hubungkan ke **Vercel** (atau aktifkan **GitHub Pages**).
4. Buka link pendek Anda dan klik **Tes Koneksi** di bagian bawah halaman Login.
