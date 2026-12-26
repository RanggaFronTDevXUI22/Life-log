const prisma = require('../utils/prisma');
const { badRequest } = require('../utils/helpers');
const { periodFor } = require('../utils/periods');

const SECTIONS = ['important', 'later', 'personal', 'recharge'];
const COLORS = ['', 'yellow', 'orange', 'purple', 'green'];

async function getMonth(req, res, next) {
  try {
    const m = req.params.month;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) throw badRequest('Format month harus YYYY-MM');
    const rows = await prisma.todoItem.findMany({
      where: { date: { startsWith: m }, text: { not: '' } },
      select: { date: true, done: true },
    });
    const out = {};
    for (const r of rows) {
      const o = (out[r.date] ||= { total: 0, done: 0 });
      o.total += 1;
      if (r.done) o.done += 1;
    }
    res.json(out);
  } catch (err) {
    next(err);
  }
}

async function getDay(req, res, next) {
  try {
    periodFor('daily', req.params.date);
    const items = await prisma.todoItem.findMany({
      where: { date: req.params.date },
      orderBy: { position: 'asc' },
      select: { section: true, text: true, done: true, color: true },
    });
    res.json({items: items.map((x) => ({ ...x })),});
  } catch (err) {
    next(err);
  }
}

async function putDay(req, res, next) {
  try {
    const date = req.params.date;
    periodFor('daily', date);
    const list = req.body?.items;
    if (!Array.isArray(list) || list.length > 100) {
      throw badRequest('items harus berupa daftar (maksimal 100)');
    }
    const data = list.map((it, i) => {
      if (!SECTIONS.includes(it?.section)) {
        throw badRequest(`Bagian harus salah satu dari: ${SECTIONS.join(', ')}`);
      }
      if (typeof it.text !== 'string' || it.text.length > 500) {
        throw badRequest('Teks harus berupa teks (maksimal 500 karakter)');
      }
      const color = COLORS.includes(it?.color) ? it.color : '';
      return { date, section: it.section, text: it.text, done: it.done === true, color, position: i, updatedAt: new Date() };
    });

    await prisma.$transaction([
      prisma.todoItem.deleteMany({ where: { date } }),
      ...(data.length ? [prisma.todoItem.createMany({ data })] : []),
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

module.exports = { getMonth, getDay, putDay };