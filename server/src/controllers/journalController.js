const crypto = require('crypto');
const prisma = require('../utils/prisma');
const { badRequest, parseId } = require('../utils/helpers');
const { periodFor, periodFromKey } = require('../utils/periods');
const { attachAnswers, attachQuestions } = require('../utils/relations');

const TYPES = ['daily', 'weekly', 'monthly', 'yearly'];

async function findEntry(type, periodKey) {
  const entry = await prisma.journalEntry.findUnique({
    where: { type_periodKey: { type, periodKey } },
  });
  if (!entry) return null;
  const [withAns] = await attachAnswers([entry]);
  return withAns;
}

function checkType(type) {
  if (!TYPES.includes(type)) throw badRequest('Jenis harus daily, weekly, monthly, atau yearly');
}

function shapeEntry(e) {
  return {
    ...e,
    answers: (e.answers || []).map((a) => ({
      ...a,
      options: a.options ? JSON.parse(a.options) : null,
    })),
  };
}

function notFound(message) {
  const err = new Error(message);
  err.status = 404;
  return err;
}

// Pastikan nilai sesuai jenis input; kosong selalu boleh
function checkValueType(answer, value) {
  if (value === '') return;
  if (answer.inputType === 'mood' && !/^[1-5]$/.test(value)) {
    throw badRequest(`"${answer.label}": mood harus 1 sampai 5`);
  }
  if (answer.inputType === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw badRequest(`"${answer.label}": format tanggal harus YYYY-MM-DD`);
  }
  if (answer.inputType === 'select') {
    const opts = answer.options ? JSON.parse(answer.options) : [];
    if (!opts.includes(value)) throw badRequest(`"${answer.label}": pilihan tidak valid`);
  }
}

async function getPeriod(req, res, next) {
  try {
    checkType(req.params.type);
    res.json(periodFor(req.params.type, req.params.date));
  } catch (err) {
    next(err);
  }
}

async function getAll(req, res, next) {
  try {
    const { type, status, from, to, search } = req.query;
    const where = {};
    if (TYPES.includes(type)) where.type = type;
    if (status === 'draft' || status === 'final') where.status = status;
    if (from || to) {
      where.periodStart = {};
      if (from) where.periodStart.gte = from;
      if (to) where.periodStart.lte = to;
    }
    const hits = await prisma.journalAnswer.findMany({
      where: search ? { value: { contains: search, not: '' } } : { value: { not: '' } },
      select: { entryId: true },
    });
    where.id = { in: [...new Set(hits.map((h) => h.entryId))] };

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 500);
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0);
    const rows = await prisma.journalEntry.findMany({
      where,
      orderBy: [{ periodStart: 'desc' }, { id: 'desc' }],
      take: limit,
      skip: offset,
    });
    const data = await attachAnswers(rows);
    res.json(data.map(shapeEntry));
  } catch (err) {
    next(err);
  }
}

async function getByPeriod(req, res, next) {
  try {
    const { type, periodKey } = req.params;
    checkType(type);
    if (!periodFromKey(type, periodKey)) throw badRequest('Kunci periode tidak valid');
    const entry = await prisma.journalEntry.findUnique({
      where: { type_periodKey: { type, periodKey } },
    });
    if (!entry) throw notFound('Belum ada entri untuk periode ini');
    const [withAns] = await attachAnswers([entry]);
    res.json(shapeEntry(withAns));
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const entry = await prisma.journalEntry.findUnique({
      where: { id: parseId(req.params.id) },
    });
    if (!entry) throw notFound('Entri tidak ditemukan');
    const [withAns] = await attachAnswers([entry]);
    res.json(shapeEntry(withAns));
  } catch (err) {
    next(err);
  }
}

async function save(req, res, next) {
  try {
    const { type, periodKey } = req.params;
    checkType(type);
    const period = periodFromKey(type, periodKey);
    if (!period) throw badRequest('Kunci periode tidak valid');

    const status = req.body.status === 'final' ? 'final' : 'draft';
    if (!Array.isArray(req.body.answers)) throw badRequest('answers harus berupa daftar');

    // 1. Periksa bentuk jawaban masuk, sebelum menyentuh database
    const items = req.body.answers.map((item) => {
      const position = item?.position;
      if (!Number.isInteger(position)) {
        throw badRequest('Setiap jawaban harus punya nomor pertanyaan (position)');
      }
      if (typeof item.value !== 'string') {
        throw badRequest(`Jawaban nomor ${position} harus berupa teks`);
      }
      const value = item.value.trim();
      if (value.length > 20000) throw badRequest('Jawaban terlalu panjang');
      return { position, value };
    });

    // 2. Tentukan struktur pertanyaan: dari entri yang ada, atau dari template aktif
    let existing = await findEntry(type, periodKey);
    let template = null;
    let structure;
    if (existing) {
      structure = existing.answers;
    } else {
      const tpl = await prisma.journalTemplate.findFirst({
        where: { type, isActive: true },
      });
      if (!tpl) throw badRequest('Belum ada template aktif untuk jenis ini');
      const [withQs] = await attachQuestions([tpl]);
      template = withQs;
      structure = template.questions;
    }

    // 3. Validasi nilai terhadap struktur
    const byPosition = new Map(structure.map((s) => [s.position, s]));
    const values = new Map();
    for (const { position, value } of items) {
      const s = byPosition.get(position);
      if (!s) throw badRequest(`Pertanyaan nomor ${position} tidak ada di entri ini`);
      checkValueType(s, value);
      values.set(position, value);
    }
    const current = (s) => (values.has(s.position) ? values.get(s.position) : existing ? s.value : '');

    if (status === 'final') {
      const missing = structure.filter((s) => s.required && current(s) === '');
      if (missing.length) {
        throw badRequest(`Pertanyaan wajib belum diisi: ${missing.map((s) => s.label).join(', ')}`);
      }
    }

    // 4. Simpan. Entri baru dibuat sekali jalan bersama jawabannya lewat query datar.
    async function update(entry) {
      await prisma.$transaction([
        ...entry.answers
          .filter((a) => values.has(a.position))
          .map((a) => prisma.journalAnswer.update({ where: { id: a.id }, data: { value: values.get(a.position) } })),
        prisma.journalEntry.update({
          where: { id: entry.id },
          data: {
            uuid: entry.uuid || crypto.randomUUID(),
            status: entry.status === 'final' && status === 'draft' ? 'final' : status,
            revision: { increment: 1 },
            updatedAt: new Date(),
          },
        }),
      ]);
      return entry.id;
    }

    let id;
    let created = false;
    if (existing) {
      id = await update(existing);
    } else {
      try {
        id = await prisma.$transaction(async (tx) => {
          const e = await tx.journalEntry.create({
            data: {
              uuid: crypto.randomUUID(),
              type,
              periodKey,
              periodStart: period.periodStart,
              periodEnd: period.periodEnd,
              status,
              templateId: template.id,
              templateName: template.name,
              updatedAt: new Date(),
            },
          });
          if (structure.length) {
            await tx.journalAnswer.createMany({
              data: structure.map((q) => ({
                entryId: e.id,
                questionId: q.id,
                label: q.label,
                inputType: q.inputType,
                required: q.required,
                options: q.options,
                position: q.position,
                value: values.get(q.position) ?? '',
              })),
            });
          }
          return e.id;
        });
        created = true;
      } catch (err) {
        if (err.code !== 'P2002') throw err;
        // Tab lain baru saja membuat entri ini: perbarui saja
        existing = await findEntry(type, periodKey);
        id = await update(existing);
      }
    }

    const data = await prisma.journalEntry.findUnique({
      where: { id },
    });
    const [withAns] = await attachAnswers([data]);
    res.status(created ? 201 : 200).json(shapeEntry(withAns));
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await prisma.journalEntry.delete({ where: { id: parseId(req.params.id) } });
    res.json({ message: 'Entri dihapus' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getPeriod, getAll, getByPeriod, getOne, save, remove, checkValueType };