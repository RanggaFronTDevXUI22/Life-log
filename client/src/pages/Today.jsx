import { useSearchParams } from 'react-router-dom'
import JournalEditor from '../components/JournalEditor'

const pad = (n) => String(n).padStart(2, '0')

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

function Today() {
  const [params, setParams] = useSearchParams()
  const today = localToday()
  const q = params.get('date') || ''
  const date = /^\d{4}-\d{2}-\d{2}$/.test(q) && q <= today ? q : today
  const label = new Date(`${date}T00:00:00`).toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  })

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">{date === today ? greeting() : 'Menulis untuk tanggal lampau'}</p>
          <h2 className="text-xl font-semibold">{label}</h2>
        </div>
        <input
          type="date"
          value={date}
          max={today}
          onChange={(e) => e.target.value && setParams(e.target.value === today ? {} : { date: e.target.value })}
          className="input"
        />
      </div>
      <JournalEditor type="daily" date={date} />
    </div>
  )
}

export default Today