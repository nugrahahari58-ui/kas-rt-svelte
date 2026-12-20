import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { closePool, query } from '../src/db.js';

async function main() {
  const [, , usernameArg, newPasswordArg] = process.argv;
  const username = (usernameArg || '').trim();
  const newPassword = newPasswordArg || '';

  if (!username || !newPassword) {
    console.error('Penggunaan: npm --prefix backend run set-password -- <username> <password_baru>');
    process.exit(1);
  }

  if (newPassword.length < 6) {
    console.error('Error: Password baru minimal 6 karakter.');
    process.exit(1);
  }

  const hash = await bcrypt.hash(newPassword, 12);

  const result = await query(
    `UPDATE pengguna
     SET kata_sandi_hash = $1
     WHERE LOWER(username) = LOWER($2)
     RETURNING id, username, nama_lengkap, peran_sistem`,
    [hash, username]
  );

  if (result.rowCount === 0) {
    console.error(`Error: Akun dengan username "${username}" tidak ditemukan di tabel pengguna.`);
    process.exit(1);
  }

  const updated = result.rows[0];
  console.log(
    `Sukses: Password untuk akun "${updated.username}" (${updated.nama_lengkap} / ${updated.peran_sistem}) berhasil diperbarui dengan bcrypt cost 12.`
  );
}

main()
  .catch((err) => {
    console.error('Gagal memperbarui password:', err.message);
    process.exit(1);
  })
  .finally(async () => {
    await closePool();
  });
