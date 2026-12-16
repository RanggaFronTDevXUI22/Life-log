const prisma = require('../utils/prisma');
const { badRequest } = require('../utils/helpers');
const { periodFor, todayStr } = require('../utils/periods');

const BULAN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function shiftDay(str, n) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function moodOf(row) {
  const a = (row.answers || []).find((x) => x.inputType === 'mood' && /^[1-5]$/.test(x.value));
  return a ? Number(a.value) : null;
}

// Dua query datar, tanpa relasi bersarang
async function loadFilled(type, extraWhere = {}) {
  const entries = await prisma.journalEntry.findMany({
    where: { type, ...extraWhere },
    select: { id: true, periodKey: true, periodStart: true, status: true },
    orderBy: { periodStart: 'asc' },
  });
  if (entries.length === 0) return [];

  const answers = await prisma.journalAnswer.findMany({
    where: { entryId: { in: entries.map((e) => e.id) } },
    select: { entryId: true, inputType: true, value: true },
  });

  const byEntry = new Map();
  for (const a of answers) {
    if (!byEntry.has(a.entryId)) byEntry.set(a.entryId, []);
    byEntry.get(a.entryId).push(a);
  }

  return entries
    .map((e) => ({ ...e, answers: byEntry.get(e.id) || [] }))
    .filter((r) => r.answers.some((a) => a.value !== ''));
}

async function overview(req, res, next) {
  try {
    const today = todayStr();
    const [daily, weekly, monthly, yearly] = await Promise.all([
      loadFilled('daily'),
      loadFilled('weekly'),
      loadFilled('monthly'),
      loadFilled('yearly'),
    ]);

    const days = new Set(daily.map((r) => r.periodStart));

    // Runtutan saat ini: tidak putus sampai hari ini berakhir
    let cursor = days.has(today) ? today : shiftDay(today, -1);
    let current = 0;
    while (days.has(cursor)) {
      current += 1;
      cursor = shiftDay(cursor, -1);
    }

    // Rekor runtutan
    let longest = 0;
    let run = 0;
    let prev = null;
    for (const d of [...days].sort()) {
      run = prev && shiftDay(prev, 1) === d ? run + 1 : 1;
      longest = Math.max(longest, run);
      prev = d;
    }

    // 30 hari terakhir (termasuk hari ini)
    const windowStart = shiftDay(today, -29);
    let writtenDays = 0;
    for (let i = 0; i < 30; i++) {
      if (days.has(shiftDay(windowStart, i))) writtenDays += 1;
    }

    // Mood: rata-rata dan sebaran
    const moods = daily.map(moodOf).filter((m) => m !== null);
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    moods.forEach((m) => (distribution[m] += 1));
    const average = moods.length
      ? Math.round((moods.reduce((s, m) => s + m, 0) / moods.length) * 10) / 10
      : null;

    res.json({
      today,
      todayWritten: days.has(today),
      totals: {
        daily: daily.length,
        weekly: weekly.length,
        monthly: monthly.length,
        yearly: yearly.length,
      },
      streak: { current, longest },
      last30: {
        writtenDays,
        windowDays: 30,
        percent: Math.round((writtenDays / 30) * 100),
      },
      mood: { average, count: moods.length, distribution },
      firstEntryDate: daily.length ? daily[0].periodStart : null,
    });
  } catch (err) {
    next(err);
  }
}

async function monthly(req, res, next) {
  try {
    const year = req.query.year || todayStr().slice(0, 4);
    if (!/^\d{4}$/.test(year)) throw badRequest('Tahun harus 4 digit');

    const range = { periodStart: { gte: `${year}-01-01`, lte: `${year}-12-31` } };
    const [daily, weekly, monthlyRef] = await Promise.all([
      loadFilled('daily', range),
      loadFilled('weekly', range),
      loadFilled('monthly', range),
    ]);

    const months = Array.from({ length: 12 }, (_, i) => ({
      month: `${year}-${String(i + 1).padStart(2, '0')}`,
      label: BULAN_PENDEK[i],
      daily: 0,
      reflections: 0,
    }));

    daily.forEach((r) => (months[Number(r.periodStart.slice(5, 7)) - 1].daily += 1));
    [...weekly, ...monthlyRef].forEach(
      (r) => (months[Number(r.periodStart.slice(5, 7)) - 1].reflections += 1)
    );

    res.json({ year, months });
  } catch (err) {
    next(err);
  }
}

async function calendar(req, res, next) {
  try {
    const month = req.params.month;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw badRequest('Format month harus YYYY-MM');

    const p = periodFor('monthly', `${month}-01`);
    const filled = await loadFilled('daily', {
      periodStart: { gte: p.periodStart, lte: p.periodEnd },
    });
    const byDate = new Map(filled.map((r) => [r.periodStart, r]));

    const today = todayStr();
    const total = Number(p.periodEnd.slice(8, 10));
    const days = [];
    for (let d = 1; d <= total; d++) {
      const date = `${month}-${String(d).padStart(2, '0')}`;
      const row = byDate.get(date);
      days.push({
        date,
        day: d,
        status: row ? row.status : null,
        entryId: row ? row.id : null,
        mood: row ? moodOf(row) : null,
        isToday: date === today,
        isFuture: date > today,
      });
    }

    const [y, m] = month.split('-').map(Number);
    const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Senin = 0

    res.json({
      month,
      label: p.label,
      firstWeekday,
      daysInMonth: total,
      writtenDays: filled.length,
      days,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { overview, monthly, calendar };