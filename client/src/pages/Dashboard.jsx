import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { getErrorMessage } from '../api/client'

const pad = (n) => String(n).padStart(2, '0')
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const TYPES = { daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan', yearly: 'Tahunan' }
const STATE = { final: 'Tersimpan', draft: 'Draft', none: 'Belum ditulis' }
const LINKS = { daily: '/', weekly: '/reflections?type=weekly', monthly: '/reflections?type=monthly' }

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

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
  return a.value.length > 160 ? `${a.value.slice(0, 160)}...` : a.value
}

const linkOf = (e) => (e.type === 'daily' ? `/?date=${e.periodStart}` : `/reflections?type=${e.type}&date=${e.periodStart}`)

async function statusOf(type, today) {
  const p = (await api.get(`/periods/${type}/${today}`)).data
  try {
    const e = (await api.get(`/journals/by-period/${type}/${p.periodKey}`)).data
    return { label: p.label, state: filled(e) ? e.status : 'none' }
  } catch (err) {
    if (err.response?.status === 404) return { label: p.label, state: 'none' }
    throw err
  }
}

function Dashboard() {
  const today = localToday()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api.get('/stats/overview'),
      api.get('/journals'),
      statusOf('daily', today),
      statusOf('weekly', today),
      statusOf('monthly', today),
    ])
      .then(([o, j, d, w, m]) => {
        const items = j.data.filter(filled)
        setData({
          overview: o.data,
          recent: items.slice(0, 5),
          lastReflection: items.find((e) => e.type !== 'daily'),
          status: { daily: d, weekly: w, monthly: m },
        })
      })
      .catch((err) => setError(getErrorMessage(err)))
  }, [today])

  const dateLabel = new Date(`${today}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  if (error) return <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>
  if (!data) return <p className="text-gray-500">Memuat...</p>

  const { overview, recent, lastReflection, status } = data
  const t = overview.totals

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <p className="text-sm text-gray-500">{greeting()}</p>
        <h2 className="text-xl font-semibold">{dateLabel}</h2>
      </div>

      <div className="flex flex-wrap gap-2">
        <Link to="/" className="btn-primary">✍️ {overview.todayWritten ? 'Lanjutkan jurnal hari ini' : 'Tulis jurnal hari ini'}</Link>
        <Link to="/reflections?type=weekly" className="btn-secondary">🔭 Refleksi</Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(status).map(([type, s]) => (
          <Link key={type} to={LINKS[type]} className="card block hover:ring-1 hover:ring-violet-500">
            <p className="text-xs text-gray-500">Jurnal {TYPES[type].toLowerCase()}</p>
            <p className="mt-1 font-semibold">{STATE[s.state]}</p>
            <p className="text-xs text-gray-500">{s.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card"><p className="text-xs text-gray-500">Jurnal harian</p><p className="mt-1 text-2xl font-bold">{t.daily}</p></div>
        <div className="card"><p className="text-xs text-gray-500">Refleksi</p><p className="mt-1 text-2xl font-bold">{t.weekly + t.monthly + t.yearly}</p></div>
        <div className="card"><p className="text-xs text-gray-500">Runtutan saat ini</p><p className="mt-1 text-2xl font-bold">{overview.streak.current} hari</p></div>
      </div>

      <div className="card">
        <h3 className="mb-2 font-semibold">Aktivitas terbaru</h3>
        {recent.length === 0 ? (
          <p className="text-sm text-gray-400">Belum ada jurnal. Mulai kapan pun kamu siap.</p>
        ) : (
          <ul className="divide-y">
            {recent.map((e) => (
              <li key={e.id} className="py-2">
                <Link to={linkOf(e)} className="flex items-start justify-between gap-2 hover:text-violet-500">
                  <span className="font-medium">{titleOf(e)}</span>
                  <span className="shrink-0 text-xs text-gray-500">{TYPES[e.type]} · {labelOf(e)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {lastReflection && (
        <div className="card">
          <h3 className="mb-1 font-semibold">Refleksi terakhir</h3>
          <Link to={linkOf(lastReflection)} className="font-medium hover:text-violet-500">{titleOf(lastReflection)}</Link>
          <p className="text-xs text-gray-500">{TYPES[lastReflection.type]} · {labelOf(lastReflection)}</p>
          {snippetOf(lastReflection) && <p className="mt-2 text-sm text-gray-400">{snippetOf(lastReflection)}</p>}
        </div>
      )}
    </div>
  )
}

export default Dashboard