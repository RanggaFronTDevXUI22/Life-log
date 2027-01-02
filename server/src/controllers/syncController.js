const crypto = require('crypto');
const prisma = require('../utils/prisma');
const { badRequest } = require('../utils/helpers');
const { periodFromKey } = require('../utils/periods');
const { checkValueType } = require('./journalController');
const { attachAnswers } = require('../utils/relations');

const TYPES = ['daily', 'weekly', 'monthly', 'yearly'];
const INPUTS = ['short_text', 'long_text', 'date', 'select', 'mood'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function shape(e) {
  return {
    uuid: e.uuid,
    type: e.type,
    periodKey: e.periodKey,
    periodStart: e.periodStart,
    periodEnd: e.periodEnd,
    status: e.status,
    templateName: e.templateName,
    revision: e.revision,
    updatedAt: e.updatedAt,
    answers: e.answers.map((a) => ({
      position: a.position,
      label: a.label,
      inputType: a.inputType,
      required: a.required,
      options: a.options ? JSON.parse(a.options) : null,
      value: a.value,
    })),
  };
}

function clean(e) {
  if (!UUID_RE.test(e?.uuid)) throw badRequest('uuid tidak valid');
  if (!TYPES.includes(e.type)) throw badRequest('Jenis tidak valid');
  const period = periodFromKey(e.type, e.periodKey);
  if (!period) throw badRequest('Kunci periode tidak valid');
  const status = e.status === 'final' ? 'final' : 'draft';
  if (!Array.isArray(e.answers) || e.answers.length === 0 || e.answers.length > 60) {
    throw badRequest('Daftar jawaban tidak valid');
  }

  const seen = new Set();
  const answers = e.answers.map((a) => {
    if (!Number.isInteger(a?.position) || seen.has(a.position)) {
      throw badRequest('Nomor pertanyaan tidak valid atau ganda');
    }
    seen.add(a.position);
    const label = typeof a.label === 'string' ? a.label.trim() : '';
    if (!label || label.length > 200) throw badRequest('Judul pertanyaan tidak valid');
    if (!INPUTS.includes(a.inputType)) throw badRequest('Jenis input tidak valid');
    if (typeof a.value !== 'string') throw badRequest(`Jawaban nomor ${a.position} harus berupa teks`);
    const value = a.value.trim();
    if (value.length > 20000) throw badRequest('Jawaban terlalu panjang');

    let options = null;
    if (a.inputType === 'select') {
      const opts = Array.isArray(a.options) ? a.options.filter((o) => typeof o === 'string' && o) : [];
      if (opts.length < 2 || opts.length > 20) throw badRequest('Pilihan tidak valid');
      options = JSON.stringify(opts);
    }
    const row = { position: a.position, label, inputType: a.inputType, required: a.required === true, options, value };
    checkValueType(row, value);
    return row;
  });

  if (status === 'final') {
    const missing = answers.filter((a) => a.required && a.value === '');
    if (missing.length) throw badRequest(`Pertanyaan wajib belum diisi: ${missing.map((a) => a.label).join(', ')}`);
  }

  return {
    uuid: e.uuid,
    type: e.type,
    periodKey: e.periodKey,
    period,
    status,
    templateName: (typeof e.templateName === 'string' && e.templateName.trim().slice(0, 100)) || 'Template',
    answers,
    baseRevision: Number.isInteger(e.baseRevision) ? e.baseRevision : 0,
  };
}

function sameContent(server, e) {
  if (server.status !== e.status || server.answers.length !== e.answers.length) return false;
  const mine = new Map(e.answers.map((a) => [a.position, a.value]));
  return server.answers.every((a) => mine.get(a.position) === a.value);
}

async function applyOne(raw, retry = true) {
  if (raw?.deleted === true) {
    if (!UUID_RE.test(raw?.uuid)) throw badRequest('uuid tidak valid');
    const existing = await prisma.journalEntry.findUnique({ where: { uuid: raw.uuid } });
    if (existing) {
      await prisma.journalEntry.delete({ where: { id: existing.id } });
    }
    return { uuid: raw.uuid, result: 'deleted' };
  }

  const e = clean(raw);
  const withAns = async (entry) => (entry ? (await attachAnswers([entry]))[0] : null);

  const byUuid = await withAns(await prisma.journalEntry.findUnique({ where: { uuid: e.uuid } }));

  if (!byUuid) {
    const byPeriod = await withAns(
      await prisma.journalEntry.findUnique({
        where: { type_periodKey: { type: e.type, periodKey: e.periodKey } },
      })
    );
    if (byPeriod) {
      return { uuid: e.uuid, result: 'conflict', reason: 'Periode ini sudah punya entri lain di server', server: shape(byPeriod) };
    }
    try {
      const created = await prisma.$transaction(async (tx) => {
        const row = await tx.journalEntry.create({
          data: {
            uuid: e.uuid,
            type: e.type,
            periodKey: e.periodKey,
            periodStart: e.period.periodStart,
            periodEnd: e.period.periodEnd,
            status: e.status,
            templateName: e.templateName,
            updatedAt: new Date(),
          },
        });
        await tx.journalAnswer.createMany({
          data: e.answers.map((a) => ({ ...a, entryId: row.id })),
        });
        return row;
      });
      return { uuid: e.uuid, result: 'applied', server: shape(await withAns(created)) };
    } catch (err) {
      if (err.code === 'P2002' && retry) return applyOne(raw, false);
      throw err;
    }
  }

  if (sameContent(byUuid, e)) return { uuid: e.uuid, result: 'applied', server: shape(byUuid) };

  if (byUuid.revision !== e.baseRevision) {
    return { uuid: e.uuid, result: 'conflict', reason: 'Server sudah berubah sejak terakhir sinkron', server: shape(byUuid) };
  }

  const positions = new Set(byUuid.answers.map((a) => a.position));
  if (e.answers.some((a) => !positions.has(a.position))) {
    throw badRequest('Struktur pertanyaan tidak cocok dengan entri di server');
  }

  await prisma.$transaction([
    ...byUuid.answers.map((a) => {
      const next = e.answers.find((x) => x.position === a.position);
      return prisma.journalAnswer.update({ where: { id: a.id }, data: { value: next ? next.value : a.value } });
    }),
    prisma.journalEntry.update({
      where: { id: byUuid.id },
      data: { status: e.status, revision: { increment: 1 }, updatedAt: new Date() },
    }),
  ]);

  const saved = await withAns(await prisma.journalEntry.findUnique({ where: { id: byUuid.id } }));
  return { uuid: e.uuid, result: 'applied', server: shape(saved) };
}

async function push(req, res, next) {
  try {
    const list = req.body?.entries;
    if (!Array.isArray(list) || list.length === 0 || list.length > 50) {
      throw badRequest('entries harus berisi 1 sampai 50 entri');
    }
    const results = [];
    for (const raw of list) {
      try {
        results.push(await applyOne(raw));
      } catch (err) {
        results.push({ uuid: raw?.uuid ?? null, result: 'error', message: err.status ? err.message : 'Kesalahan server' });
        if (!err.status) console.error(err);
      }
    }
    res.json({ serverTime: new Date().toISOString(), results });
  } catch (err) {
    next(err);
  }
}

async function pull(req, res, next) {
  try {
    const since = req.query.since ? new Date(req.query.since) : new Date(0);
    if (isNaN(since.getTime())) throw badRequest('since tidak valid');

    // Pastikan entri lama tanpa uuid tetap ikut tersinkron
    const missingUuid = await prisma.journalEntry.findMany({
      where: { uuid: null },
      select: { id: true },
    });
    if (missingUuid.length) {
      await prisma.$transaction(
        missingUuid.map((row) =>
          prisma.journalEntry.update({
            where: { id: row.id },
            data: { uuid: crypto.randomUUID() },
          })
        )
      );
    }

    const [rows0, liveRows] = await Promise.all([
      prisma.journalEntry.findMany({
        where: { updatedAt: { gte: since }, uuid: { not: null } },
        orderBy: { updatedAt: 'asc' },
        take: 501,
      }),
      prisma.journalEntry.findMany({
        where: { uuid: { not: null } },
        select: { uuid: true },
      }),
    ]);
    const rows = await attachAnswers(rows0);
    res.json({
      serverTime: new Date().toISOString(),
      hasMore: rows.length > 500,
      entries: rows.slice(0, 500).map(shape),
      presentUuids: liveRows.map((r) => r.uuid),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { push, pull };