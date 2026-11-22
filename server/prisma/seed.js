const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

const q = (label, inputType = 'long_text', required = false) => ({ label, inputType, required })

const TEMPLATES = {
  daily: {
    name: 'Jurnal Harian',
    questions: [
      q('Judul', 'short_text', true),
      q('Mood hari ini', 'mood'),
      q('Aktivitas hari ini'),
      q('Hal positif hari ini'),
      q('Tantangan atau kesulitan'),
      q('Hal yang dipelajari'),
      q('Evaluasi diri'),
      q('Rencana untuk besok'),
      q('Catatan tambahan'),
    ],
  },
  weekly: {
    name: 'Refleksi Mingguan',
    questions: [
      q('Judul', 'short_text', true),
      q('Pencapaian terbaik minggu ini'),
      q('Yang belum berjalan sesuai rencana'),
      q('Tantangan terbesar'),
      q('Pelajaran yang didapat'),
      q('Perkembangan diri minggu ini'),
      q('Yang perlu diperbaiki minggu depan'),
      q('Prioritas minggu berikutnya'),
    ],
  },
  monthly: {
    name: 'Refleksi Bulanan',
    questions: [
      q('Judul', 'short_text', true),
      q('Pencapaian terbesar bulan ini'),
      q('Perubahan positif yang terjadi'),
      q('Kesalahan atau kekurangan yang perlu diperbaiki'),
      q('Perkembangan kemampuan dan karakter'),
      q('Kebiasaan yang berhasil dipertahankan'),
      q('Yang perlu dikurangi'),
      q('Target realistis bulan berikutnya'),
    ],
  },
  yearly: {
    name: 'Refleksi Tahunan',
    questions: [
      q('Judul', 'short_text', true),
      q('Pengalaman paling berharga tahun ini'),
      q('Pencapaian terbesar'),
      q('Kegagalan yang memberi pelajaran'),
      q('Perkembangan diri dibanding awal tahun'),
      q('Perubahan pola pikir'),
      q('Hal yang patut disyukuri'),
      q('Harapan dan prioritas tahun depan'),
    ],
  },
}

async function main() {
  for (const [type, t] of Object.entries(TEMPLATES)) {
    const exists = await prisma.journalTemplate.findFirst({ where: { type } })
    if (exists) {
      console.log(`${type}: sudah ada, dilewati`)
      continue
    }
    await prisma.journalTemplate.create({
      data: {
        type,
        name: t.name,
        isActive: true,
        questions: {
          create: t.questions.map((x, i) => ({ ...x, position: i + 1 })),
        },
      },
    })
    console.log(`${type}: dibuat (${t.questions.length} pertanyaan)`)
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())