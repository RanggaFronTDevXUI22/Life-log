import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import TodoTabs from '../components/TodoTabs'

const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const shift = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d) }
const addMonth = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}` }
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
const SECTIONS = [
  ['important', 'Penting'],
  ['later', 'Tidak Mendesak'],
  ['personal', 'Personal'],
  ['recharge', 'Recharge'],
]
const blank = (section) => ({ section, text: '', done: false })
const normalize = (list) => {
  const out = [...list]
  SECTIONS.forEach(([s]) => { if (!out.some((x) => x.section === s)) out.push(blank(s)) })
  return out
}

function periodClass(text = '') {
  const s = text.toLowerCase()
  if (s.includes('(malam')) return 'bg-violet-600 text-white'
  if (s.includes('(pagi')) return 'bg-emerald-400 text-white'
  if (s.includes('(sore')) return 'bg-orange-500 text-white'
  if (s.includes('(siang')) return 'bg-amber-400 text-white'
  return 'bg-transparent'
}

function Line({ value, className = '', ...rest }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [value])
  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      className={`block w-full resize-none overflow-hidden rounded-lg px-2 py-1 text-sm outline-none transition-all duration-300 ${className}`}
      {...rest}
    />
  )
}

let audioCtx = null
function chime() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)()
    const t = audioCtx.currentTime
    ;[660, 880].forEach((f, i) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.frequency.value = f
      o.connect(g)
      g.connect(audioCtx.destination)
      g.gain.setValueAtTime(0.0001, t + i * 0.12)
      g.gain.exponentialRampToValueAtTime(0.15, t + i * 0.12 + 0.02)
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.3)
      o.start(t + i * 0.12)
      o.stop(t + i * 0.12 + 0.32)
    })
  } catch {
    // browser tanpa audio: diam saja
  }
}

const COLORS = ['', 'yellow', 'orange', 'purple', 'green']
const CLS = {
  '': 'bg-transparent',
  yellow: 'bg-amber-400 text-white',
  orange: 'bg-orange-500 text-white',
  purple: 'bg-violet-600 text-white',
  green: 'bg-emerald-400 text-white',
}

function Lists({ items, update, sel }) {
  const focus = (i) => setTimeout(() => document.querySelector(`[data-i="${i}"]`)?.focus(), 0)
  const set = (i, patch) => update(items.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const addAfter = (i, sec) => {
    update([...items.slice(0, i + 1), blank(sec), ...items.slice(i + 1)])
    focus(i + 1)
  }
  const addEnd = (sec) => addAfter(items.map((x) => x.section).lastIndexOf(sec), sec)
  const remove = (i) => {
    const sec = items[i].section
    if (items.filter((x) => x.section === sec).length < 2) return set(i, { text: '', done: false })
    update(items.filter((_, k) => k !== i))
    focus(Math.max(i - 1, 0))
  }

    const move = (i, dir) => {
    const sec = items[i].section
    const idx = items.map((x, k) => (x.section === sec ? k : -1)).filter((k) => k >= 0)
    const p = idx.indexOf(i)
    const q = p + dir
    if (q < 0 || q >= idx.length) return
    const next = [...items]
    ;[next[idx[p]], next[idx[q]]] = [next[idx[q]], next[idx[p]]]
    update(next)
  }
  const moveTo = (i, newSec) => update(items.map((x, k) => (k === i ? { ...x, section: newSec } : x)))

    return (
    <div className="grid gap-4 md:grid-cols-2">
      {SECTIONS.map(([sec, title]) => (
        <div key={sec} className="card">
          <h3 className="mb-2 font-semibold">{title}</h3>
          <ul className="space-y-1">
            {items.map((x, i) =>
              x.section !== sec ? null : (
                <li key={i} className={`flex items-start gap-2 ${x.done ? 'pop' : ''}`}>
                 <input
                type="checkbox"
                checked={x.done}
                onChange={(e) => {
                  set(i, { done: e.target.checked })
                  if (e.target.checked) chime()
                }}
                className="mt-2 h-6 w-6 shrink-0 accent-brown"
              />
              <Line
                data-i={i}
                value={x.text}
                maxLength={500}
                placeholder="Tulis tugas..."
                onChange={(e) => set(i, { text: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault()
                    addAfter(i, sec)
                  } else if (e.key === 'Backspace' && x.text === '') {
                    e.preventDefault()
                    remove(i)
                  }
                }}
                className={`px-2 py-1 text-sm outline-none ${CLS[x.color || ''] ?? CLS['']} ${x.done ? 'line-through opacity-60' : ''}`}
              />
                            <div className="flex shrink-0 gap-1 pt-2">
                {COLORS.map((c) => (
                  <button
                    key={c || 'none'}
                    type="button"
                    onClick={() => set(i, { color: c })}
                    className={`h-5 w-5 rounded-full border ${CLS[c]} ${(x.color || '') === c ? 'ring-2 ring-offset-1 ring-brown' : ''}`}
                  />
                ))}
                <button type="button" onClick={() => move(i, -1)} className="px-1 text-xs">↑</button>
                <button type="button" onClick={() => move(i, 1)} className="px-1 text-xs">↓</button>
                <select
                  value={x.section}
                  onChange={(e) => moveTo(i, e.target.value)}
                  className="rounded border text-xs"
                >
                  {SECTIONS.map(([s, t]) => <option key={s} value={s}>{t}</option>)}
                </select>
                </div>
                </li>
              )
            )}
          </ul>
          <button onClick={() => addEnd(sec)} className="mt-2 text-xs text-gray-600 underline">+ Tambah</button>
        </div>
      ))}
    </div>
  )
}

function Todo() {
  const [today, setToday] = useState(ymd(new Date()))
  const [sel, setSel] = useState(today)
  const [view, setView] = useState(today.slice(0, 7))
  const [items, setItems] = useState(null)
  const [marks, setMarks] = useState({})
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const queue = useRef(new Map())
  const busy = useRef(false)
  const timer = useRef(null)
  const todayRef = useRef(today)

  const loadMarks = useCallback(
    (m) => api.get(`/todos/month/${m}`).then((r) => setMarks((p) => ({ ...p, [m]: r.data }))).catch(() => {}),
    []
  )

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (busy.current) return
    busy.current = true
    try {
      while (queue.current.size) {
        const [date, list] = queue.current.entries().next().value
        queue.current.delete(date)
        try {
          await api.put(`/todos/day/${date}`, { items: list })
          setStatus('Tersimpan otomatis')
          loadMarks(date.slice(0, 7))
        } catch {
          if (!queue.current.has(date)) queue.current.set(date, list)
          setStatus('Gagal menyimpan. Ketuk Simpan ulang')
          timer.current = setTimeout(flush, 5000)
          break
        }
      }
    } finally {
      busy.current = false
    }
  }, [loadMarks])

  // Ikuti jam: ganti hari otomatis saat lewat tengah malam
  useEffect(() => {
    const id = setInterval(() => {
      const t = ymd(new Date())
      if (t !== todayRef.current) {
        const prev = todayRef.current
        todayRef.current = t
        setToday(t)
        setSel((s) => (s === prev ? t : s))
      }
    }, 30000)
    return () => clearInterval(id)
  }, [])

  useEffect(() => {
    const h = () => document.hidden && flush()
    document.addEventListener('visibilitychange', h)
    return () => { document.removeEventListener('visibilitychange', h); flush() }
  }, [flush])

  useEffect(() => {
    let off = false
    setItems(null)
    setError('')
    const q = queue.current.get(sel)
    if (q) { setItems(q); return }
    api.get(`/todos/day/${sel}`)
      .then((r) => !off && setItems(normalize(r.data.items)))
      .catch((e) => !off && setError(getErrorMessage(e)))
    return () => { off = true }
  }, [sel])

  useEffect(() => {
    new Set([sel.slice(0, 7), shift(sel, -1).slice(0, 7), shift(sel, 1).slice(0, 7), view]).forEach(loadMarks)
  }, [sel, view, loadMarks])

  const update = (next) => {
    setItems(next)
    queue.current.set(sel, next)
    setStatus('Menyimpan...')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 600)
  }
  const pick = (d) => { flush(); setSel(d); setView(d.slice(0, 7)) }
  const mark = (d) => marks[d.slice(0, 7)]?.[d]

  const [vy, vm] = view.split('-').map(Number)
  const first = (new Date(vy, vm - 1, 1).getDay() + 6) % 7
  const dim = new Date(vy, vm, 0).getDate()
  const selDate = parse(sel)
  const label = selDate.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <TodoTabs />
      <div className="space-y-3 md:hidden">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-semibold">{BULAN[selDate.getMonth()]} {selDate.getFullYear()}</h2>
          {sel !== today && <button onClick={() => pick(today)} className="btn-secondary">Hari ini</button>}
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[-1, 0, 1].map((n) => {
            const d = shift(sel, n)
            return (
              <button key={n} onClick={() => pick(d)} className={`rounded-2xl border p-3 text-center ${n === 0 ? 'bg-peach text-ink shadow-sm' : 'bg-white'}`}>
                <p className="text-xs">{parse(d).toLocaleDateString('id-ID', { weekday: 'short' })}</p>
                <p className="text-3xl font-semibold">{pad(parse(d).getDate())}</p>
                <p className="h-3 text-[10px] leading-3">{d === today ? 'Hari ini' : mark(d) ? '●' : ''}</p>
              </button>
            )
          })}
        </div>
      </div>

      <h2 className="hidden text-2xl font-semibold md:block">To-do</h2>

      <div className="grid gap-4 md:grid-cols-[340px_1fr]">
        <div className="card hidden self-start md:block">
          <div className="mb-3 flex items-center justify-between">
            <button className="btn-secondary" onClick={() => setView(addMonth(view, -1))}>←</button>
            <p className="font-semibold">{BULAN[vm - 1]} {vy}</p>
            <button className="btn-secondary" onClick={() => setView(addMonth(view, 1))}>→</button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500">{HARI.map((h) => <div key={h}>{h}</div>)}</div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: first }).map((_, i) => <div key={`b${i}`} />)}
            {Array.from({ length: dim }, (_, i) => {
              const d = `${view}-${pad(i + 1)}`
              return (
                <button key={d} onClick={() => pick(d)} className={`flex aspect-square flex-col items-center justify-center rounded-xl text-sm ${d === sel ? 'bg-peach text-ink' : 'hover:bg-gray-100'} ${d === today ? 'ring-2 ring-peach-deep' : ''}`}>
                  {i + 1}
                  <span className="h-2 text-[8px] leading-2">{mark(d) ? '●' : ''}</span>
                </button>
              )
            })}
          </div>
          <button onClick={() => pick(today)} className="btn-secondary mt-3 w-full">Hari ini</button>
        </div>

        <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold">{label}</h3>
            <div className="flex items-center gap-2">
              <span className={`text-xs ${status.startsWith('Gagal') ? 'text-red-600' : 'text-gray-500'}`}>
                {status || 'Siap'}
              </span>
              {status.startsWith('Gagal') && (
                <button onClick={flush} className="btn-secondary text-xs">Simpan ulang</button>
              )}
            </div>
          </div>
          {error && <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>}
          {!items && !error && <p className="text-gray-500">Memuat...</p>}
          {items && <Lists items={items} update={update} sel={sel} />}
        </div>
      </div>
    </div>
  )
}

export default Todo