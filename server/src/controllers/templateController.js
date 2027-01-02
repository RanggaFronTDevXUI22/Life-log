const prisma = require('../utils/prisma');
const { badRequest, parseId } = require('../utils/helpers');
const { attachQuestions } = require('../utils/relations');

const TYPES = ['daily', 'weekly', 'monthly', 'yearly'];
const INPUTS = ['short_text', 'long_text', 'date', 'select', 'mood'];

function shape(t) {
  return {
    ...t,
    questions: (t.questions || []).map((q) => ({
      ...q,
      options: q.options ? JSON.parse(q.options) : null,
    })),
  };
}

function validateName(value) {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) throw badRequest('Nama template wajib diisi');
  if (name.length > 100) throw badRequest('Nama template terlalu panjang');
  return name;
}

function validateQuestions(list) {
  if (!Array.isArray(list) || list.length === 0) {
    throw badRequest('Template minimal punya 1 pertanyaan');
  }
  if (list.length > 50) throw badRequest('Maksimal 50 pertanyaan');

  return list.map((q, i) => {
    const n = i + 1;
    const label = typeof q?.label === 'string' ? q.label.trim() : '';
    if (!label) throw badRequest(`Pertanyaan ${n}: judul wajib diisi`);
    if (label.length > 200) throw badRequest(`Pertanyaan ${n}: judul terlalu panjang`);
    if (!INPUTS.includes(q.inputType)) {
      throw badRequest(`Pertanyaan ${n}: jenis input tidak valid`);
    }

    let options = null;
    if (q.inputType === 'select') {
      const opts = Array.isArray(q.options)
        ? q.options.map((o) => (typeof o === 'string' ? o.trim() : '')).filter(Boolean)
        : [];
      if (opts.length < 2) throw badRequest(`Pertanyaan ${n}: pilihan minimal 2`);
      if (opts.length > 20 || opts.some((o) => o.length > 100)) {
        throw badRequest(`Pertanyaan ${n}: pilihan terlalu banyak atau terlalu panjang`);
      }
      options = JSON.stringify(opts);
    }

    return {
      label,
      inputType: q.inputType,
      required: q.required === true,
      options,
      position: i + 1,
    };
  });
}

async function findOrFail(id) {
  const t = await prisma.journalTemplate.findUnique({ where: { id } });
  if (!t) {
    const err = new Error('Template tidak ditemukan');
    err.status = 404;
    throw err;
  }
  return t;
}

async function getAll(req, res, next) {
  try {
    const where = TYPES.includes(req.query.type) ? { type: req.query.type } : {};
    const rows = await prisma.journalTemplate.findMany({
      where,
      orderBy: [{ type: 'asc' }, { id: 'asc' }],
    });
    const data = await attachQuestions(rows);
    res.json(data.map(shape));
  } catch (err) {
    next(err);
  }
}

async function getActive(req, res, next) {
  try {
    const { type } = req.params;
    if (!TYPES.includes(type)) throw badRequest('Jenis tidak valid');
    const row = await prisma.journalTemplate.findFirst({
      where: { type, isActive: true },
    });
    if (!row) {
      return res.status(404).json({ error: 'Belum ada template aktif untuk jenis ini' });
    }
    const [data] = await attachQuestions([row]);
    res.json(shape(data));
  } catch (err) {
    next(err);
  }
}

async function getOne(req, res, next) {
  try {
    const row = await prisma.journalTemplate.findUnique({
      where: { id: parseId(req.params.id) },
    });
    if (!row) return res.status(404).json({ error: 'Template tidak ditemukan' });
    const [data] = await attachQuestions([row]);
    res.json(shape(data));
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    const { type } = req.body;
    if (!TYPES.includes(type)) throw badRequest('Jenis harus daily, weekly, monthly, atau yearly');
    const name = validateName(req.body.name);
    const questions = validateQuestions(req.body.questions);

    const hasActive = await prisma.journalTemplate.count({ where: { type, isActive: true } });
    const activate = req.body.activate === true || hasActive === 0;

    const created = await prisma.$transaction(async (tx) => {
      if (activate) {
        await tx.journalTemplate.updateMany({
          where: { type, isActive: true },
          data: { isActive: false },
        });
      }
      const tpl = await tx.journalTemplate.create({
        data: { type, name, isActive: activate, updatedAt: new Date() },
      });
      await tx.templateQuestion.createMany({
        data: questions.map((q) => ({ ...q, templateId: tpl.id })),
      });
      return tpl;
    });
    const [data] = await attachQuestions([created]);
    res.status(201).json(shape(data));
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const id = parseId(req.params.id);
    await findOrFail(id);
    const name = validateName(req.body.name);
    const questions = validateQuestions(req.body.questions);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.templateQuestion.deleteMany({ where: { templateId: id } });
      const tpl = await tx.journalTemplate.update({
        where: { id },
        data: { name, updatedAt: new Date() },
      });
      await tx.templateQuestion.createMany({
        data: questions.map((q) => ({ ...q, templateId: id })),
      });
      return tpl;
    });
    const [data] = await attachQuestions([updated]);
    res.json(shape(data));
  } catch (err) {
    next(err);
  }
}

async function activate(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const t = await findOrFail(id);

    const updated = await prisma.$transaction(async (tx) => {
      await tx.journalTemplate.updateMany({
        where: { type: t.type, isActive: true },
        data: { isActive: false },
      });
      return tx.journalTemplate.update({
        where: { id },
        data: { isActive: true },
      });
    });
    const [data] = await attachQuestions([updated]);
    res.json(shape(data));
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const t = await findOrFail(id);

    await prisma.$transaction(async (tx) => {
      await tx.journalTemplate.delete({ where: { id } });
      if (t.isActive) {
        const next = await tx.journalTemplate.findFirst({
          where: { type: t.type },
          orderBy: { id: 'desc' },
        });
        if (next) {
          await tx.journalTemplate.update({ where: { id: next.id }, data: { isActive: true } });
        }
      }
    });
    res.json({ message: 'Template dihapus' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, getActive, getOne, create, update, activate, remove };