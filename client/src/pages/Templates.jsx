import { useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { Field } from '../components/JournalEditor'

const TYPES = { daily: 'Harian', weekly: 'Mingguan', monthly: 'Bulanan', yearly: 'Tahunan' }
const INPUTS = { short_text: 'Teks pendek', long_text: 'Teks panjang', date: 'Tanggal', select: 'Pilihan', mood: 'Mood' }
const STEPS = ['Jenis', 'Nama', 'Pertanyaan', 'Pratinjau', 'Simpan']

const blankQ = () => ({ label: '', inputType: 'long_text', required: false, optionsText: '' })
const fromApi = (q) => ({ label: q.label, inputType: q.inputType, required: q.required, optionsText: (q.options || []).join('\n') })
const optsOf = (q) => q.optionsText.split('\n').map((s) => s.trim()).filter(Boolean)
const toApi = (q) => ({
  label: q.label.trim(),
  inputType: q.inputType,
  required: q.required,
  options: q.inputType === 'select' ? optsOf(q) : undefined,
})

function problem(questions) {
  if (questions.length === 0) return 'Minimal 1 pertanyaan.'
  for (let i = 0; i < questions.length; i++) {
    const q = questions[i]
    if (!q.label.trim()) return `Pertanyaan ${i + 1}: judul belum diisi.`
    if (q.inputType === 'select' && optsOf(q).length < 2) return `Pertanyaan ${i + 1}: pilihan minimal 2 (satu per baris).`
  }
  return ''
}

function Wizard({ templates, editing, onClose }) {
  const [step, setStep] = useState(editing ? 2 : 1)
  const [type, setType] = useState(editing?.type || '')
  const [name, setName] = useState(editing?.name || '')
  const [questions, setQuestions] = useState(editing ? editing.questions.map(fromApi) : [])
  const [start, setStart] = useState('copy')
  const [applied, setApplied] = useState(editing ? 'edit' : '')
  const [activate, setActivate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)

  const active = templates.find((t) => t.type === type && t.isActive)

  function next() {
    setError('')
    if (step === 2 && applied !== start && !editing) {
      setQuestions(start === 'copy' && active ? active.questions.map(fromApi) : [{ ...blankQ(), label: 'Judul', inputType: 'short_text', required: true }])
      setApplied(start)
    }
    if (step === 3) {
      const p = problem(questions)
      if (p) return setError(p)
    }
    setStep(step + 1)
  }

  const setQ = (i, patch) => setQuestions(questions.map((q, k) => (k === i ? { ...q, ...patch } : q)))
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= questions.length) return
    const copy = [...questions]
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    setQuestions(copy)
  }

  async function save() {
    setSaving(true)
    setError('')
    try {
      const body = { name: name.trim(), questions: questions.map(toApi) }
      if (editing) {
        await api.put(`/templates/${editing.id}`, body)
        if (activate) await api.put(`/templates/${editing.id}/activate`)
      } else {
        await api.post('/templates', { ...body, type, activate })
      }
      setSaved(true)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (saved) {
    return (
      <div className="card space-y-3 text-center">
        <p className="text-3xl">✅</p>
        <h3 className="text-lg font-semibold">Template siap digunakan</h3>
        <p className="text-sm text-gray-500">Perubahan hanya berlaku untuk jurnal berikutnya. Jurnal lama tidak berubah.</p>
        <button onClick={onClose} className="btn-primary">Selesai</button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="mb-2 flex justify-between text-xs text-gray-500">
          {STEPS.map((s, i) => (
            <span key={s} className={i + 1 === step ? 'font-semibold text-violet-500' : ''}>{i + 1}. {s}</span>
          ))}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-gray-200">
          <div className="h-full bg-violet-600 transition-all" style={{ width: `${(step / 5) * 100}%` }} />
        </div>
      </div>

      <div className="card space-y-4">
        {step === 1 && (
          <>
            <h3 className="font-semibold">Template untuk jenis jurnal apa?</h3>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(TYPES).map(([t, l]) => (
                <button key={t} onClick={() => setType(t)} className={`rounded-lg border p-4 ${type === t ? 'ring-2 ring-violet-500' : ''}`}>{l}</button>
              ))}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h3 className="font-semibold">Nama template{editing ? '' : ` ${TYPES[type]}`}</h3>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Jurnal Harian Singkat" className="input w-full" autoFocus />
            {!editing && (
              <div className="space-y-2 text-sm">
                <p className="font-medium">Mulai dari mana?</p>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={start === 'copy'} onChange={() => setStart('copy')} disabled={!active} />
                  Salin dari template aktif{active ? ` (${active.name})` : ' (belum ada)'}
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={start === 'blank' || !active} onChange={() => setStart('blank')} />
                  Mulai kosong
                </label>
              </div>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h3 className="font-semibold">Pertanyaan</h3>
            {questions.map((q, i) => (
              <div key={i} className="space-y-2 rounded-lg border p-3">
                <input value={q.label} onChange={(e) => setQ(i, { label: e.target.value })} placeholder="Judul pertanyaan" className="input w-full" />
                <div className="flex flex-wrap items-center gap-2">
                  <select value={q.inputType} onChange={(e) => setQ(i, { inputType: e.target.value })} className="input">
                    {Object.entries(INPUTS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <label className="flex items-center gap-1 text-sm">
                    <input type="checkbox" checked={q.required} onChange={(e) => setQ(i, { required: e.target.checked })} /> Wajib
                  </label>
                  <span className="ml-auto space-x-1">
                    <button onClick={() => move(i, -1)} disabled={i === 0} className="btn-secondary disabled:opacity-30">↑</button>
                    <button onClick={() => move(i, 1)} disabled={i === questions.length - 1} className="btn-secondary disabled:opacity-30">↓</button>
                    <button onClick={() => setQuestions(questions.filter((_, k) => k !== i))} className="btn-secondary text-red-500">Hapus</button>
                  </span>
                </div>
                {q.inputType === 'select' && (
                  <textarea rows={3} value={q.optionsText} onChange={(e) => setQ(i, { optionsText: e.target.value })} placeholder={'Satu pilihan per baris\nmis. Tenang\nSibuk'} className="input w-full" />
                )}
              </div>
            ))}
            <button onClick={() => setQuestions([...questions, blankQ()])} className="btn-secondary">+ Tambah pertanyaan</button>
          </>
        )}

        {step === 4 && (
          <>
            <h3 className="font-semibold">Pratinjau: {name}</h3>
            <fieldset disabled className="space-y-4">
              {questions.map((q, i) => (
                <div key={i}>
                  <label className="mb-1 block text-sm font-medium">{q.label}{q.required && <span className="text-red-500"> *</span>}</label>
                  <Field f={{ inputType: q.inputType, options: optsOf(q) }} value="" onChange={() => {}} />
                </div>
              ))}
            </fieldset>
          </>
        )}

        {step === 5 && (
          <>
            <h3 className="font-semibold">Simpan template</h3>
            <p className="text-sm text-gray-500">{TYPES[type]} · {name} · {questions.length} pertanyaan</p>
            {(!editing || !editing.isActive) && (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={activate} onChange={(e) => setActivate(e.target.checked)} />
                Jadikan template aktif untuk jurnal {TYPES[type].toLowerCase()}
              </label>
            )}
            <p className="text-xs text-gray-500">Template pertama untuk suatu jenis otomatis aktif.</p>
          </>
        )}

        {error && <p className="text-sm text-red-500">{error}</p>}
      </div>

      <div className="flex justify-between">
        <button onClick={() => (step === (editing ? 2 : 1) ? onClose() : setStep(step - 1))} className="btn-secondary">
          {step === (editing ? 2 : 1) ? 'Batal' : '← Kembali'}
        </button>
        {step < 5 ? (
          <button onClick={next} disabled={(step === 1 && !type) || (step === 2 && !name.trim())} className="btn-primary disabled:opacity-40">Lanjut →</button>
        ) : (
          <button onClick={save} disabled={saving} className="btn-primary disabled:opacity-40">{saving ? 'Menyimpan...' : 'Simpan Template'}</button>
        )}
      </div>
    </div>
  )
}

function Templates() {
  const [templates, setTemplates] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [wizard, setWizard] = useState(null) // null | { editing }

  async function load() {
    try {
      const res = await api.get('/templates')
      setError('')
      setTemplates(res.data)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    let off = false
    api.get('/templates')
      .then((res) => {
        if (off) return
        setError('')
        setTemplates(res.data)
      })
      .catch((err) => !off && setError(getErrorMessage(err)))
      .finally(() => !off && setLoading(false))
    return () => { off = true }
  }, [])

  async function run(fn) {
    try {
      await fn()
      await load()
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  function close() {
    setWizard(null)
    load()
  }

  if (wizard) {
    return (
      <div className="mx-auto max-w-2xl">
        <Wizard templates={templates} editing={wizard.editing} onClose={close} />
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Template</h2>
        <button onClick={() => setWizard({ editing: null })} className="btn-primary">+ Template baru</button>
      </div>
      <p className="text-sm text-gray-500">Perubahan template tidak mengubah jurnal yang sudah ditulis.</p>

      {loading && <p className="text-gray-500">Memuat...</p>}
      {error && <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>}

      {!loading && Object.entries(TYPES).map(([type, label]) => {
        const list = templates.filter((t) => t.type === type)
        return (
          <div key={type} className="card">
            <h3 className="mb-2 font-semibold">{label}</h3>
            {list.length === 0 && <p className="text-sm text-gray-400">Belum ada template. Buat satu agar bisa menulis jurnal {label.toLowerCase()}.</p>}
            <ul className="divide-y">
              {list.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div>
                    <p className="font-medium">{t.name} {t.isActive && <span className="ml-1 rounded bg-violet-600 px-2 py-0.5 text-xs text-white">Aktif</span>}</p>
                    <p className="text-xs text-gray-500">{t.questions.length} pertanyaan</p>
                  </div>
                  <span className="space-x-3 text-sm">
                    {!t.isActive && <button onClick={() => run(() => api.put(`/templates/${t.id}/activate`))} className="text-violet-500 hover:underline">Aktifkan</button>}
                    <button onClick={() => setWizard({ editing: t })} className="text-violet-500 hover:underline">Edit</button>
                    <button onClick={() => window.confirm(`Hapus template "${t.name}"? Jurnal lama tidak terpengaruh.`) && run(() => api.delete(`/templates/${t.id}`))} className="text-red-500 hover:underline">Hapus</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}

export default Templates