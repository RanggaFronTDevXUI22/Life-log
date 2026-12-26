import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import TodoTabs from '../components/TodoTabs'

const pad = (n) => String(n).padStart(2, '0')
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parse = (s) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const shift = (s, n) => {
  const d = parse(s)
  d.setDate(d.getDate() + n)
  return ymd(d)
}
const addMonth = (m, n) => {
  const [y, mo] = m.split('-').map(Number)
  const d = new Date(y, mo - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}

const BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
]
const HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']
<<<<<<< HEAD
=======

>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
const SECTIONS = [
  ['important', 'Penting'],
  ['later', 'Tidak Mendesak'],
  ['personal', 'Personal'],
  ['recharge', 'Recharge'],
]
<<<<<<< HEAD
=======
const VALID_SECTIONS = new Set(SECTIONS.map(([key]) => key))

>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
const blank = (section) => ({ section, text: '', done: false })

const normalize = (list = []) => {
  const safeList = Array.isArray(list) ? list : []
  const out = safeList
    .filter((x) => x && VALID_SECTIONS.has(x.section))
    .map((x) => ({
      section: x.section,
      text: String(x.text ?? '').slice(0, 500),
      done: Boolean(x.done),
    }))

  SECTIONS.forEach(([s]) => {
    if (!out.some((x) => x.section === s)) out.push(blank(s))
  })
  return out.slice(0, 100)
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
      className={`block min-w-0 flex-1 resize-none overflow-hidden rounded-lg px-2.5 py-1.5 text-sm leading-relaxed outline-none transition-colors duration-200 ${className}`}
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
    // Abaikan jika browser memblokir atau tidak mendukung AudioContext
  }
}

<<<<<<< HEAD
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
=======
function Lists({ items, update }) {
  const focus = (i) => {
    requestAnimationFrame(() => {
      document.querySelector(`[data-i="${i}"]`)?.focus()
    })
  }

  const set = (i, patch) => {
    update(items.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  }

>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
  const addAfter = (i, sec) => {
    update([...items.slice(0, i + 1), blank(sec), ...items.slice(i + 1)])
    focus(i + 1)
  }

  const addEnd = (sec) => {
    const lastIdx = items.map((x) => x.section).lastIndexOf(sec)
    addAfter(lastIdx, sec)
  }

  const remove = (i) => {
    const sec = items[i].section
    if (items.filter((x) => x.section === sec).length < 2) {
      return set(i, { text: '', done: false })
    }
    update(items.filter((_, k) => k !== i))
    focus(Math.max(i - 1, 0))
  }

<<<<<<< HEAD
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
=======
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
      {SECTIONS.map(([sec, title]) => (
        <div key={sec} className="card min-w-0">
          <h3 className="mb-2.5 font-semibold">{title}</h3>
          <ul className="space-y-1.5">
            {items.map((x, i) =>
              x.section !== sec ? null : (
                <li
                  key={`${sec}-${i}`}
                  className={`flex min-w-0 items-start gap-2 ${x.done ? 'pop' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={x.done}
                    onChange={(e) => {
                      set(i, { done: e.target.checked })
                      if (e.target.checked) chime()
                    }}
                    className="mt-2 h-4 w-4 shrink-0 accent-brown"
                  />
                  <Line
                    data-i={i}
                    value={x.text}
                    maxLength={500}
                    placeholder="Tulis tugas... contoh: Rapat (pagi)"
                    onChange={(e) => set(i, { text: e.target.value.slice(0, 500) })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        addAfter(i, sec)
                      } else if (e.key === 'Backspace' && x.text === '') {
                        e.preventDefault()
                        remove(i)
                      }
                    }}
                    className={`${periodClass(x.text)} ${x.done ? 'line-through opacity-60' : ''}`}
                  />
>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
                </li>
              )
            )}
          </ul>
<<<<<<< HEAD
          <button onClick={() => addEnd(sec)} className="mt-2 text-xs text-gray-600 underline">+ Tambah</button>
=======
          <button
            type="button"
            onClick={() => addEnd(sec)}
            className="mt-3 text-xs text-gray-600 underline hover:text-gray-900"
          >
            + Tambah
          </button>
>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
        </div>
      ))}
    </div>
  )
}

function Todo() {
  const [today, setToday] = useState(() => ymd(new Date()))
  const [sel, setSel] = useState(today)
  const [view, setView] = useState(() => today.slice(0, 7))
  const [items, setItems] = useState(null)
  const [marks, setMarks] = useState({})
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  const queue = useRef(new Map())
  const busy = useRef(false)
  const timer = useRef(null)
  const todayRef = useRef(today)

  const loadMarks = useCallback((m) => {
    api
      .get(`/todos/month/${m}`)
      .then((r) => setMarks((prev) => ({ ...prev, [m]: r.data })))
      .catch(() => {})
  }, [])

  const flush = useCallback(async () => {
    clearTimeout(timer.current)
    if (busy.current) return
    busy.current = true
    try {
      while (queue.current.size) {
        const [date, list] = queue.current.entries().next().value
        queue.current.delete(date)

        const payloadItems = normalize(list)
          .slice(0, 100)
          .map((it) => ({
            section: it.section,
            text: it.text,
            done: it.done,
          }))

        try {
          await api.put(`/todos/day/${date}`, { items: payloadItems })
          setError('')
          setStatus('Tersimpan otomatis')
          loadMarks(date.slice(0, 7))
        } catch (err) {
          const code = err?.response?.status
          const msg = getErrorMessage(err)
          if (code === 400 || code === 422) {
            clearTimeout(timer.current)
            setStatus(`Gagal menyimpan: ${msg}`)
            setError(msg)
            break
          }
          if (!queue.current.has(date)) queue.current.set(date, list)
<<<<<<< HEAD
          setStatus('Gagal menyimpan. Ketuk Simpan ulang')
=======
          setStatus(`Gagal menyimpan (${msg}), mencoba lagi...`)
>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
          timer.current = setTimeout(flush, 5000)
          break
        }
      }
    } finally {
      busy.current = false
    }
  }, [loadMarks])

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
    const onVisibility = () => {
      if (document.hidden) flush()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      flush()
    }
  }, [flush])

  useEffect(() => {
    let off = false
    setItems(null)
    setError('')

    const queued = queue.current.get(sel)
    if (queued) {
      setItems(normalize(queued))
      return
    }

    api
      .get(`/todos/day/${sel}`)
      .then((r) => {
        if (!off) setItems(normalize(r.data.items))
      })
      .catch((e) => {
        if (!off) setError(getErrorMessage(e))
      })

    return () => {
      off = true
    }
  }, [sel])

  useEffect(() => {
    const months = new Set([
      sel.slice(0, 7),
      shift(sel, -1).slice(0, 7),
      shift(sel, 1).slice(0, 7),
      view,
    ])
    months.forEach(loadMarks)
  }, [sel, view, loadMarks])

  const update = (next) => {
    setItems(next)
    queue.current.set(sel, next)
    setStatus('Menyimpan...')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 600)
  }

  const pick = async (d) => {
    await flush()
    setSel(d)
    setView(d.slice(0, 7))
  }

  const mark = (d) => marks[d.slice(0, 7)]?.[d]

  const [vy, vm] = view.split('-').map(Number)
  const first = (new Date(vy, vm - 1, 1).getDay() + 6) % 7
  const dim = new Date(vy, vm, 0).getDate()
  const selDate = parse(sel)
  const label = selDate.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="mx-auto max-w-6xl space-y-4 pb-20 md:pb-6">
      <TodoTabs />

      {/* Navigasi tanggal ringkas untuk layar HP */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">
            {BULAN[selDate.getMonth()]} {selDate.getFullYear()}
          </h2>
          {sel !== today && (
            <button type="button" onClick={() => pick(today)} className="btn-secondary shrink-0">
              Hari ini
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[-1, 0, 1].map((n) => {
            const d = shift(sel, n)
            const active = n === 0
            return (
              <button
                key={d}
                type="button"
                onClick={() => pick(d)}
                className={`rounded-2xl border px-2 py-2.5 text-center transition ${
                  active ? 'bg-peach text-ink shadow-sm' : 'bg-white'
                }`}
              >
                <p className="text-xs">
                  {parse(d).toLocaleDateString('id-ID', { weekday: 'short' })}
                </p>
                <p className="text-2xl font-semibold leading-tight">
                  {pad(parse(d).getDate())}
                </p>
                <p className="mt-0.5 h-3 text-[10px] leading-3">
                  {d === today ? 'Hari ini' : mark(d) ? '●' : ''}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      <h2 className="hidden text-2xl font-semibold md:block">To-do</h2>

      <div className="grid gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
        {/* Kalender bulanan untuk layar lebar */}
        <div className="card hidden self-start lg:block">
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setView(addMonth(view, -1))}
            >
              ←
            </button>
            <p className="font-semibold">
              {BULAN[vm - 1]} {vy}
            </p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setView(addMonth(view, 1))}
            >
              →
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs text-gray-500">
            {HARI.map((h) => (
              <div key={h}>{h}</div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: first }).map((_, i) => (
              <div key={`b${i}`} />
            ))}
            {Array.from({ length: dim }, (_, i) => {
              const d = `${view}-${pad(i + 1)}`
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => pick(d)}
                  className={`flex aspect-square flex-col items-center justify-center rounded-xl text-sm ${
                    d === sel ? 'bg-peach text-ink' : 'hover:bg-gray-100'
                  } ${d === today ? 'ring-2 ring-peach-deep' : ''}`}
                >
                  {i + 1}
                  <span className="h-2 text-[8px] leading-2">{mark(d) ? '●' : ''}</span>
                </button>
              )
            })}
          </div>

          <button
            type="button"
            onClick={() => pick(today)}
            className="btn-secondary mt-3 w-full"
          >
            Hari ini
          </button>
        </div>

<<<<<<< HEAD
        <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
=======
        {/* Daftar tugas harian */}
        <div className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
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
<<<<<<< HEAD
          {error && <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>}
          {!items && !error && <p className="text-gray-500">Memuat...</p>}
          {items && <Lists items={items} update={update} sel={sel} />}
=======

          {error && <p className="rounded bg-red-50 p-3 text-sm text-red-600">{error}</p>}
          {!items && !error && <p className="text-sm text-gray-500">Memuat...</p>}
          {items && <Lists items={items} update={update} />}
>>>>>>> 3a51496 (fix: sync todo sections validation and prevent retry loop)
        </div>
      </div>
    </div>
  )
}

export default Todo