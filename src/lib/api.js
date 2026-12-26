import { browser } from '$app/environment';
import { env } from '$env/dynamic/public';

const AUTH_TOKEN_KEY = 'kas_rt_auth_token';

function getApiBase() {
  const base = (env.PUBLIC_API_BASE_URL || '').replace(/\/$/, '');
  return `${base}/api`;
}

let unauthorizedHandler = null;

export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = fn;
}

export function getAuthToken() {
  if (!browser) return null;
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token) {
  if (!browser) return;
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch (e) {
    console.error('Gagal menyimpan token autentikasi:', e);
  }
}

export function clearAuthToken() {
  if (!browser) return;
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch (e) {
    console.error('Gagal menghapus token autentikasi:', e);
  }
}

export async function apiRequest(path, { method = 'GET', body = undefined, auth = false } = {}) {
  const headers = { Accept: 'application/json' };

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(`${getApiBase()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Tidak dapat terhubung ke layanan. Periksa koneksi internet Anda dan coba lagi.');
  }

  let data = null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      clearAuthToken();
      if (typeof unauthorizedHandler === 'function') {
        unauthorizedHandler();
      }
    }
    const err = new Error(data?.error || data?.message || 'Permintaan gagal diproses. Silakan coba lagi.');
    err.status = response.status;
    throw err;
  }

  return data;
}

// Auth & Bootstrap
export function login(username, password) {
  return apiRequest('/auth/login', {
    method: 'POST',
    body: { username, password }
  });
}

export function fetchMe() {
  return apiRequest('/auth/me', { auth: true });
}

export function fetchPublicBootstrap() {
  return apiRequest('/bootstrap/public');
}

export function fetchAdminBootstrap() {
  return apiRequest('/bootstrap/admin', { auth: true });
}

// Public Write Endpoints
export function submitPublicSurat(payload) {
  return apiRequest('/public/surat', {
    method: 'POST',
    body: payload
  });
}

export function submitPublicPengaduan(payload) {
  return apiRequest('/public/pengaduan', {
    method: 'POST',
    body: payload
  });
}

// Warga CRUD
export function createWarga(payload) {
  return apiRequest('/warga', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function updateWarga(id, payload) {
  return apiRequest(`/warga/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: payload,
    auth: true
  });
}

export function updateWargaStatus(id, status_warga) {
  return apiRequest(`/warga/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status_warga },
    auth: true
  });
}

export function deleteWarga(id) {
  return apiRequest(`/warga/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true
  });
}

// Master Properti & Hunian
export function getAdminProperti(params = {}) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.blok) query.set('blok', params.blok);
  if (params.q) query.set('q', params.q);
  const qs = query.toString();
  return apiRequest(`/admin/properti${qs ? `?${qs}` : ''}`, { auth: true });
}

export function gantiPenghuniProperti(propertiId, payload) {
  return apiRequest(`/admin/properti/${encodeURIComponent(propertiId)}/ganti-penghuni`, {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function kosongkanProperti(propertiId, payload = {}) {
  return apiRequest(`/admin/properti/${encodeURIComponent(propertiId)}/kosongkan`, {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function getRiwayatProperti(propertiId) {
  return apiRequest(`/admin/properti/${encodeURIComponent(propertiId)}/riwayat`, {
    auth: true
  });
}

// Arus Kas & Ceklist Iuran
export function createIuran(payload) {
  return apiRequest('/iuran', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function deleteIuran(id) {
  return apiRequest(`/iuran/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true
  });
}

export function ceklistBayarIuran(payload) {
  return apiRequest('/iuran/ceklist', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function unceklistIuran(payload) {
  return apiRequest('/iuran/ceklist', {
    method: 'DELETE',
    body: payload,
    auth: true
  });
}

export function ceklistBayarIuranBulk(payload) {
  return apiRequest('/iuran/ceklist/bulk', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function unceklistIuranBulk(payload) {
  return apiRequest('/iuran/ceklist/bulk', {
    method: 'DELETE',
    body: payload,
    auth: true
  });
}

export function createKasKeluar(payload) {
  return apiRequest('/kas-keluar', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function deleteKasKeluar(id) {
  return apiRequest(`/kas-keluar/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true
  });
}

// Master Tarif Iuran
export function fetchTarifIuran() {
  return apiRequest('/tarif-iuran', { auth: true });
}

export function createTarifIuran(payload) {
  return apiRequest('/tarif-iuran', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function deleteTarifIuran(id) {
  return apiRequest(`/tarif-iuran/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true
  });
}

// Aset
export function createAset(payload) {
  return apiRequest('/aset', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function deleteAset(id) {
  return apiRequest(`/aset/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true
  });
}

// Layanan Warga
export function updateSuratStatus(id, status, no_surat = undefined) {
  const body = no_surat !== undefined ? { status, no_surat } : { status };
  return apiRequest(`/layanan/surat/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body,
    auth: true
  });
}

export function updatePengaduanStatus(id, status) {
  return apiRequest(`/layanan/pengaduan/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: { status },
    auth: true
  });
}

// UMKM
export function createUmkm(payload) {
  return apiRequest('/umkm', {
    method: 'POST',
    body: payload,
    auth: true
  });
}

export function deleteUmkm(id) {
  return apiRequest(`/umkm/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    auth: true
  });
}

// Settings
export function updateSettings(payload) {
  return apiRequest('/settings', {
    method: 'PUT',
    body: payload,
    auth: true
  });
}

export function updateVisibilitasKeuangan(visibilitas) {
  return apiRequest('/settings/visibilitas-keuangan', {
    method: 'PATCH',
    body: visibilitas,
    auth: true
  });
}

export function updateSettingUi(payload) {
  const body = {};
  if (typeof payload?.visible_card_arus_kas === 'boolean') {
    body.visible_card_arus_kas = payload.visible_card_arus_kas;
  }
  if (typeof payload?.tampilkan_pengurus_ceklist === 'boolean') {
    body.tampilkan_pengurus_ceklist = payload.tampilkan_pengurus_ceklist;
  }
  return apiRequest('/settings/ui', {
    method: 'PATCH',
    body,
    auth: true
  });
}
