-- =============================================================================
-- kas-rt-svelte — NIK & Nomor HP Warga Opsional (Nullable + Partial Unique)
-- PostgreSQL 14+ (DB-First, 100% Idempotent)
-- File: database/05_warga_nullable_nik.sql
-- Prasyarat: database/01_schema.sql sudah dijalankan.
-- Deskripsi:
--   1. Mengubah kolom warga.nik menjadi nullable (opsional jika belum tersedia).
--   2. Menormalisasi nilai placeholder kosong/'-'/'--'/'N/A'/'n/a' pada
--      warga.nik dan warga.nomor_hp menjadi NULL.
--   3. Mengganti constraint uq_warga_org_nik menjadi partial unique index
--      uq_warga_org_nik_notnull (organisasi_id, nik) WHERE nik IS NOT NULL
--      agar banyak warga boleh memiliki nik NULL namun NIK terisi tetap unik.
--   4. Menambahkan CHECK constraint ck_warga_nik_not_blank agar string kosong/
--      spasi tidak tersimpan di warga.nik.
--   5. Memperbarui COMMENT ON COLUMN untuk warga.nik dan warga.nomor_hp.
-- =============================================================================

BEGIN;

-- =============================================================================
-- 1. UBAH KOLOM warga.nik MENJADI NULLABLE (Idempotent di PostgreSQL)
-- =============================================================================

ALTER TABLE warga
    ALTER COLUMN nik DROP NOT NULL;

-- =============================================================================
-- 2. NORMALISASI DATA PLACEHOLDER EKSISTING MENJADI NULL
-- =============================================================================

UPDATE warga
SET nik = NULL
WHERE nik IS NOT NULL
  AND BTRIM(nik) IN ('', '-', '--', 'N/A', 'n/a');

UPDATE warga
SET nomor_hp = NULL
WHERE nomor_hp IS NOT NULL
  AND BTRIM(nomor_hp) IN ('', '-', '--', 'N/A', 'n/a');

-- =============================================================================
-- 3. GANTI UNIQUE CONSTRAINT LAMA DENGAN PARTIAL UNIQUE INDEX & CHECK CONSTRAINT
-- =============================================================================

ALTER TABLE warga
    DROP CONSTRAINT IF EXISTS uq_warga_org_nik;

CREATE UNIQUE INDEX IF NOT EXISTS uq_warga_org_nik_notnull
    ON warga (organisasi_id, nik)
    WHERE nik IS NOT NULL;

ALTER TABLE warga
    DROP CONSTRAINT IF EXISTS ck_warga_nik_not_blank;

ALTER TABLE warga
    ADD CONSTRAINT ck_warga_nik_not_blank
    CHECK (nik IS NULL OR BTRIM(nik) <> '');

-- =============================================================================
-- 4. DOKUMENTASI KOLOM (COMMENT ON COLUMN)
-- =============================================================================

COMMENT ON COLUMN warga.nik
    IS 'Nomor Induk Kependudukan (opsional/nullable jika belum didata; unik per organisasi saat terisi, tidak boleh string kosong).';

COMMENT ON COLUMN warga.nomor_hp
    IS 'Nomor HP/WhatsApp warga (opsional/nullable; simpan NULL jika belum tersedia, hindari placeholder seperti ''-'').';

COMMIT;
