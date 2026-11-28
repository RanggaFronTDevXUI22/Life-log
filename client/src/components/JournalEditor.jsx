import { useCallback, useEffect, useRef, useState } from 'react'
import { useToast } from './ToastProvider'
import { periodFor } from '../lib/periods'
import { activeTemplate, getEntry, saveEntry } from '../lib/localDb'

const MOODS = ['😞', '😕', '😐', '🙂', '😄']

export function Field({ f, value, onChange }) {
  if (f.inputType === 'long_text') {
    return <textarea rows={4} value={value} onChange={(e) => onChange(e.target.value)} className="input w-full" />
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
      <div className="flex gap-2">
        {MOODS.map((m, i) => {
          const v = String(i + 1)
          return (
            <button
              key={v}
              type="button"
              onClick={() => onChange(value === v ? '' : v)}
              className={`rounded-lg border px-3 py-2 text-2xl ${value === v ? 'ring-2 ring-violet-500' : 'opacity-60'}`}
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
        saveEntry({ type, periodKey: periodRef.current.periodKey, status: 'draft', values: latest.current }).catch(() => {})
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
    return () => { cancelled = true }
  }, [type, date])

  async function autosave() {
    setSaveState('saving')
    dirty.current = false
    try {
      const e = await persist('draft')
      setEntryStatus(e.status)
      setSyncStatus(e.syncStatus)
      setSaveState('saved')
    } catch {
      dirty.current = true
      setSaveState('error')
    }
  }

  function change(position, value) {
    const next = { ...values, [position]: value }
    setValues(next)
    latest.current = next
    dirty.current = true
    setSaveState('')
    clearTimeout(timer.current)
    timer.current = setTimeout(autosave, 1200)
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

  const badge = entryStatus === 'final' ? 'Tersimpan' : entryStatus === 'draft' ? 'Draft' : 'Belum ditulis'
  const sync = syncStatus === 'pending' ? ' · menunggu sinkron' : syncStatus === 'synced' ? ' · tersinkron' : ''
  const saveText = { saving: 'Menyimpan...', saved: 'Tersimpan di perangkat', error: 'Gagal menyimpan' }[saveState]

  return (
    <div className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{period.label}</span>
        <span className="text-gray-500">
          {badge}{sync}{saveText ? ` · ${saveText}` : ''}
        </span>
      </div>

      {syncStatus === 'conflict' && (
        <p className="rounded border border-amber-500 p-3 text-sm text-amber-500">
          Entri ini bentrok dengan versi di laptop. Tulisanmu aman di perangkat ini, dan penyelesaiannya menyusul di tahap berikutnya.
        </p>
      )}

      {fields.map((f) => (
        <div key={f.position}>
          <label className="mb-1 block text-sm font-medium">
            {f.label}{f.required && <span className="text-red-500"> *</span>}
          </label>
          <Field f={f} value={values[f.position] ?? ''} onChange={(v) => change(f.position, v)} />
        </div>
      ))}

      <div className="flex justify-end">
        <button onClick={finish} className="btn-primary">Simpan Jurnal</button>
      </div>
    </div>
  )
}

export default JournalEditor