import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from './toastContext'
import { periodFor } from '../lib/periods'
import { activeTemplate, getEntry, saveEntry } from '../lib/localDb'
import { syncNow } from '../lib/sync'

const MOODS = ['😞', '😕', '😐', '🙂', '😄']

function AutoNumberTextarea({ value, onChange, rows = 4 }) {
  const textareaRef = useRef(null)

  function handleKeyDown(e) {
    if (e.key === 'Enter') {
      const textarea = textareaRef.current
      if (!textarea) return
      const { selectionStart, selectionEnd } = textarea
      const val = textarea.value

      const lineStart = val.lastIndexOf('\n', selectionStart - 1) + 1
      const currentLine = val.slice(lineStart, selectionStart)
      const match = String(currentLine ?? '').match(/^(\s*)(\d+)\.\s*/)

      if (match) {
        e.preventDefault()
        const indent = match[1]
        const num = parseInt(match[2], 10)
        const lineContent = currentLine.slice(match[0].length).trim()

        // Jika nomor sebelumnya kosong lalu tekan Enter, hapus nomornya (keluar dari list)
        if (lineContent === '') {
          const beforeLine = val.slice(0, lineStart)
          const afterPos = val.slice(selectionEnd)
          const newVal = beforeLine + afterPos
          onChange(newVal)
          setTimeout(() => {
            if (textareaRef.current) {
              textareaRef.current.selectionStart = textareaRef.current.selectionEnd = lineStart
            }
          }, 0)
          return
        }

        const prefix = `\n${indent}${num + 1}. `
        const newVal = val.slice(0, selectionStart) + prefix + val.slice(selectionEnd)
        onChange(newVal)
        const newCursorPos = selectionStart + prefix.length
        setTimeout(() => {
          if (textareaRef.current) {
            textareaRef.current.selectionStart = textareaRef.current.selectionEnd = newCursorPos
          }
        }, 0)
      }
    }
  }

  return (
    <textarea
      ref={textareaRef}
      rows={rows}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={handleKeyDown}
      className="input w-full"
    />
  )
}

export function Field({ f, value, onChange }) {
  if (f.inputType === 'long_text') {
    return <AutoNumberTextarea value={value} onChange={onChange} rows={4} />
  }
  if (f.inputType === 'date') {
    return <input type="date" value={value} onChange={(e) => onChange(e.target.value)} className="input w-full" />
  }
  if (f.inputType === 'select') {
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input w-full">
        <option value="">Pilih...</option>
        {(f.options || []).map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    )
  }
  if (f.inputType === 'mood') {
    return (
      <div className="flex gap-2.5">
        {MOODS.map((m, i) => {
          const v = String(i + 1)
          const active = value === v
          return (
            <button
              key={v}
              type="button"
              onClick={() => onChange(value === v ? '' : v)}
              className={`rounded border px-3.5 py-2 text-2xl transition-all ${
                active
                  ? 'border-peach bg-peach/30 shadow-sm scale-105'
                  : 'border-gray-200 bg-black/40 opacity-50 hover:opacity-100 hover:border-gray-200'
              }`}
            >
              {m}
            </button>
          )
        })}
      </div>
    )
  }
  return <input value={value} onChange={(e) => onChange(e.target.value)} className="input w-full" />
}

function JournalEditor({ type, date }) {
  const toast = useToast()
  const [state, setState] = useState('loading') // loading | ready | notemplate | error
  const [error, setError] = useState('')
  const [period, setPeriod] = useState(null)
  const [fields, setFields] = useState([])
  const [values, setValues] = useState({})
  const [entryStatus, setEntryStatus] = useState(null)
  const [syncStatus, setSyncStatus] = useState(null)
  const [saveState, setSaveState] = useState('')
  const dirty = useRef(false)
  const timer = useRef(null)
  const latest = useRef({})
  const periodRef = useRef(null)

  const persist = useCallback(
    (status) => saveEntry({ type, periodKey: periodRef.current.periodKey, status, values: latest.current }),
    [type]
  )

  // Peringatan sebelum menutup tab bila masih ada ketikan yang belum tersimpan
  useEffect(() => {
    const warn = (e) => {
      if (dirty.current) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  // Simpan sisa perubahan saat pindah halaman atau tanggal
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (dirty.current && periodRef.current) {
        saveEntry({ type, periodKey: periodRef.current.periodKey, status: 'draft', values: latest.current })
          .then(() => syncNow())
          .catch(() => {})
      }
    },
    [type, date]
  )

  useEffect(() => {
    let cancelled = false
    async function load() {
      setState('loading')
      setSaveState('')
      dirty.current = false
      try {
        const p = periodFor(type, date)
        const entry = await getEntry(type, p.periodKey)
        let list
        if (entry) {
          list = entry.answers
        } else {
          const tpl = await activeTemplate(type)
          if (!tpl) {
            if (!cancelled) { setPeriod(p); setState('notemplate') }
            return
          }
          list = tpl.questions
        }
        if (cancelled) return

        const vals = {}
        list.forEach((f) => { vals[f.position] = f.value ?? '' })
        periodRef.current = p
        latest.current = vals
        setPeriod(p)
        setFields(list)
        setValues(vals)
        setEntryStatus(entry ? entry.status : null)
        setSyncStatus(entry ? entry.syncStatus : null)
        setState('ready')
      } catch (err) {
        if (!cancelled) { setError(err.message); setState('error') }
      }
    }
    load()
    const onRemote = () => {
      if (!dirty.current) load()
    }
    window.addEventListener('lifelog-remote-sync', onRemote)
    return () => {
      cancelled = true
      window.removeEventListener('lifelog-remote-sync', onRemote)
    }
  }, [type, date])

  async function autosave() {
    setSaveState('saving')
    dirty.current = false
    try {
      const e = await persist('draft')
      setEntryStatus(e.status)
      setSyncStatus(e.syncStatus)
      setSaveState('saved')
    } catch (err) {
      console.error('Autosave error:', err)
      dirty.current = true
      setSaveState('error')
    }
  }

  async function saveDraftManual() {
    clearTimeout(timer.current)
    setSaveState('saving')
    dirty.current = false
    try {
      const e = await persist('draft')
      setEntryStatus(e.status)
      setSyncStatus(e.syncStatus)
      setSaveState('saved')
      toast('Draft tersimpan')
      await syncNow()
      const fresh = await getEntry(type, periodRef.current.periodKey)
      if (fresh) setSyncStatus(fresh.syncStatus)
    } catch (err) {
      dirty.current = true
      setSaveState('error')
      toast(err.message || 'Gagal menyimpan draft', 'error')
    }
  }

  function change(position, value) {
    const next = { ...values, [position]: value }
    setValues(next)
    latest.current = next
    dirty.current = true
    setSaveState('')
    clearTimeout(timer.current)
    timer.current = setTimeout(autosave, 1000)
  }

  async function finish() {
    clearTimeout(timer.current)
    setSaveState('saving')
    dirty.current = false
    try {
      const e = await persist('final')
      setEntryStatus(e.status)
      setSyncStatus(e.syncStatus)
      setSaveState('saved')
      toast('Jurnal tersimpan')
      await syncNow()
      const fresh = await getEntry(type, periodRef.current.periodKey)
      if (fresh) setSyncStatus(fresh.syncStatus)
    } catch (err) {
      toast(err.message, 'error')
      autosave() // ketikan tetap diselamatkan sebagai draft
    }
  }

  if (state === 'loading') return <p className="text-gray-500">Memuat...</p>
  if (state === 'error') return <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>
  if (state === 'notemplate') {
    return (
      <p className="card text-gray-500">
        Template belum tersedia di perangkat ini. Sambungkan ke laptop sekali agar template terunduh, atau buat dulu di menu Template.
      </p>
    )
  }

  const badge = entryStatus === 'final' ? 'TERSIMPAN' : entryStatus === 'draft' ? 'DRAFT' : 'BELUM DITULIS'
  const sync = syncStatus === 'pending' ? ' · MENUNGGU SINKRON' : syncStatus === 'synced' ? ' · TERSINKRON' : ''
  const saveText = { saving: 'MENYIMPAN...', saved: 'TERSIMPAN DI PERANGKAT', error: 'GAGAL MENYIMPAN' }[saveState]

  return (
    <div className="card card-glow-cyan space-y-6">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-3 text-xs ">
        <span className="font-bold text-brown   flex items-center gap-2">
          <span className="h-2 w-2 bg-white inline-block shadow-sm"></span>
          {period.label}
        </span>
        <span className="text-brown ">
          <span className={entryStatus === 'final' ? 'text-emerald-400' : 'text-amber-400'}>{badge}</span>
          {sync}
          {saveText ? ` · ${saveText}` : ''}
        </span>
      </div>

      {syncStatus === 'conflict' && (
        <p className="border border-amber-500/50 bg-amber-950/20 p-3 text-xs  text-amber-400">
          ⚠️ ENTRI INI BENTROK DENGAN VERSI SERVER. DATA LOKAL ANDA TETAP AMAN.
        </p>
      )}

      <div className="space-y-4">
        {fields.map((f) => (
          <div key={f.position} className="space-y-1.5">
            <label className="block text-xs    text-brown">
              <span className="text-brown font-bold mr-1.5">[{String(f.position).padStart(2, '0')}]</span>
              {f.label}
              {f.required && <span className="text-brown"> *</span>}
            </label>
            <Field f={f} value={values[f.position] ?? ''} onChange={(v) => change(f.position, v)} />
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-gray-200">
        <button
          type="button"
          onClick={saveDraftManual}
          className="btn-secondary"
          title="Simpan ketikan saat ini sebagai draft"
        >
          📝 SIMPAN DRAFT
        </button>
        <button
          type="button"
          onClick={finish}
          className="btn-primary"
        >
          💾 SELESAIKAN JURNAL
        </button>
      </div>
    </div>
  )
}

export default JournalEditor