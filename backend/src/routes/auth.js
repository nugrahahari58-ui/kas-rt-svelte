import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db.js';
import { requireAuth, signToken } from '../middleware/auth.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const username = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi.' });
    }

    const result = await query(
      `SELECT id, username, nama_lengkap, kata_sandi_hash, peran_sistem, aktif
       FROM pengguna
       WHERE LOWER(username) = LOWER($1)
       LIMIT 1`,
      [username]
    );

    const row = result.rows[0];
    if (!row || !row.aktif) {
      return res.status(401).json({ error: 'Username atau password salah.' });
    }

    if (String(row.kata_sandi_hash || '').includes('CHANGE_ME_BEFORE_PRODUCTION')) {
      return res.status(403).json({
        error: `Password akun "${row.username}" belum diinisialisasi. Jalankan perintah berikut di terminal: npm --prefix backend run set-password -- ${row.username} <password_baru>`
      });
    }

    const isMatch = await bcrypt.compare(password, row.kata_sandi_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Username atau password salah.' });
    }

    await query(`UPDATE pengguna SET terakhir_login = NOW() WHERE id = $1`, [row.id]);

    const user = {
      id: row.id,
      username: row.username,
      fullname: row.nama_lengkap,
      role: row.peran_sistem
    };

    const token = signToken(user);
    return res.json({ token, user });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({ user: req.user });
});

export default router;
