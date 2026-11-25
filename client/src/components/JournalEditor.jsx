import { useCallback, useEffect, useRef, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { useToast } from './ToastProvider'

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
  const [saveState, setSaveState] = useState('')
  const dirty = useRef(false)
  const timer = useRef(null)
  const latest = useRef({})
  const periodRef = useRef(null)

  const save = useCallback(
    async (status) => {
      const answers = Object.entries(latest.current).map(([position, value]) => ({
        position: Number(position),
        value,
      }))
      const res = await api.put(`/journals/by-period/${type}/${periodRef.current.periodKey}`, { status, answers })
      return res.data
    },
    [type]
  )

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
  
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      if (dirty.current && periodRef.current) {
        const answers = Object.entries(latest.current).map(([position, value]) => ({
          position: Number(position),
          value,
        }))
        api.put(`/journals/by-period/${type}/${periodRef.current.periodKey}`, { status: 'draft', answers }).catch(() => {})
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
        const p = (await api.get(`/periods/${type}/${date}`)).data
        let entry = null
        try {
          entry = (await api.get(`/journals/by-period/${type}/${p.periodKey}`)).data
        } catch (err) {
          if (err.response?.status !== 404) throw err
        }

        let list
        if (entry) {
          list = entry.answers
        } else {
          try {
            list = (await api.get(`/templates/active/${type}`)).data.questions
          } catch (err) {
            if (err.response?.status === 404) {
              if (!cancelled) { setPeriod(p); setState('notemplate') }
              return
            }
            throw err
          }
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
        setState('ready')
      } catch (err) {
        if (!cancelled) { setError(getErrorMessage(err)); setState('error') }
      }
    }
    load()
    return () => { cancelled = true }
  }, [type, date])

  async function autosave() {
    setSaveState('saving')
    try {
      const e = await save('draft')
      dirty.current = false
      setEntryStatus(e.status)
      setSaveState('saved')
    } catch {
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
    try {
      const e = await save('final')
      dirty.current = false
      setEntryStatus(e.status)
      setSaveState('saved')
      toast('Jurnal tersimpan')
    } catch (err) {
      setSaveState('')
      toast(getErrorMessage(err), 'error')
    }
  }

  if (state === 'loading') return <p className="text-gray-500">Memuat...</p>
  if (state === 'error') return <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>
  if (state === 'notemplate') {
    return <p className="card text-gray-500">Belum ada template aktif untuk jenis ini. Buat dulu di menu Template.</p>
  }

  const badge = entryStatus === 'final' ? 'Tersimpan' : entryStatus === 'draft' ? 'Draft' : 'Belum ditulis'
  const saveText = { saving: 'Menyimpan...', saved: 'Draft otomatis tersimpan', error: 'Gagal menyimpan draft' }[saveState]

  return (
    <div className="card space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">{period.label}</span>
        <span className="text-gray-500">
          {badge}{saveText ? ` · ${saveText}` : ''}
        </span>
      </div>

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