import { useCallback, useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { DayStrip, MonthCalendar } from '../components/DayPicker'
import { parse, ymd } from '../lib/dateUtils'
import TodoTabs from '../components/TodoTabs'
import AutoText from '../components/AutoText'
import Markdown from '../components/Markdown'

function NoteCard({ n, autoFocus, onDelete }) {
  const [v, setV] = useState({ title: n.title, body: n.body })
  const [st, setSt] = useState('')
  const [view, setView] = useState('edit')
  const latest = useRef(v)
  const dirty = useRef(false)
  const timer = useRef(null)
  const bodyRef = useRef(null)

  const save = useCallback(async () => {
    clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    try {
      await api.put(`/notes/${n.id}`, latest.current)
      setSt('Tersimpan')
    } catch {
      dirty.current = true
      setSt('Gagal menyimpan')
    }
  }, [n.id])

  useEffect(() => () => { save() }, [save])

  const change = (patch) => {
    const next = { ...latest.current, ...patch }
    latest.current = next
    setV(next)
    dirty.current = true
    setSt('Menyimpan...')
    clearTimeout(timer.current)
    timer.current = setTimeout(save, 800)
  }

  return (
    <div className="card space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1">
          <button onClick={() => setView('edit')} className={view === 'edit' ? 'btn-primary' : 'btn-secondary'}>Tulis</button>
          <button onClick={() => { save(); setView('view') }} className={view === 'view' ? 'btn-primary' : 'btn-secondary'}>Tampilan</button>
        </div>
        <span className="text-xs text-gray-500">{st}</span>
      </div>

      {view === 'edit' ? (
        <>
          <input
            value={v.title}
            autoFocus={autoFocus}
            maxLength={200}
            onChange={(e) => change({ title: e.target.value })}
            onBlur={save}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); bodyRef.current?.focus() } }}
            placeholder="Judul: apa yang kamu pelajari?"
            className="w-full border-b border-transparent bg-transparent py-1 text-lg font-semibold outline-none focus:border-peach-deep"
          />
          <AutoText
            ref={bodyRef}
            value={v.body}
            maxLength={20000}
            onChange={(e) => change({ body: e.target.value })}
            onBlur={save}
            placeholder="# Judul&#10;**Waktu:** 21.00&#10;- poin&#10;- [ ] tugas"
            className="input font-mono text-xs"
          />
        </>
      ) : (
        <div className="space-y-2 pt-1">
          <h1 className="font-serif text-2xl font-bold text-brown">{v.title || 'Tanpa judul'}</h1>
          <Markdown text={v.body} />
        </div>
      )}

      <div className="flex justify-end">
        <button onClick={() => onDelete(n, latest.current)} className="text-xs text-red-600 hover:underline">Hapus</button>
      </div>
    </div>
  )
}

function Notes() {
  const [today, setToday] = useState(ymd(new Date()))
  const [sel, setSel] = useState(today)
  const [dayState, setDayState] = useState({ sel: null, list: null, error: '' })
  const [focusId, setFocusId] = useState(null)
  const todayRef = useRef(today)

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
    let off = false
    api.get(`/notes/day/${sel}`)
      .then((r) => !off && setDayState({ sel, list: r.data.notes, error: '' }))
      .catch((e) => !off && setDayState({ sel, list: null, error: getErrorMessage(e) }))
    return () => { off = true }
  }, [sel])

  const notes = dayState.sel === sel ? dayState.list : null
  const error = dayState.sel === sel ? dayState.error : ''

  async function add() {
    try {
      const r = await api.post(`/notes/day/${sel}`)
      setFocusId(r.data.id)
      setDayState((s) => ({ sel, list: [...(s.sel === sel && s.list ? s.list : []), r.data], error: '' }))
    } catch (e) {
      setDayState((s) => ({ ...s, sel, error: getErrorMessage(e) }))
    }
  }

  async function del(n, cur) {
    if ((cur.title || cur.body) && !window.confirm('Hapus catatan ini?')) return
    try {
      await api.delete(`/notes/${n.id}`)
      setDayState((s) => ({ sel, list: (s.list || []).filter((x) => x.id !== n.id), error: '' }))
    } catch (e) {
      setDayState((s) => ({ ...s, sel, error: getErrorMessage(e) }))
    }
  }

  const label = parse(sel).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <TodoTabs />
      <DayStrip sel={sel} today={today} onPick={setSel} />
      <h2 className="hidden text-2xl font-semibold md:block">Catatan Pembelajaran</h2>
      <div className="grid gap-4 md:grid-cols-[340px_1fr]">
        <MonthCalendar sel={sel} today={today} onPick={setSel} />
        <div className="space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold">{label}</h3>
            <button onClick={add} className="btn-primary">+ Catatan</button>
          </div>
          {error && <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>}
          {!notes && !error && <p className="text-gray-500">Memuat...</p>}
          {notes && notes.length === 0 && (
            <p className="card text-sm text-gray-500">Belum ada catatan untuk hari ini. Tulis lewat tombol <b>+ Catatan</b>.</p>
          )}
          {notes && notes.map((n) => <NoteCard key={n.id} n={n} autoFocus={n.id === focusId} onDelete={del} />)}
        </div>
      </div>
    </div>
  )
}

export default Notes