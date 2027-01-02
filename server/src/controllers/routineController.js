const prisma = require('../utils/prisma');
const { badRequest, parseId } = require('../utils/helpers');

const KINDS = ['base', 'special'];
const DAY_TYPES = ['all', 'school_intern', 'holiday', 'weekend', 'custom'];
const TIME_BLOCKS = ['morning', 'afternoon', 'evening', 'night'];
const CATEGORIES = ['personal', 'recharge', 'important', 'later', 'general', 'health', 'work', 'study'];
const SCHEDULE_TYPES = ['fixed', 'flexible'];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function inferTimeBlock(startTime) {
  if (!startTime || !TIME_RE.test(startTime)) return 'morning';
  const hour = Number(startTime.slice(0, 2));
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  if (hour < 21) return 'evening';
  return 'night';
}

function notFound(msg) {
  const err = new Error(msg);
  err.status = 404;
  return err;
}

async function attachActivities(templates) {
  if (!templates.length) return templates;
  const acts = await prisma.routineActivity.findMany({
    where: { templateId: { in: templates.map((t) => t.id) } },
    orderBy: [{ position: 'asc' }, { id: 'asc' }],
  });
  const byTpl = new Map();
  for (const a of acts) {
    if (!byTpl.has(a.templateId)) byTpl.set(a.templateId, []);
    byTpl.get(a.templateId).push(a);
  }
  return templates.map((t) => ({ ...t, activities: byTpl.get(t.id) || [] }));
}

async function ensureBaseTemplate() {
  const existing = await prisma.routineTemplate.findFirst({ where: { kind: 'base' } });
  if (existing) return existing;
  return prisma.routineTemplate.create({
    data: {
      kind: 'base',
      name: 'Rutinitas Dasar',
      description: 'Template aktivitas harian utama',
      dayType: 'all',
      isActive: true,
      updatedAt: new Date(),
    },
  });
}

async function listTemplates(req, res, next) {
  try {
    await ensureBaseTemplate();
    const rows = await prisma.routineTemplate.findMany({
      orderBy: [{ kind: 'asc' }, { id: 'asc' }],
    });
    const templates = await attachActivities(rows);
    res.json({ templates });
  } catch (err) {
    next(err);
  }
}

async function createTemplate(req, res, next) {
  try {
    const kind = KINDS.includes(req.body?.kind) ? req.body.kind : 'special';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) throw badRequest('Nama template wajib diisi (maksimal 120 karakter)');

    const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 500) : '';
    const dayType = DAY_TYPES.includes(req.body?.dayType)
      ? req.body.dayType
      : kind === 'base'
        ? 'all'
        : 'custom';
    const weekday = req.body?.weekday === null || req.body?.weekday === undefined
      ? null
      : Number(req.body.weekday);
    if (weekday !== null && (!Number.isInteger(weekday) || weekday < 1 || weekday > 7)) {
      throw badRequest('weekday harus 1 sampai 7');
    }

    const created = await prisma.routineTemplate.create({
      data: { kind, name, description, weekday, dayType, isActive: req.body?.isActive !== false, updatedAt: new Date() },
    });
    res.status(201).json({ ...created, activities: [] });
  } catch (err) {
    next(err);
  }
}

async function updateTemplate(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const existing = await prisma.routineTemplate.findUnique({ where: { id } });
    if (!existing) throw notFound('Template rutinitas tidak ditemukan');

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!name || name.length > 120) throw badRequest('Nama template wajib diisi (maksimal 120 karakter)');

    const description =
      typeof req.body?.description === 'string'
        ? req.body.description.trim().slice(0, 500)
        : existing.description;
    const dayType = DAY_TYPES.includes(req.body?.dayType) ? req.body.dayType : existing.dayType;
    const weekday =
      req.body?.weekday === undefined
        ? existing.weekday
        : req.body.weekday === null
          ? null
          : Number(req.body.weekday);
    if (weekday !== null && (!Number.isInteger(weekday) || weekday < 1 || weekday > 7)) {
      throw badRequest('weekday harus 1 sampai 7');
    }

    const updated = await prisma.routineTemplate.update({
      where: { id },
      data: {
        name,
        description,
        dayType,
        weekday,
        isActive: typeof req.body?.isActive === 'boolean' ? req.body.isActive : existing.isActive,
        updatedAt: new Date(),
      },
    });
    const [withActs] = await attachActivities([updated]);
    res.json(withActs);
  } catch (err) {
    next(err);
  }
}

async function saveActivities(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const existing = await prisma.routineTemplate.findUnique({ where: { id } });
    if (!existing) throw notFound('Template rutinitas tidak ditemukan');

    const list = req.body?.activities;
    if (!Array.isArray(list) || list.length > 100) {
      throw badRequest('activities harus berupa daftar (maksimal 100)');
    }

    const data = list.map((a, i) => {
      const title = typeof a?.title === 'string' ? a.title.trim() : '';
      if (!title || title.length > 200) {
        throw badRequest(`Aktivitas #${i + 1}: judul wajib diisi (maksimal 200 karakter)`);
      }
      const startTime = a.startTime ? String(a.startTime).trim() : null;
      if (startTime && !TIME_RE.test(startTime)) {
        throw badRequest(`Aktivitas #${i + 1}: jam mulai harus HH:MM`);
      }
      const endTime = a.endTime ? String(a.endTime).trim() : null;
      if (endTime && !TIME_RE.test(endTime)) {
        throw badRequest(`Aktivitas #${i + 1}: jam selesai harus HH:MM`);
      }
      const category = CATEGORIES.includes(a.category) ? a.category : 'personal';
      const timeBlock = TIME_BLOCKS.includes(a.timeBlock) ? a.timeBlock : inferTimeBlock(startTime);
      const scheduleType = SCHEDULE_TYPES.includes(a.scheduleType)
        ? a.scheduleType
        : startTime
          ? 'fixed'
          : 'flexible';
      const durationMinutes =
        a.durationMinutes === null || a.durationMinutes === undefined || a.durationMinutes === ''
          ? null
          : Number(a.durationMinutes);
      if (
        durationMinutes !== null &&
        (!Number.isInteger(durationMinutes) || durationMinutes < 1 || durationMinutes > 1440)
      ) {
        throw badRequest(`Aktivitas #${i + 1}: durasi harus 1..1440 menit`);
      }
      return {
        templateId: id,
        timeBlock,
        title,
        description: typeof a.description === 'string' ? a.description.trim().slice(0, 500) : '',
        category,
        scheduleType,
        startTime,
        endTime,
        durationMinutes,
        isEnabled: a.isEnabled !== false,
        position: i,
        updatedAt: new Date(),
      };
    });

    await prisma.$transaction([
      prisma.routineActivity.deleteMany({ where: { templateId: id } }),
      ...(data.length ? [prisma.routineActivity.createMany({ data })] : []),
    ]);

    const activities = await prisma.routineActivity.findMany({
      where: { templateId: id },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    });
    res.json({ activities });
  } catch (err) {
    next(err);
  }
}

async function removeTemplate(req, res, next) {
  try {
    const id = parseId(req.params.id);
    const existing = await prisma.routineTemplate.findUnique({ where: { id } });
    if (!existing) throw notFound('Template rutinitas tidak ditemukan');
    if (existing.kind === 'base') {
      const baseCount = await prisma.routineTemplate.count({ where: { kind: 'base' } });
      if (baseCount <= 1) throw badRequest('Minimal harus ada 1 template rutinitas dasar');
    }
    await prisma.routineTemplate.delete({ where: { id } });
    res.json({ message: 'Template rutinitas dihapus' });
  } catch (err) {
    next(err);
  }
}

module.exports = { listTemplates, createTemplate, updateTemplate, saveActivities, removeTemplate };
