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
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="card card-glow-cyan border border-cyan-500/30 p-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-40 h-40 bg-[#00f0ff]/10 rounded-full blur-3xl pointer-events-none"></div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 relative z-10">
          <div>
            <p className="text-xs font-mono tracking-widest text-[#ff0055] uppercase font-bold flex items-center gap-2">
              <span className="h-1.5 w-1.5 bg-[#ff0055] inline-block animate-ping"></span>
              {greeting()} // OPERATOR
            </p>
            <h2 className="text-2xl font-black tracking-wide text-white cyber-font uppercase mt-1">
              {dateLabel}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/" className="btn-primary">
              🖋️ {overview.todayWritten ? 'LANJUTKAN JURNAL' : 'TULIS JURNAL'}
            </Link>
            <Link to="/reflections?type=weekly" className="btn-secondary">
              🔮 REFLEKSI
            </Link>
          </div>
        </div>
      </div>

      {/* Status Cards (Harian, Mingguan, Bulanan) */}
      <div className="grid gap-3 sm:grid-cols-3">
        {Object.entries(status).map(([type, s]) => {
          const isDone = s.state === 'final'
          return (
            <Link
              key={type}
              to={LINKS[type]}
              className="card group hover:border-[#00f0ff] hover:shadow-[0_0_16px_rgba(0,240,255,0.25)] transition-all block"
            >
              <div className="flex items-center justify-between">
                <p className="text-[10px] font-mono tracking-wider uppercase text-cyan-400/70">
                  // {TYPES[type]}
                </p>
                <span className={`text-[10px] font-mono px-1.5 py-0.5 border ${
                  isDone ? 'border-emerald-500/50 text-emerald-400 bg-emerald-950/20' : 'border-amber-500/50 text-amber-400 bg-amber-950/20'
                }`}>
                  {STATE[s.state]}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold text-white group-hover:text-[#00f0ff] transition-colors cyber-font uppercase">
                {s.label}
              </p>
            </Link>
          )
        })}
      </div>

      {/* Metrics Row */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card border-l-4 border-l-[#00f0ff]">
          <p className="text-[10px] font-mono tracking-wider uppercase text-cyan-400/70">TOTAL JURNAL HARIAN</p>
          <p className="mt-1 text-3xl font-black text-white cyber-font">{t.daily}</p>
        </div>
        <div className="card border-l-4 border-l-[#ff0055]">
          <p className="text-[10px] font-mono tracking-wider uppercase text-pink-400/70">TOTAL REFLEKSI</p>
          <p className="mt-1 text-3xl font-black text-white cyber-font">{t.weekly + t.monthly + t.yearly}</p>
        </div>
        <div className="card border-l-4 border-l-[#fcee0a]">
          <p className="text-[10px] font-mono tracking-wider uppercase text-yellow-400/70">NEURAL STREAK</p>
          <p className="mt-1 text-3xl font-black text-[#fcee0a] cyber-font">{overview.streak.current} HARI</p>
        </div>
      </div>

      {/* Recent Activity List */}
      <div className="card">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5 mb-3">
          <h3 className="text-sm font-bold tracking-wider text-[#00f0ff] cyber-font uppercase flex items-center gap-2">
            <span className="h-2 w-2 bg-[#00f0ff] inline-block"></span>
            LOG AKTIVITAS TERAKHIR
          </h3>
          <span className="text-[10px] font-mono text-cyan-400/50">TOP_5_ENTRIES</span>
        </div>
        {recent.length === 0 ? (
          <p className="text-xs font-mono text-gray-500 py-2">Belum ada jurnal tersimpan.</p>
        ) : (
          <ul className="divide-y divide-cyan-500/10">
            {recent.map((e) => (
              <li key={e.id} className="py-2.5">
                <Link to={linkOf(e)} className="flex items-center justify-between gap-3 group">
                  <span className="text-sm font-medium text-slate-200 group-hover:text-[#00f0ff] transition-colors">
                    {titleOf(e)}
                  </span>
                  <span className="shrink-0 text-xs font-mono text-cyan-400/60 group-hover:text-cyan-300">
                    [{TYPES[e.type]}] {labelOf(e)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {lastReflection && (
        <div className="card border border-purple-500/30">
          <div className="flex items-center justify-between border-b border-purple-500/20 pb-2 mb-2">
            <h3 className="text-xs font-bold text-purple-400 cyber-font uppercase">
              REFLEKSI TERAKHIR
            </h3>
            <span className="text-[10px] font-mono text-purple-400/60">{TYPES[lastReflection.type]}</span>
          </div>
          <Link to={linkOf(lastReflection)} className="text-sm font-bold text-white hover:text-purple-300 transition-colors">
            {titleOf(lastReflection)}
          </Link>
          <p className="text-[11px] font-mono text-gray-400 mt-0.5">{labelOf(lastReflection)}</p>
          {snippetOf(lastReflection) && (
            <p className="mt-2 text-xs font-mono text-slate-300/80 line-clamp-2 bg-black/30 p-2 border-l-2 border-purple-400/50">
              {snippetOf(lastReflection)}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

export default Dashboard