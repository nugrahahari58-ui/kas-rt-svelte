import jwt from 'jsonwebtoken';

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_SECRET belum dikonfigurasi dengan benar pada .env (minimal 16 karakter).');
  }
  return secret;
}

export function signToken(user) {
  const payload = {
    sub: user.id,
    username: user.username,
    fullname: user.fullname,
    role: user.role
  };
  return jwt.sign(payload, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: '24h'
  });
}

export function isSuperAdminRole(role) {
  return ['SUPER_ADMIN', 'ADMIN'].includes(String(role || '').toUpperCase());
}

export function requireSuperAdmin(req, res, next) {
  if (!isSuperAdminRole(req.user?.role)) {
    return res
      .status(403)
      .json({ error: 'Hanya Super Admin yang memiliki akses untuk pengaturan ini.' });
  }
  return next();
}

export function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token autentikasi diperlukan.' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Token autentikasi kosong.' });
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    req.user = {
      id: decoded.sub,
      username: decoded.username,
      fullname: decoded.fullname,
      role: decoded.role
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Sesi tidak valid atau telah kedaluwarsa. Silakan login kembali.' });
  }
}
