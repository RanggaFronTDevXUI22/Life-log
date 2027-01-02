import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { getErrorMessage } from '../api/client'
import { syncPending } from '../lib/sync'

const MOODS = ['😞', '😕', '😐', '🙂', '😄']
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const pad = (n) => String(n).padStart(2, '0')

function thisMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

function shiftMonth(m, n) {
  const [y, mo] = m.split('-').map(Number)
  const d = new Date(Date.UTC(y, mo - 1 + n, 1))
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`
}

function Calendar() {
  const navigate = useNavigate()
  const [month, setMonth] = useState(thisMonth())
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    syncPending()
      .catch(() => {})
      .then(() => api.get(`/stats/calendar/${month}`))
      .then((res) => {
        if (!cancelled) {
          setError('')
          setData(res.data)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err))
      })
    return () => { cancelled = true }
  }, [month])

  const isCurrent = month === thisMonth()

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <button onClick={() => setMonth(shiftMonth(month, -1))} className="btn-secondary">←</button>
        <div className="text-center">
          <h2 className="text-xl font-semibold">{data?.label || month}</h2>
          {data && <p className="text-sm text-gray-500">{data.writtenDays} hari ditulis</p>}
        </div>
        <button onClick={() => setMonth(shiftMonth(month, 1))} disabled={isCurrent} className="btn-secondary disabled:opacity-40">→</button>
      </div>

      {error && <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>}

      {data && (
        <div className="card">
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500">
            {HARI.map((h) => <div key={h}>{h}</div>)}
          </div>
          <div className="mt-2 grid grid-cols-7 gap-1">
            {Array.from({ length: data.firstWeekday }).map((_, i) => <div key={`b${i}`} />)}
            {data.days.map((d) => {
              const style = d.status === 'final'
                ? 'bg-violet-600 text-white'
                : d.status === 'draft'
                  ? 'border-2 border-violet-500'
                  : 'border'
              return (
                <button
                  key={d.date}
                  onClick={() => navigate(d.isToday ? '/' : `/?date=${d.date}`)}
                  className={`flex aspect-square flex-col items-center justify-center rounded-lg text-sm ${style} ${d.isToday ? 'ring-2 ring-violet-400' : ''}`}
                >
                  <span>{d.day}</span>
                  {d.mood && <span className="text-xs leading-none">{MOODS[d.mood - 1]}</span>}
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-gray-500">
            <span><span className="mr-1 inline-block h-3 w-3 rounded bg-violet-600 align-middle" />Tersimpan</span>
            <span><span className="mr-1 inline-block h-3 w-3 rounded border-2 border-violet-500 align-middle" />Draft</span>
            <span><span className="mr-1 inline-block h-3 w-3 rounded border align-middle" />Belum ditulis</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default Calendar