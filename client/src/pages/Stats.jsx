import { useEffect, useState } from 'react'
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import api, { getErrorMessage } from '../api/client'
import { syncPending } from '../lib/sync'

const MOODS = ['😞', '😕', '😐', '🙂', '😄']

function Card({ title, value, note }) {
  return (
    <div className="card">
      <p className="text-sm text-gray-500">{title}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
      {note && <p className="mt-1 text-xs text-gray-500">{note}</p>}
    </div>
  )
}

function Stats() {
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  const [overview, setOverview] = useState(null)
  const [monthly, setMonthly] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    syncPending()
      .catch(() => {})
      .then(() => api.get('/stats/overview'))
      .then((r) => !cancelled && setOverview(r.data))
      .catch((e) => !cancelled && setError(getErrorMessage(e)))
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    api.get('/stats/monthly', { params: { year } }).then((r) => setMonthly(r.data)).catch((e) => setError(getErrorMessage(e)))
  }, [year])

  if (error) return <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>
  if (!overview) return <p className="text-gray-500">Memuat...</p>

  const { totals, last30, mood } = overview
  const maxMood = Math.max(1, ...Object.values(mood.distribution))

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h2 className="text-xl font-semibold">Statistik</h2>

      {totals.daily === 0 && (
        <p className="card text-gray-500">Statistik akan muncul setelah jurnal pertamamu tersimpan. Tidak ada yang perlu dikejar, mulai kapan pun kamu siap.</p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="Jurnal harian ditulis" value={totals.daily} note={overview.firstEntryDate ? `Sejak ${overview.firstEntryDate}` : ''} />
        <Card title="Refleksi ditulis" value={totals.weekly + totals.monthly + totals.yearly} note="Mingguan, bulanan, dan tahunan" />
        <Card title="Hari ditulis" value={`${last30.writtenDays} hari`} note="dalam 30 hari terakhir" />
        <Card title="Rata-rata suasana" value={mood.average ? `${mood.average} ${MOODS[Math.round(mood.average) - 1]}` : '-'} note={`${mood.count} catatan`} />
      </div>

      <div className="card">
        <h3 className="mb-3 font-semibold">Refleksi yang sudah ditulis</h3>
        <div className="grid grid-cols-3 text-center">
          <div><p className="text-2xl font-bold">{totals.weekly}</p><p className="text-xs text-gray-500">Mingguan</p></div>
          <div><p className="text-2xl font-bold">{totals.monthly}</p><p className="text-xs text-gray-500">Bulanan</p></div>
          <div><p className="text-2xl font-bold">{totals.yearly}</p><p className="text-xs text-gray-500">Tahunan</p></div>
        </div>
      </div>

      {mood.count > 0 && (
        <div className="card">
          <h3 className="mb-3 font-semibold">Sebaran mood</h3>
          <div className="space-y-2">
            {MOODS.map((m, i) => (
              <div key={m} className="flex items-center gap-3 text-sm">
                <span className="w-6 text-lg">{m}</span>
                <div className="h-3 flex-1 overflow-hidden rounded-full bg-gray-200">
                  <div className="h-full bg-violet-600" style={{ width: `${(mood.distribution[i + 1] / maxMood) * 100}%` }} />
                </div>
                <span className="w-6 text-right text-gray-500">{mood.distribution[i + 1]}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold">Aktivitas per bulan</h3>
          <div className="flex items-center gap-2">
            <button onClick={() => setYear(year - 1)} className="btn-secondary">←</button>
            <span className="w-12 text-center font-medium">{year}</span>
            <button onClick={() => setYear(year + 1)} disabled={year >= thisYear} className="btn-secondary disabled:opacity-40">→</button>
          </div>
        </div>
        {monthly && (
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly.months}>
                <XAxis dataKey="label" />
                <YAxis allowDecimals={false} />
                <Tooltip contentStyle={{ background: '#1f2937', border: 'none', color: '#fff' }} />
                <Legend />
                <Bar dataKey="daily" name="Jurnal harian" fill="#2563eb" />
                <Bar dataKey="reflections" name="Refleksi" fill="#16a34a" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  )
}

export default Stats