const prisma = require('./prisma');

// Tambah jawaban ke daftar jurnal, lewat query datar
async function attachAnswers(entries) {
  if (!entries.length) return entries;
  const answers = await prisma.journalAnswer.findMany({
    where: { entryId: { in: entries.map((e) => e.id) } },
    orderBy: { position: 'asc' },
  });
  const map = new Map();
  for (const a of answers) {
    if (!map.has(a.entryId)) map.set(a.entryId, []);
    map.get(a.entryId).push(a);
  }
  return entries.map((e) => ({ ...e, answers: map.get(e.id) || [] }));
}

// Tambah pertanyaan ke daftar template, lewat query datar
async function attachQuestions(templates) {
  if (!templates.length) return templates;
  const qs = await prisma.templateQuestion.findMany({
    where: { templateId: { in: templates.map((t) => t.id) } },
    orderBy: { position: 'asc' },
  });
  const map = new Map();
  for (const q of qs) {
    if (!map.has(q.templateId)) map.set(q.templateId, []);
    map.get(q.templateId).push(q);
  }
  return templates.map((t) => ({ ...t, questions: map.get(t.id) || [] }));
}

module.exports = { attachAnswers, attachQuestions };