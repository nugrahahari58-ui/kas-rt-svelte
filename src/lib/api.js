// Template koneksi API ke Google Apps Script Web App
// Ganti URL di bawah dengan URL deployment Web App GAS Anda jika ingin sinkronisasi ke Google Sheets.

const GAS_WEBAPP_URL = 'https://script.google.com/macros/s/GANTI_DENGAN_ID_DEPLOY_ANDA/exec';

export async function callGasApi(action, payload = {}, token = null) {
  const response = await fetch(GAS_WEBAPP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token, payload })
  });
  if (!response.ok) {
    throw new Error('Gagal terhubung ke server Google Apps Script');
  }
  return await response.json();
}
