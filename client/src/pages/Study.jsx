import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../api/client'
import { WEEKDAYS, getDay, setDone, getPlan, addPlan, editPlan, removePlan } from '../lib/study'
import { DayStrip, MonthCalendar } from '../components/DayPicker'
import { parse, ymd } from '../lib/dateUtils'
import TodoTabs from '../components/TodoTabs'

function Subject({ x, onToggle }) {
  const [open, setOpen] = useState(false)
  const long = x.note && (x.note.length > 140 || x.note.split('\n').length > 3)
  return (
    <div className={`card transition ${x.done ? 'bg-gray-100 opacity-60' : ''}`}>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" checked={x.done} onChange={() => onToggle(x)} className="mt-1 h-5 w-5 shrink-0 accent-brown" />
        <div className="min-w-0 flex-1">
          <p className={`break-words font-semibold ${x.done ? 'line-through' : ''}`}>{x.title}</p>
          {x.startTime && <span className="mt-1 inline-block rounded-full bg-peach/40 px-2 py-0.5 text-xs">{x.startTime}</span>}
        </div>
      </label>
      {x.note && (
        <div className="mt-2 pl-8">
          <p className={`whitespace-pre-line break-words text-sm text-gray-600 ${x.done ? 'line-through' : ''} ${open ? '' : 'line-clamp-3'}`}>{x.note}</p>
          {long && (
            <button onClick={() => setOpen(!open)} className="mt-1 text-xs text-brown underline">
              {open ? 'Ringkas' : 'Selengkapnya'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function Day({ date, version, onEmpty }) {
  const reqKey = `${date}:${version}`
  const [state, setState] = useState({ key: null, data: null, error: '' })

  useEffect(() => {
    let off = false
    getDay(date)
      .then((d) => !off && setState({ key: reqKey, data: d, error: '' }))
      .catch((e) => !off && setState({ key: reqKey, data: null, error: getErrorMessage(e) }))
    return () => { off = true }
  }, [date, reqKey])

  const data = state.key === reqKey ? state.data : null
  const error = state.key === reqKey ? state.error : ''

  async function toggle(x) {
    const done = !x.done
    const mark = (v) => setState((s) => ({
      ...s,
      data: s.data ? { ...s.data, items: s.data.items.map((i) => (i.id === x.id ? { ...i, done: v } : i)) } : s.data,
    }))
    mark(done)
    try {
      await setDone(date, x.id, done)
    } catch (e) {
      mark(!done)
      setState((s) => ({ ...s, error: getErrorMessage(e) }))
    }
  }

  if (error) return <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>
  if (!data) return <p className="text-gray-500">Memuat...</p>
  if (data.items.length === 0) {
    return (
      <div className="card text-sm text-gray-500">
        Belum ada mata pelajaran untuk hari {data.weekdayName}.{' '}
        <button onClick={onEmpty} className="text-brown underline">Atur jadwal</button>
      </div>
    )
  }

  const done = data.items.filter((i) => i.done).length
  return (
    <div className="space-y-3">
      <p className="text-xs text-gray-500">Hari {data.weekdayName} · {done} dari {data.items.length} mata pelajaran selesai</p>
      {data.items.map((x) => <Subject key={x.id} x={x} onToggle={toggle} />)}
    </div>
  )
}

function Row({ p, onSaved, onDelete, onEnter, autoFocus }) {
  const [v, setV] = useState(p)
  const set = (patch) => setV({ ...v, ...patch })
  const save = async () => {
    if (!v.title.trim()) return setV(p)
    try {
      await editPlan(p.id, { weekday: p.weekday, title: v.title, startTime: v.startTime || null, note: v.note || null })
      onSaved()
    } catch {
      setV(p)
    }
  }
  return (
    <div className="space-y-2 rounded-xl border p-3">
      <div className="flex flex-wrap gap-2">
        <input
          value={v.title}
          autoFocus={autoFocus}
          onFocus={(e) => autoFocus && e.target.select()}
          onChange={(e) => set({ title: e.target.value })}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
              onEnter()
            }
          }}
          placeholder="Mata pelajaran"
          className="input min-w-0 basis-full sm:flex-1 sm:basis-0"
        />
        <input type="time" value={v.startTime || ''} onChange={(e) => set({ startTime: e.target.value })} onBlur={save} className="input" />
        <button onClick={() => onDelete(p)} className="btn-secondary text-red-600">Hapus</button>
      </div>
      <textarea rows={6} maxLength={20000} value={v.note || ''} onChange={(e) => set({ note: e.target.value })} onBlur={save} placeholder="Detail: satu baris per poin (opsional)" className="input w-full" />
    </div>
  )
}

function Schedule({ onChange }) {
  const [plans, setPlans] = useState([])
  const [wd, setWd] = useState(((new Date().getDay() + 6) % 7) + 1)
  const [focusId, setFocusId] = useState(null)

  const load = useCallback(() => getPlan().then(setPlans).catch(() => {}), [])
  useEffect(() => { load() }, [load])

  const changed = () => { load(); onChange() }

  const add = async () => {
    const n = await addPlan({ weekday: wd, title: 'Mata pelajaran baru' })
    setFocusId(n.id)
    changed()
  }

  const del = async (p) => {
    if (!window.confirm(`Hapus "${p.title}" dari jadwal ${WEEKDAYS[wd - 1]}?`)) return
    await removePlan(p.id)
    changed()
  }

  const list = plans.filter((p) => p.weekday === wd)

  return (
    <div className="card space-y-3">
      <h3 className="font-semibold">Jadwal belajar mingguan</h3>
      <div className="flex flex-wrap gap-1">
        {WEEKDAYS.map((n, i) => (
          <button key={n} onClick={() => setWd(i + 1)} className={wd === i + 1 ? 'btn-primary' : 'btn-secondary'}>{n}</button>
        ))}
      </div>
      {list.length === 0 && <p className="text-sm text-gray-500">Belum ada mata pelajaran di hari {WEEKDAYS[wd - 1]}.</p>}
      {list.map((p) => <Row key={p.id} p={p} onSaved={changed} onDelete={del} onEnter={add} autoFocus={p.id === focusId} />)}
      <button onClick={add} className="btn-secondary">+ Mata pelajaran</button>
    </div>
  )
}

function Study() {
  const [today, setToday] = useState(ymd(new Date()))
  const [sel, setSel] = useState(today)
  const [edit, setEdit] = useState(false)
  const [version, setVersion] = useState(0)
  const todayRef = useRef(today)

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

  const label = parse(sel).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <TodoTabs />
      <DayStrip sel={sel} today={today} onPick={setSel} />
      <h2 className="hidden text-2xl font-semibold md:block">Belajar</h2>
      <div className="grid gap-4 md:grid-cols-[340px_1fr]">
        <MonthCalendar sel={sel} today={today} onPick={setSel} />
        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold">{label}</h3>
            <button onClick={() => setEdit(!edit)} className="text-xs text-brown underline">{edit ? 'Tutup jadwal' : 'Atur jadwal'}</button>
          </div>
          <Day date={sel} version={version} onEmpty={() => setEdit(true)} />
          {edit && <Schedule onChange={() => setVersion((v) => v + 1)} />}
        </div>
      </div>
    </div>
  )
}

export default Study