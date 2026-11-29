import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import api from '../api/client'
import JournalEditor from '../components/JournalEditor'
import { periodFor } from '../lib/periods'
import { listEntries } from '../lib/localDb'

const TYPES = { weekly: 'Mingguan', monthly: 'Bulanan', yearly: 'Tahunan' }
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const pad = (n) => String(n).padStart(2, '0')

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function shiftDay(str, n) {
  const [y, m, d] = str.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10)
}

function shortDate(str) {
  return new Date(`${str}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })
}

function labelOf(e) {
  if (e.type === 'weekly') return `Minggu ${Number(e.periodKey.split('-W')[1])}`
  if (e.type === 'monthly') return BULAN[Number(e.periodKey.split('-')[1]) - 1]
  return e.periodKey
}

function titleOf(e) {
  const t = e.answers.find((a) => a.inputType === 'short_text' && a.value)
  return t ? t.value : ''
}

function References({ type, period }) {
  const [groups, setGroups] = useState([])

  useEffect(() => {
    const kinds = type === 'yearly' ? ['monthly', 'weekly'] : ['weekly']
    let cancelled = false
    Promise.all(
      kinds.map((k) =>
        api
          .get('/journals', { params: { type: k, from: period.periodStart, to: period.periodEnd } })
          .then((res) => ({
            kind: k,
            items: res.data.filter((e) => e.answers.some((a) => a.value !== '')).reverse(),
          }))
      )
    )
      .then((r) => !cancelled && setGroups(r))
      .catch(() => !cancelled && setGroups([]))
    return () => { cancelled = true }
  }, [type, period.periodStart, period.periodEnd])

  const total = groups.reduce((s, g) => s + g.items.length, 0)
  if (total === 0) return null

  return (
    <details className="card">
      <summary className="cursor-pointer text-sm font-medium">Referensi dari periode ini ({total})</summary>
      <div className="mt-3 space-y-4">
        {groups.map((g) =>
          g.items.length === 0 ? null : (
            <div key={g.kind}>
              <p className="mb-1 text-xs font-semibold text-gray-500">
                {g.kind === 'monthly' ? 'Refleksi bulanan' : 'Refleksi mingguan'}
              </p>
              <ul className="space-y-1 text-sm">
                {g.items.map((e) => (
                  <li key={e.id}>
                    <Link to={`/reflections?type=${e.type}&date=${e.periodStart}`} className="text-violet-500 hover:underline">
                      {labelOf(e)}
                    </Link>
                    {titleOf(e) && <span className="text-gray-400"> · {titleOf(e)}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )
        )}
      </div>
    </details>
  )
}

function Reflections() {
  const [params, setParams] = useSearchParams()
  const today = localToday()
  const type = TYPES[params.get('type')] ? params.get('type') : 'weekly'
  const q = params.get('date') || ''
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q) && q <= today ? q : today

  let period = null
  try {
    period = periodFor(type, date)
  } catch {
    period = null
  }

  const go = (t, d) => setParams({ type: t, date: d })
  const prevDate = period ? shiftDay(period.periodStart, -1) : date
  const nextDate = period ? shiftDay(period.periodEnd, 1) : date
  const hasNext = period && nextDate <= today

  return (
    <div className="space-y-6">
      <div className="card card-glow-pink flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-5">
        <div>
          <p className="text-xs font-mono tracking-widest text-[#ff0055] uppercase font-bold">
            NEURAL PROTOCOL // REFLEKSI
          </p>
          <h2 className="text-2xl font-black tracking-wide text-white cyber-font uppercase mt-0.5">
            EVALUASI PERIODE
          </h2>
        </div>

        <div className="flex gap-2">
          {Object.entries(TYPES).map(([t, l]) => (
            <button
              key={t}
              onClick={() => go(t, today)}
              className={type === t ? 'btn-primary' : 'btn-secondary'}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {period && (
        <div className="card flex items-center justify-between p-3.5 border border-cyan-500/20">
          <button onClick={() => go(type, prevDate)} className="btn-secondary">
            ◀ PREV
          </button>
          <div className="text-center font-mono">
            <p className="font-bold text-sm text-[#00f0ff] uppercase">{period.label}</p>
            {type !== 'yearly' && (
              <p className="text-[11px] text-cyan-400/60 mt-0.5">
                {shortDate(period.periodStart)} – {shortDate(period.periodEnd)}
              </p>
            )}
          </div>
          <button onClick={() => go(type, nextDate)} disabled={!hasNext} className="btn-secondary disabled:opacity-30">
            NEXT ▶
          </button>
        </div>
      )}

      <JournalEditor type={type} date={date} />

      {period && type !== 'weekly' && <References type={type} period={period} />}
    </div>
  )
}

export default Reflections