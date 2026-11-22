const auth = require('../utils/auth');
const { badRequest } = require('../utils/helpers');

let failures = 0;
let lockedUntil = 0;

function cookie(req, value, maxAge) {
  return `${auth.COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${
    req.secure ? '; Secure' : ''
  }`;
}

function status(req, res) {
  res.json({
    configured: auth.isConfigured(),
    authenticated: auth.verifyToken(auth.readCookie(req, auth.COOKIE)),
  });
}

function login(req, res, next) {
  try {
    if (!auth.isConfigured()) {
      throw badRequest('PIN belum diatur. Jalankan "node set-pin.js" di folder server.');
    }
    if (Date.now() < lockedUntil) {
      const err = new Error('Terlalu banyak percobaan. Coba lagi dalam beberapa menit.');
      err.status = 429;
      throw err;
    }
    const pin = typeof req.body?.pin === 'string' ? req.body.pin : '';
    if (!auth.checkPin(pin)) {
      failures += 1;
      if (failures >= 5) {
        failures = 0;
        lockedUntil = Date.now() + 5 * 60 * 1000;
      }
      const err = new Error('PIN salah');
      err.status = 401;
      throw err;
    }
    failures = 0;
    res.setHeader('Set-Cookie', cookie(req, auth.createToken(), auth.MAX_AGE));
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

function logout(req, res) {
  res.setHeader('Set-Cookie', cookie(req, '', 0));
  res.json({ ok: true });
}

module.exports = { status, login, logout };