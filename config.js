// ============================================================================
// KONFIGURASI BACKEND RECRUITMPN (VERCEL / GITHUB PAGES / NETLIFY -> APPS SCRIPT)
// ============================================================================
// Cukup ubah 2 nilai di bawah ini jika URL deployment Apps Script berubah.
// Pastikan di Google Apps Script Anda sudah Deploy:
//   Type: Web app | Execute as: Me | Who has access: Anyone
//   URL wajib berakhiran "/exec" (BUKAN "/dev").

window.RECRUITMPN_CONFIG = {
  // URL Web App (/exec) dari Google Apps Script Anda:
  GAS_API_URL: 'https://script.google.com/macros/s/AKfycbyb1xt1ueO79OCdquZg_WTKKC6fGiykPWQflTZS44faiAUiP9RJud-n4BwuKBA2TrTtnw/exec',

  // Harus sama persis dengan DEFAULT_API_TOKEN (atau Script Property RECRUITMPN_API_TOKEN) di Code.gs:
  API_TOKEN: 'KSNI-MPN-2026',

  // Timeout koneksi (ms) — 90 detik agar proses Import Excel massal & AI Vision tetap aman
  TIMEOUT_MS: 90000
};
