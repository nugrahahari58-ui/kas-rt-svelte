import pg from 'pg';

const { Pool, types } = pg;

// Kembalikan tipe PostgreSQL DATE (OID 1082) sebagai string 'YYYY-MM-DD' tanpa pergeseran timezone
types.setTypeParser(1082, (val) => val);

let poolInstance = null;

export function getPool() {
  if (!poolInstance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL belum dikonfigurasi pada environment (.env).');
    }
    poolInstance = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 5000
    });

    poolInstance.on('error', (err) => {
      console.error('[DB Pool Error]', err.message);
    });
  }
  return poolInstance;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function withTransaction(fn) {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackErr) {
      console.error('[DB Rollback Error]', rollbackErr.message);
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function resolveDefaultOrg(client) {
  const runner = client || getPool();

  const orgRes = await runner.query(
    `SELECT id, kode, jenis, nama, alamat, pengaturan
     FROM organisasi
     WHERE aktif = TRUE AND jenis = 'RT'
     ORDER BY dibuat_pada ASC
     LIMIT 1`
  );

  let org = orgRes.rows[0];
  if (!org) {
    const fallbackRes = await runner.query(
      `SELECT id, kode, jenis, nama, alamat, pengaturan
       FROM organisasi
       WHERE aktif = TRUE
       ORDER BY dibuat_pada ASC
       LIMIT 1`
    );
    org = fallbackRes.rows[0];
  }

  if (!org) {
    const err = new Error('Organisasi aktif tidak ditemukan di database.');
    err.status = 500;
    throw err;
  }

  const [akunRes, jenisRes] = await Promise.all([
    runner.query(
      `SELECT id, kode_akun, nama_akun
       FROM akun_kas
       WHERE organisasi_id = $1 AND aktif = TRUE
       ORDER BY CASE WHEN jenis_akun = 'TUNAI' THEN 0 ELSE 1 END, dibuat_pada ASC
       LIMIT 1`,
      [org.id]
    ),
    runner.query(
      `SELECT id, nama_iuran, nominal_standar
       FROM jenis_iuran
       WHERE organisasi_id = $1 AND aktif = TRUE
       ORDER BY CASE WHEN frekuensi = 'BULANAN' THEN 0 ELSE 1 END, dibuat_pada ASC
       LIMIT 1`,
      [org.id]
    )
  ]);

  return {
    org,
    defaultAkunKas: akunRes.rows[0] || null,
    defaultJenisIuran: jenisRes.rows[0] || null
  };
}

export async function getRingkasanKas(client, organisasiId) {
  const runner = client || getPool();
  const res = await runner.query(
    `SELECT
       COALESCE(SUM(saldo_awal), 0)::NUMERIC(15,2) AS saldo_awal,
       COALESCE(SUM(total_pemasukan), 0)::NUMERIC(15,2) AS total_pemasukan,
       COALESCE(SUM(total_pengeluaran), 0)::NUMERIC(15,2) AS total_pengeluaran,
       COALESCE(SUM(saldo_berjalan), 0)::NUMERIC(15,2) AS saldo_berjalan
     FROM v_ringkasan_kas_organisasi
     WHERE organisasi_id = $1 AND akun_aktif = TRUE`,
    [organisasiId]
  );

  const row = res.rows[0] || {};
  return {
    saldo_awal: Number(row.saldo_awal || 0),
    total_pemasukan: Number(row.total_pemasukan || 0),
    total_pengeluaran: Number(row.total_pengeluaran || 0),
    saldo_berjalan: Number(row.saldo_berjalan || 0)
  };
}

export async function closePool() {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
