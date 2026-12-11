import { useEffect, useState } from 'react'

export const pad = (n) => String(n).padStart(2, '0')
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
export const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d) }
export const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

// HP: hanya kemarin, hari terpilih, besok
export function DayStrip({ sel, today, onPick }) {
  const d = parse(sel)
  return (
    <div className="space-y-3 md:hidden">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold">{BULAN[d.getMonth()]} {d.getFullYear()}</h2>
        {sel !== today && <button onClick={() => onPick(today)} className="btn-secondary">Hari ini</button>}
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[-1, 0, 1].map((n) => {
          const x = shift(sel, n)
          return (
            <button key={n} onClick={() => onPick(x)} className={`rounded-2xl border p-3 text-center ${n === 0 ? 'bg-peach text-ink shadow-sm' : 'bg-white'}`}>
              <p className="text-xs">{parse(x).toLocaleDateString('id-ID', { weekday: 'short' })}</p>
              <p className="text-3xl font-semibold">{pad(parse(x).getDate())}</p>
              <p className="h-3 text-[10px] leading-3">{x === today ? 'Hari ini' : ''}</p>
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Laptop: kalender bulan penuh
export function MonthCalendar({ sel, today, onPick }) {
  const [view, setView] = useState(sel.slice(0, 7))
  useEffect(() => setView(sel.slice(0, 7)), [sel])
  const [vy, vm] = view.split('-').map(Number)
  const first = (new Date(vy, vm - 1, 1).getDay() + 6) % 7
  const dim = new Date(vy, vm, 0).getDate()
  const move = (n) => { const d = new Date(vy, vm - 1 + n, 1); setView(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`) }
  return (
    <div className="card hidden self-start md:block">
      <div className="mb-3 flex items-center justify-between">
        <button className="btn-secondary" onClick={() => move(-1)}>←</button>
        <p className="font-semibold">{BULAN[vm - 1]} {vy}</p>
        <button className="btn-secondary" onClick={() => move(1)}>→</button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500">{HARI.map((h) => <div key={h}>{h}</div>)}</div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {Array.from({ length: first }).map((_, i) => <div key={`b${i}`} />)}
        {Array.from({ length: dim }, (_, i) => {
          const d = `${view}-${pad(i + 1)}`
          return (
            <button key={d} onClick={() => onPick(d)} className={`aspect-square rounded-xl text-sm ${d === sel ? 'bg-peach text-ink' : 'hover:bg-gray-100'} ${d === today ? 'ring-2 ring-peach-deep' : ''}`}>
              {i + 1}
            </button>
          )
        })}
      </div>
      <button onClick={() => onPick(today)} className="btn-secondary mt-3 w-full">Hari ini</button>
    </div>
  )
}