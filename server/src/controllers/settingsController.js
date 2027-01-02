const prisma = require('../utils/prisma');
const { badRequest } = require('../utils/helpers');

async function getAll(req, res, next) {
  try {
    const rows = await prisma.appSetting.findMany({ orderBy: { key: 'asc' } });
    const settings = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ settings });
  } catch (err) {
    next(err);
  }
}

async function update(req, res, next) {
  try {
    const body = req.body?.settings ?? req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw badRequest('Format pengaturan tidak valid');
    }
    const entries = Object.entries(body);
    if (entries.length > 50) throw badRequest('Maksimal 50 kunci pengaturan per permintaan');

    const ops = entries.map(([rawKey, rawVal]) => {
      const key = String(rawKey || '').trim();
      if (!key || key.length > 64 || !/^[a-zA-Z0-9_.-]+$/.test(key)) {
        throw badRequest(`Kunci pengaturan tidak valid: ${rawKey}`);
      }
      const value = rawVal === null || rawVal === undefined ? '' : String(rawVal);
      if (value.length > 2000) throw badRequest(`Nilai "${key}" terlalu panjang (maksimal 2000 karakter)`);
      const now = new Date();
      return prisma.appSetting.upsert({
        where: { key },
        create: { key, value, updatedAt: now },
        update: { value, updatedAt: now },
      });
    });

    if (ops.length) await prisma.$transaction(ops);

    const rows = await prisma.appSetting.findMany({ orderBy: { key: 'asc' } });
    const settings = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ settings });
  } catch (err) {
    next(err);
  }
}

module.exports = { getAll, update };
