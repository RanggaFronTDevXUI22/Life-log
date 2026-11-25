const { periodFor, periodFromKey, todayStr } = require('./src/utils/periods')

let fail = 0
function eq(name, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want)
  if (!ok) fail++
  console.log(ok ? 'OK   ' : 'GAGAL', name)
  if (!ok) console.log('   dapat :', JSON.stringify(got), '\n   harus :', JSON.stringify(want))
}
const w = (d) => { const p = periodFor('weekly', d); return [p.periodKey, p.periodStart, p.periodEnd] }
const m = (d) => periodFor('monthly', d).periodEnd
const res = (fn) => { try { fn(); return 'ok' } catch { return 'error' } }

eq('minggu biasa', w('2026-11-22'), ['2026-W47', '2026-11-16', '2026-11-22'])
eq('lintas tahun (Selasa)', w('2025-12-30'), ['2026-W01', '2025-12-29', '2026-01-04'])
eq('Minggu terakhir W01', w('2026-01-04'), ['2026-W01', '2025-12-29', '2026-01-04'])
eq('Senin awal W02', w('2026-01-05'), ['2026-W02', '2026-01-05', '2026-01-11'])
eq('2026 punya W53', w('2026-12-31'), ['2026-W53', '2026-12-28', '2027-01-03'])
eq('W53 berakhir 2027', w('2027-01-03'), ['2026-W53', '2026-12-28', '2027-01-03'])
eq('W01 2027', w('2027-01-04'), ['2027-W01', '2027-01-04', '2027-01-10'])
eq('W01 2025', w('2024-12-30'), ['2025-W01', '2024-12-30', '2025-01-05'])
eq('W53 2020', w('2021-01-03'), ['2020-W53', '2020-12-28', '2021-01-03'])

eq('Feb biasa', m('2026-02-15'), '2026-02-28')
eq('Feb kabisat', m('2024-02-10'), '2024-02-29')
eq('Feb 2100 bukan kabisat', m('2100-02-01'), '2100-02-28')
eq('Feb 2000 kabisat', m('2000-02-01'), '2000-02-29')
eq('Desember', m('2026-12-10'), '2026-12-31')

eq('29 Feb 2024 valid', res(() => periodFor('daily', '2024-02-29')), 'ok')
eq('29 Feb 2000 valid', res(() => periodFor('daily', '2000-02-29')), 'ok')
for (const bad of ['2023-02-29', '2100-02-29', '2026-13-01', '2026-02-30', '26-1-1', '']) {
  eq(`tanggal tidak valid: "${bad}"`, res(() => periodFor('daily', bad)), 'error')
}

const ok = (t, k) => periodFromKey(t, k) !== null
eq('kunci W53 2026 valid', ok('weekly', '2026-W53'), true)
eq('kunci W53 2027 ditolak', ok('weekly', '2027-W53'), false)
eq('kunci W00 ditolak', ok('weekly', '2026-W00'), false)
eq('kunci W54 ditolak', ok('weekly', '2026-W54'), false)
eq('kunci bulan 13 ditolak', ok('monthly', '2026-13'), false)
eq('kunci harian 30 Feb ditolak', ok('daily', '2026-02-30'), false)
eq('kunci tahun 2 digit ditolak', ok('yearly', '26'), false)
eq('kunci harian valid', ok('daily', '2026-11-22'), true)

eq('todayStr = tanggal komputer', todayStr(), process.argv[2])

console.log(fail === 0 ? '\nSemua lolos' : `\n${fail} GAGAL`)