const prisma = require('../utils/prisma');
const { badRequest, parseId } = require('../utils/helpers');
const { periodFor } = require('../utils/periods');

const shape = (n) => ({ id: n.id, date: n.date, title: n.title, body: n.body });

async function getDay(req, res, next) {
  try {
    periodFor('daily', req.params.date);
    const rows = await prisma.learnNote.findMany({ where: { date: req.params.date }, orderBy: { id: 'asc' } });
    res.json({ notes: rows.map(shape) });
  } catch (err) {
    next(err);
  }
}

async function create(req, res, next) {
  try {
    periodFor('daily', req.params.date);
  const n = await prisma.learnNote.create({ data: { date: req.params.date, updatedAt: new Date() } });
    res.status(201).json(shape(n));
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const { title, body } = req.body || {};
    if (typeof title !== 'string' || typeof body !== 'string') throw badRequest('Judul dan isi harus berupa teks');
    if (title.length > 200) throw badRequest('Judul maksimal 200 karakter');
    if (body.length > 20000) throw badRequest('Isi maksimal 20.000 karakter');
    const n = await prisma.learnNote.update({ where: { id: parseId(req.params.id) }, data: { title, body, updatedAt: new Date() } });
    res.json(shape(n));
  } catch (err) {
    next(err);
  }
}

async function remove(req, res, next) {
  try {
    await prisma.learnNote.delete({ where: { id: parseId(req.params.id) } });
    res.json({ message: 'Catatan dihapus' });
  } catch (err) {
    next(err);
  }
}

module.exports = { getDay, create, update, remove };