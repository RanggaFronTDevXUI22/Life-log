const { badRequest } = require('./helpers');

const DAY_MS = 86400000;
const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const pad = (n) => String(n).padStart(2, '0');

function toDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    throw badRequest('Format tanggal harus YYYY-MM-DD');
  }
  const [y, m, d] = str.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    throw badRequest('Tanggal tidak valid');
  }
  return date;
}

function fmt(date) {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

function addDays(date, n) {
  return new Date(date.getTime() + n * DAY_MS);
}

// Hari Senin dari minggu yang memuat tanggal ini
function mondayOf(date) {
  const dow = (date.getUTCDay() + 6) % 7; // Senin = 0
  return addDays(date, -dow);
}

// Minggu ISO: tahun dan nomor minggu (berdasarkan hari Kamis di minggu itu)
function isoWeek(date) {
  const thursday = addDays(mondayOf(date), 3);
  const year = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const week = Math.floor((mondayOf(thursday) - mondayOf(jan4)) / (7 * DAY_MS)) + 1;
  return { year, week };
}

function periodFor(type, dateStr) {
  const date = toDate(dateStr);

  if (type === 'daily') {
    return { type, periodKey: fmt(date), periodStart: fmt(date), periodEnd: fmt(date), label: fmt(date) };
  }

  if (type === 'weekly') {
    const { year, week } = isoWeek(date);
    const start = mondayOf(date);
    return {
      type,
      periodKey: `${year}-W${pad(week)}`,
      periodStart: fmt(start),
      periodEnd: fmt(addDays(start, 6)),
      label: `Minggu ${week}, ${year}`,
    };
  }

  if (type === 'monthly') {
    const y = date.getUTCFullYear();
    const m = date.getUTCMonth();
    return {
      type,
      periodKey: `${y}-${pad(m + 1)}`,
      periodStart: fmt(new Date(Date.UTC(y, m, 1))),
      periodEnd: fmt(new Date(Date.UTC(y, m + 1, 0))),
      label: `${BULAN[m]} ${y}`,
    };
  }

  if (type === 'yearly') {
    const y = date.getUTCFullYear();
    return {
      type,
      periodKey: String(y),
      periodStart: `${y}-01-01`,
      periodEnd: `${y}-12-31`,
      label: String(y),
    };
  }

  throw badRequest('Jenis harus daily, weekly, monthly, atau yearly');
}

// Kebalikan: dari kunci periode ke info periode (null bila tidak valid)
function periodFromKey(type, key) {
  try {
    if (type === 'daily' && /^\d{4}-\d{2}-\d{2}$/.test(key)) return periodFor(type, key);
    if (type === 'monthly' && /^\d{4}-\d{2}$/.test(key)) return periodFor(type, `${key}-01`);
    if (type === 'yearly' && /^\d{4}$/.test(key)) return periodFor(type, `${key}-01-01`);
    if (type === 'weekly' && /^\d{4}-W\d{2}$/.test(key)) {
      const [y, w] = key.split('-W').map(Number);
      const jan4 = new Date(Date.UTC(y, 0, 4));
      const monday = addDays(mondayOf(jan4), (w - 1) * 7);
      const p = periodFor(type, fmt(monday));
      return p.periodKey === key ? p : null;
    }
  } catch {
    return null;
  }
  return null;
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

module.exports = { periodFor, periodFromKey, todayStr };