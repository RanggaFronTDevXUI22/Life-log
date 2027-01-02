import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api, { getErrorMessage } from '../api/client'
import { syncPending } from '../lib/sync'

const TYPES = { '': 'Semua', daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan', yearly: 'Tahunan' }
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const empty = { type: '', search: '', from: '', to: '' }
const PAGE = 20

function monthName(key) {
  const [y, m] = key.split('-')
  return `${BULAN[Number(m) - 1]} ${y}`
}

function labelOf(e) {
  if (e.type === 'daily') {
    return new Date(`${e.periodStart}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  }
  if (e.type === 'weekly') return `Minggu ${Number(e.periodKey.split('-W')[1])}, ${e.periodKey.slice(0, 4)}`
  if (e.type === 'monthly') return monthName(e.periodKey)
  return `Tahun ${e.periodKey}`
}

function titleOf(e) {
  const t = e.answers.find((a) => a.inputType === 'short_text' && a.value)
  return t ? t.value : labelOf(e)
}

function snippetOf(e) {
  const a = e.answers.find((x) => x.inputType === 'long_text' && x.value)
  if (!a) return ''
  return a.value.length > 120 ? `${a.value.slice(0, 120)}...` : a.value
}

function History() {
  const [filter, setFilter] = useState(empty)
  const [items, setItems] = useState([])
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchPage = useCallback(async (offset) => {
    if (offset === 0) await syncPending().catch(() => {})
    const params = { limit: PAGE + 1, offset }
    Object.entries(filter).forEach(([k, v]) => { if (v) params[k] = v })
    const res = await api.get('/journals', { params })
    return { list: res.data.slice(0, PAGE), hasMore: res.data.length > PAGE }
  }, [filter])

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        setLoading(true)
        setError('')
        const { list, hasMore } = await fetchPage(0)
        setItems(list)
        setMore(hasMore)
      } catch (err) {
        setError(getErrorMessage(err))
      } finally {
        setLoading(false)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [fetchPage])

  async function loadMore() {
    try {
      const { list, hasMore } = await fetchPage(items.length)
      setItems([...items, ...list])
      setMore(hasMore)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const groups = []
  items.forEach((e) => {
    const key = e.periodStart.slice(0, 7)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.list.push(e)
    else groups.push({ key, list: [e] })
  })

  const linkOf = (e) =>
    e.type === 'daily' ? `/?date=${e.periodStart}` : `/reflections?type=${e.type}&date=${e.periodStart}`

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-xl font-semibold">Riwayat</h2>

      <div className="card grid gap-3 sm:grid-cols-2">
        <input value={filter.search} onChange={(e) => setFilter({ ...filter, search: e.target.value })} placeholder="Cari judul atau isi..." className="input sm:col-span-2" />
        <select value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.target.value })} className="input">
          {Object.entries(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button onClick={() => setFilter(empty)} className="btn-secondary">Reset filter</button>
        <input type="date" value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} className="input" />
        <input type="date" value={filter.to} onChange={(e) => setFilter({ ...filter, to: e.target.value })} className="input" />
      </div>

      {loading && <p className="text-gray-500">Memuat...</p>}
      {error && <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="card text-center text-gray-400">Belum ada jurnal yang cocok.</p>
      )}

      {!loading && !error && groups.map((g) => (
        <div key={g.key}>
          <h3 className="mb-2 text-sm font-semibold text-gray-500">{monthName(g.key)}</h3>
          <div className="space-y-2">
            {g.list.map((e) => (
              <Link key={e.id} to={linkOf(e)} className="card block hover:ring-1 hover:ring-violet-500">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{titleOf(e)}</p>
                  <span className="shrink-0 text-xs text-gray-500">
                    {TYPES[e.type]}{e.status === 'draft' ? ' · Draft' : ''}
                  </span>
                </div>
                <p className="text-xs text-gray-500">{labelOf(e)}</p>
                {snippetOf(e) && <p className="mt-1 text-sm text-gray-400">{snippetOf(e)}</p>}
              </Link>
            ))}
          </div>
        </div>
      ))}
            {!loading && !error && more && (
        <div className="text-center">
          <button onClick={loadMore} className="btn-secondary">Muat lebih banyak</button>
        </div>
      )}
    </div>
  )
}

export default History