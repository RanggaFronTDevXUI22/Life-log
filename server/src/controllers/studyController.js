const prisma = require('../utils/prisma');
const { badRequest, parseId } = require('../utils/helpers');
const { periodFor } = require('../utils/periods');

const NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function weekdayOf(date) {
  periodFor('daily', date); // memvalidasi format dan tanggal
  const [y, m, d] = date.split('-').map(Number);
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1;
}

function clean(body) {
  const weekday = body?.weekday;
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) throw badRequest('Hari harus 1 (Senin) sampai 7 (Minggu)');
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title || title.length > 200) throw badRequest('Judul wajib diisi (maksimal 200 karakter)');
  const startTime = body.startTime ? String(body.startTime) : null;
  if (startTime && !TIME_RE.test(startTime)) throw badRequest('Jam harus berformat HH:MM');
  const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 20000) : null;
  return { weekday, title, startTime, note };
}

async function getPlan(req, res, next) {
  try {
    const rows = await prisma.studyPlan.findMany({
      orderBy: [{ weekday: 'asc' }, { startTime: 'asc' }, { position: 'asc' }],
    });
    res.json(rows.map((r) => ({ ...r, weekdayName: NAMES[r.weekday - 1] })));
  } catch (err) {
    next(err);
  }
}

async function createPlan(req, res, next) {
  try {
    const data = clean(req.body);
    const position = await prisma.studyPlan.count({ where: { weekday: data.weekday } });
    res.status(201).json(await prisma.studyPlan.create({ data: { ...data, position } }));
  } catch (err) {
    next(err);
  }
}

async function updatePlan(req, res, next) {
  try {
    const id = parseId(req.params.id);
    res.json(await prisma.studyPlan.update({ where: { id }, data: clean(req.body) }));
  } catch (err) {
    next(err);
  }
}

async function deletePlan(req, res, next) {
  try {
    await prisma.studyPlan.delete({ where: { id: parseId(req.params.id) } });
    res.json({ message: 'Jadwal dihapus' });
  } catch (err) {
    next(err);
  }
}

async function getDay(req, res, next) {
  try {
    const { date } = req.params;
    const weekday = weekdayOf(date);
    const [plans, checks] = await Promise.all([
      prisma.studyPlan.findMany({
        where: { weekday },
        orderBy: [{ startTime: 'asc' }, { position: 'asc' }],
      }),
      prisma.studyCheck.findMany({ where: { date }, select: { planId: true } }),
    ]);
    const done = new Set(checks.map((c) => c.planId));
    res.json({
      date,
      weekday,
      weekdayName: NAMES[weekday - 1],
      items: plans.map((p) => ({ id: p.id, title: p.title, startTime: p.startTime, note: p.note, done: done.has(p.id) })),
    });
  } catch (err) {
    next(err);
  }
}

async function setCheck(req, res, next) {
  try {
    const { date } = req.params;
    const planId = req.body?.planId;
    if (!Number.isInteger(planId)) throw badRequest('planId wajib diisi');
    if (typeof req.body.done !== 'boolean') throw badRequest('done harus true atau false');

    const plan = await prisma.studyPlan.findUnique({ where: { id: planId } });
    if (!plan) throw badRequest('Jadwal tidak ditemukan');
    if (plan.weekday !== weekdayOf(date)) throw badRequest('Jadwal ini bukan untuk hari pada tanggal tersebut');

    if (req.body.done) {
      await prisma.studyCheck.upsert({
        where: { planId_date: { planId, date } },
        create: { planId, date },
        update: {},
      });
    } else {
      await prisma.studyCheck.deleteMany({ where: { planId, date } });
    }
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPlan, createPlan, updatePlan, deletePlan, getDay, setCheck };