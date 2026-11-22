const { verifyToken, readCookie, COOKIE } = require('../utils/auth');

function requireAuth(req, res, next) {
  if (verifyToken(readCookie(req, COOKIE))) return next();
  res.status(401).json({ error: 'Belum masuk' });
}

module.exports = requireAuth;