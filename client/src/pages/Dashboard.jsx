import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { getErrorMessage } from '../api/client'
import { syncPending } from '../lib/sync'

const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const TYPES = { daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan', yearly: 'Tahunan' }
const MOODS = ['😞', '😕', '😐', '🙂', '😄']

const QUICK = [
  { to: '/', icon: '✍️', title: 'Jurnal Harian', desc: 'Catat harimu' },
  { to: '/reflections?type=weekly', icon: '🌿', title: 'Refleksi Mingguan', desc: 'Tengok sepekan terakhir' },
  { to: '/reflections?type=monthly', icon: '🌙', title: 'Refleksi Bulanan', desc: 'Pelajaran dari sebulan' },
  { to: '/reflections?type=yearly', icon: '🌅', title: 'Refleksi Tahunan', desc: 'Perjalanan setahun' },
]

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Selamat pagi'
  if (h < 15) return 'Selamat siang'
  if (h < 19) return 'Selamat sore'
  return 'Selamat malam'
}

const filled = (e) => e.answers.some((a) => a.value !== '')

function labelOf(e) {
  if (e.type === 'daily') return new Date(`${e.periodStart}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
  if (e.type === 'weekly') return `Minggu ${Number(e.periodKey.split('-W')[1])}, ${e.periodKey.slice(0, 4)}`
  if (e.type === 'monthly') return `${BULAN[Number(e.periodKey.split('-')[1]) - 1]} ${e.periodKey.slice(0, 4)}`
  return `Tahun ${e.periodKey}`
}

const titleOf = (e) => e.answers.find((a) => a.inputType === 'short_text' && a.value)?.value || labelOf(e)

function snippetOf(e) {
  const a = e.answers.find((x) => x.inputType === 'long_text' && x.value)
  if (!a) return ''
  return a.value.length > 110 ? `${a.value.slice(0, 110)}...` : a.value
}

const linkOf = (e) => (e.type === 'daily' ? `/?date=${e.periodStart}` : `/reflections?type=${e.type}&date=${e.periodStart}`)

function Dashboard() {
  const { today, strip, months, dateLabel } = useMemo(() => {
    const now = new Date()
    const t = ymd(now)
    const s = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i))
      return { date: ymd(d), day: d.getDate(), wd: d.toLocaleDateString('id-ID', { weekday: 'short' }) }
    })
    return {
      today: t,
      strip: s,
      months: [...new Set(s.map((d) => d.date.slice(0, 7)))],
      dateLabel: now.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    }
  }, [])

  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    syncPending()
      .catch(() => {})
      .then(() => Promise.all([
        api.get('/stats/overview'),
        api.get('/journals', { params: { limit: 3 } }),
        ...['weekly', 'monthly', 'yearly'].map((t) => api.get('/journals', { params: { type: t, limit: 1 } })),
        ...months.map((m) => api.get(`/stats/calendar/${m}`)),
      ]))
      .then(([o, j, rw, rm, ry, ...cals]) => {
        if (cancelled) return
        const marks = {}
        cals.forEach((c) => c.data.days.forEach((d) => { if (d.status) marks[d.date] = d }))
        const thisMonth = cals.find((c) => c.data.month === today.slice(0, 7))
        const refl = [...rw.data, ...rm.data, ...ry.data].filter(filled).sort((a, b) => b.periodStart.localeCompare(a.periodStart))
        setData({ o: o.data, recent: j.data.filter(filled), refl: refl[0], marks, monthDays: thisMonth ? thisMonth.data.writtenDays : 0 })
      })
      .catch((err) => { if (!cancelled) setError(getErrorMessage(err)) })
    return () => { cancelled = true }
  }, [months, today])

  if (error) return <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>
  if (!data) return <p className="text-gray-500">Memuat...</p>

  const { o, recent, refl, marks, monthDays } = data
  const todayStatus = marks[today]?.status
  const dist = o.mood.distribution
  const topMood = o.mood.count ? Object.keys(dist).reduce((a, b) => (dist[b] > dist[a] ? b : a)) : null
  const reflectionCount = o.totals.weekly + o.totals.monthly + o.totals.yearly

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-3xl font-semibold">{greeting()}!</h2>
          <p className="text-sm text-gray-500">Tangkap momenmu dan pahami perjalananmu.</p>
          <p className="mt-1 text-xs text-gray-500">{dateLabel}</p>
        </div>
        <Link to="/" className="btn-primary">✍️ {todayStatus ? 'Lanjutkan jurnal' : 'Tulis jurnal baru'}</Link>
      </div>

      <div className="card">
        <div className="grid grid-cols-7 gap-1 text-center">
          {strip.map((d) => {
            const m = marks[d.date]
            const isToday = d.date === today
            return (
              <Link key={d.date} to={isToday ? '/' : `/?date=${d.date}`} className={`rounded-xl py-2 ${isToday ? 'bg-peach text-ink' : 'hover:bg-gray-100'}`}>
                <p className="text-[11px] text-gray-500">{d.wd}</p>
                <p className="text-lg font-semibold">{d.day}</p>
                <p className="h-3 text-xs leading-none">{m ? (m.status === 'final' ? '●' : '○') : ''}</p>
              </Link>
            )
          })}
        </div>
        <p className="mt-2 text-center text-xs text-gray-500">● tersimpan · ○ draft · <Link to="/calendar" className="underline">lihat kalender</Link></p>
      </div>

      <div className="card bg-peach/30">
        <p className="text-sm font-semibold">Ringkasan hari ini</p>
        <p className="mt-1 text-sm text-gray-700">
          {todayStatus === 'final' ? 'Kamu sudah menulis hari ini. Terima kasih sudah meluangkan waktu.' : todayStatus === 'draft' ? 'Ada catatan yang belum selesai. Lanjutkan kapan pun kamu siap.' : 'Belum ada catatan hari ini. Mulai kapan pun kamu siap.'}
        </p>
        <p className="mt-2 text-xs text-gray-500">{monthDays} hari ditulis bulan ini · {o.totals.daily} jurnal sepanjang waktu</p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {QUICK.map((q) => (
          <Link key={q.title} to={q.to} className="card block hover:ring-2 hover:ring-peach">
            <p className="text-2xl">{q.icon}</p>
            <p className="mt-1 text-sm font-semibold">{q.title}</p>
            <p className="text-xs text-gray-500">{q.desc}</p>
          </Link>
        ))}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="font-semibold">Kenangan terbaru</h3>
          <Link to="/history" className="text-sm text-brown underline">Semua</Link>
        </div>
        {recent.length === 0 ? (
          <p className="card text-sm text-gray-500">Belum ada kenangan. Tulis yang pertama saat kamu siap.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {recent.map((e) => (
              <Link key={e.id} to={linkOf(e)} className="card block hover:ring-2 hover:ring-peach">
                <p className="text-xs text-gray-500">{TYPES[e.type]} · {labelOf(e)}</p>
                <p className="mt-1 font-semibold">{titleOf(e)}</p>
                {snippetOf(e) && <p className="mt-1 text-sm text-gray-500">{snippetOf(e)}</p>}
                <p className="mt-2 text-xs text-brown">Baca →</p>
              </Link>
            ))}
          </div>
        )}
      </div>

      {refl && (
        <Link to={linkOf(refl)} className="card block hover:ring-2 hover:ring-peach">
          <p className="text-xs text-gray-500">Refleksi terakhir · {TYPES[refl.type]} · {labelOf(refl)}</p>
          <p className="mt-1 font-semibold">{titleOf(refl)}</p>
          {snippetOf(refl) && <p className="mt-1 text-sm text-gray-500">{snippetOf(refl)}</p>}
        </Link>
      )}

      <div className="grid grid-cols-3 gap-3">
        <div className="card text-center"><p className="text-2xl font-bold">{o.totals.daily}</p><p className="text-xs text-gray-500">Jurnal ditulis</p></div>
        <div className="card text-center"><p className="text-2xl font-bold">{reflectionCount}</p><p className="text-xs text-gray-500">Refleksi</p></div>
        <div className="card text-center"><p className="text-2xl font-bold">{topMood ? MOODS[topMood - 1] : '-'}</p><p className="text-xs text-gray-500">Suasana tersering</p></div>
      </div>
    </div>
  )
}

export default Dashboard