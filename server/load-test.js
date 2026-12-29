const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  if (process.argv.includes('--clean')) {
    const r = await prisma.journalEntry.deleteMany({ where: { answers: { some: { value: 'LOADTEST' } } } })
    return console.log('Dihapus:', r.count)
  }
  const tpl = await prisma.journalTemplate.findFirst({
    where: { type: 'daily', isActive: true },
    include: { questions: { orderBy: { position: 'asc' } } },
  })
  const start = Date.UTC(2024, 0, 1)
  let n = 0
  for (let i = 0; i < 730; i++) {
    const d = new Date(start + i * 86400000).toISOString().slice(0, 10)
    try {
      await prisma.journalEntry.create({
        data: {
          type: 'daily', periodKey: d, periodStart: d, periodEnd: d, status: 'final',
          templateId: tpl.id, templateName: tpl.name,
          answers: {
            create: tpl.questions.map((q) => ({
              questionId: q.id, label: q.label, inputType: q.inputType, required: q.required,
              options: q.options, position: q.position,
              value: q.position === 1 ? 'LOADTEST' : q.inputType === 'mood' ? String(1 + Math.floor(Math.random() * 5)) : 'Isi uji panjang '.repeat(5),
            })),
          },
        },
      })
      n++
    } catch {
      // Abaikan entri duplikat saat load-test
    }
  }
  console.log('Dibuat:', n)
}
main().finally(() => prisma.$disconnect())