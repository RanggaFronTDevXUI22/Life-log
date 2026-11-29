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
    <div className="space-y-6">
      <div className="card card-glow-cyan flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <p className="text-xs font-mono tracking-widest text-[#ff0055] uppercase font-bold flex items-center gap-2">
            <span className="h-1.5 w-1.5 bg-[#ff0055] inline-block animate-ping"></span>
            {date === today ? greeting() : 'LOGGING HISTORICAL DATA'}
          </p>
          <h2 className="text-2xl font-black tracking-wide text-white cyber-font uppercase mt-0.5">
            {label}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-mono text-cyan-400/70">TANGGAL:</span>
          <input
            type="date"
            value={date}
            max={today}
            onChange={(e) => e.target.value && setParams(e.target.value === today ? {} : { date: e.target.value })}
            className="input font-mono text-xs cursor-pointer"
          />
        </div>
      </div>
      <JournalEditor type="daily" date={date} />
    </div>
  )
}

export default Today