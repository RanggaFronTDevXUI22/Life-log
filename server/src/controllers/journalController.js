const prisma = require('../utils/prisma');
const { badRequest, parseId } = require('../utils/helpers');
const { periodFor, periodFromKey, todayStr } = require('../utils/periods');

const TYPES = ['daily', 'weekly', 'monthly', 'yearly'];
const withAnswers = { answers: { orderBy: { position: 'asc' } } };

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

function cleanValue(inputType, value) {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length > 20000) throw badRequest('Jawaban terlalu panjang');
  return v;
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
    if (search) {
      where.answers = { some: { value: { contains: search } } };
    }

    const data = await prisma.journalEntry.findMany({
      where,
      include: withAnswers,
      orderBy: [{ periodStart: 'desc' }, { id: 'desc' }],
    });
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
    const data = await prisma.journalEntry.findUnique({
      where: { type_periodKey: { type, periodKey } },
      include: withAnswers,
    });
    if (!data) throw notFound('Belum ada entri untuk periode ini');
    res.json(shapeEntry(data));
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const data = await prisma.journalEntry.findUnique({
      where: { id: parseId(req.params.id) },
      include: withAnswers,
    });
    if (!data) throw notFound('Entri tidak ditemukan');
    res.json(shapeEntry(data));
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
    if (type === 'daily' && period.periodStart > todayStr()) {
      throw badRequest('Tidak bisa menulis jurnal untuk tanggal yang belum tiba');
    }

    const status = req.body.status === 'final' ? 'final' : 'draft';
    const incoming = req.body.answers;
    if (!Array.isArray(incoming)) throw badRequest('answers harus berupa daftar');

    const existing = await prisma.journalEntry.findUnique({
      where: { type_periodKey: { type, periodKey } },
      include: withAnswers,
    });

    let entry = existing;

    // Entri baru: salin pertanyaan dari template aktif (snapshot)
    if (!entry) {
      const tpl = await prisma.journalTemplate.findFirst({
        where: { type, isActive: true },
        include: { questions: { orderBy: { position: 'asc' } } },
      });
      if (!tpl) throw badRequest('Belum ada template aktif untuk jenis ini');

      entry = await prisma.journalEntry.create({
        data: {
          type,
          periodKey,
          periodStart: period.periodStart,
          periodEnd: period.periodEnd,
          status: 'draft',
          templateId: tpl.id,
          templateName: tpl.name,
          answers: {
            create: tpl.questions.map((q) => ({
              questionId: q.id,
              label: q.label,
              inputType: q.inputType,
              required: q.required,
              options: q.options,
              position: q.position,
              value: '',
            })),
          },
        },
        include: withAnswers,
      });
    }

    // Petakan jawaban masuk (berdasarkan position) ke jawaban milik entri ini
    const byPosition = new Map(entry.answers.map((a) => [a.position, a]));
    const values = new Map();
    for (const item of incoming) {
      const answer = byPosition.get(item?.position);
      if (!answer) throw badRequest(`Pertanyaan nomor ${item?.position} tidak ada di entri ini`);
      const value = cleanValue(answer.inputType, item.value);
      checkValueType(answer, value);
      values.set(answer.id, value);
    }

    // Nilai akhir tiap jawaban: yang baru dikirim, atau yang lama
    const finalValue = (a) => (values.has(a.id) ? values.get(a.id) : a.value);

    if (status === 'final') {
      const missing = entry.answers.filter((a) => a.required && finalValue(a) === '');
      if (missing.length) {
        throw badRequest(`Pertanyaan wajib belum diisi: ${missing.map((a) => a.label).join(', ')}`);
      }
    }

    await prisma.$transaction([
      ...[...values].map(([id, value]) =>
        prisma.journalAnswer.update({ where: { id }, data: { value } })
      ),
      prisma.journalEntry.update({
        where: { id: entry.id },
        data: { status: existing && existing.status === 'final' && status === 'draft' ? 'final' : status },
      }),
    ]);

    const saved = await prisma.journalEntry.findUnique({
      where: { id: entry.id },
      include: withAnswers,
    });
    res.status(existing ? 200 : 201).json(shapeEntry(saved));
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

module.exports = { getPeriod, getAll, getByPeriod, getOne, save, remove };