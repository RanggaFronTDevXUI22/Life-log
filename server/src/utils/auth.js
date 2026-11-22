const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '../../auth.json');
const COOKIE = 'lifelog_session';
const MAX_AGE = 30 * 24 * 60 * 60; // 30 hari, dalam detik

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return null;
  }
}

function isConfigured() {
  return load() !== null;
}

function hashPin(pin, salt) {
  return crypto.scryptSync(pin, salt, 32).toString('hex');
}

function savePin(pin) {
  const salt = crypto.randomBytes(16).toString('hex');
  const secret = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(FILE, JSON.stringify({ salt, hash: hashPin(pin, salt), secret }), {
    mode: 0o600,
  });
}

function checkPin(pin) {
  const cfg = load();
  if (!cfg) return false;
  const a = Buffer.from(hashPin(pin, cfg.salt), 'hex');
  const b = Buffer.from(cfg.hash, 'hex');
  return crypto.timingSafeEqual(a, b);
}

function sign(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

function createToken() {
  const cfg = load();
  const payload = String(Date.now() + MAX_AGE * 1000);
  return `${payload}.${sign(payload, cfg.secret)}`;
}

function verifyToken(token) {
  const cfg = load();
  if (!cfg || typeof token !== 'string') return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = sign(payload, cfg.secret);
  if (sig.length !== expected.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return false;
  return Number(payload) > Date.now();
}

function readCookie(req, name) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

module.exports = {
  COOKIE,
  MAX_AGE,
  isConfigured,
  savePin,
  checkPin,
  createToken,
  verifyToken,
  readCookie,
};