import { useEffect, useState } from 'react'
import { getErrorMessage } from '../api/client'
import { CATS, WEEKDAYS, listTemplates, createTemplate, updateTemplate, saveActivities, removeTemplate } from '../lib/routine'

function TemplateCard({ t, onChanged }) {
  const [prevT, setPrevT] = useState(t)
  const [acts, setActs] = useState(t.activities)
  const [dirty, setDirty] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  if (prevT !== t) {
    setPrevT(t)
    setActs(t.activities)
    setDirty(false)
  }

  const edit = (next) => { setActs(next); setDirty(true); setMsg('') }
  const set = (i, patch) => edit(acts.map((a, k) => (k === i ? { ...a, ...patch } : a)))
  const add = () => edit([...acts, { title: '', startTime: '', category: 'personal' }])
  const del = (i) => edit(acts.filter((_, k) => k !== i))
  const move = (i, d) => {
    const j = i + d
    if (j < 0 || j >= acts.length) return
    const n = [...acts]; [n[i], n[j]] = [n[j], n[i]]; edit(n)
  }

  async function save() {
    setBusy(true); setErr(''); setMsg('')
    try {
      const clean = acts.filter((a) => a.title.trim())
      await saveActivities(t.id, clean.map((a) => ({ ...a, startTime: a.startTime || null })))
      setDirty(false); setMsg('Tersimpan'); onChanged()
    } catch (e) { setErr(getErrorMessage(e)) } finally { setBusy(false) }
  }

  async function rename(name) {
    try { await updateTemplate(t.id, { name, weekday: t.weekday }); onChanged() } catch (e) { setErr(getErrorMessage(e)) }
  }

  async function remove() {
    if (!window.confirm(`Hapus template "${t.name}"?`)) return
    try { await removeTemplate(t.id); onChanged() } catch (e) { setErr(getErrorMessage(e)) }
  }

  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          defaultValue={t.name}
          onBlur={(e) => e.target.value !== t.name && rename(e.target.value)}
          className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none"
        />
        {t.kind === 'special' && (
          <button onClick={remove} className="text-xs text-red-600 underline">Hapus</button>
        )}
      </div>

      {acts.length === 0 && <p className="text-sm text-gray-500">Belum ada aktivitas.</p>}

      <ul className="space-y-2">
        {acts.map((a, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 rounded-xl border p-2">
            <input type="time" value={a.startTime || ''} onChange={(e) => set(i, { startTime: e.target.value })} className="input w-28" />
            <input value={a.title} onChange={(e) => set(i, { title: e.target.value })} placeholder="Nama aktivitas" className="input min-w-0 flex-1" />
            <select value={a.category} onChange={(e) => set(i, { category: e.target.value })} className="input">
              {CATS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <div className="flex gap-1">
              <button onClick={() => move(i, -1)} className="btn-secondary px-2">↑</button>
              <button onClick={() => move(i, 1)} className="btn-secondary px-2">↓</button>
              <button onClick={() => del(i)} className="btn-secondary px-2 text-red-600">✕</button>
            </div>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <button onClick={add} className="btn-secondary">+ Aktivitas</button>
        <div className="flex items-center gap-2 text-xs">
          {err && <span className="text-red-600">{err}</span>}
          {msg && !dirty && <span className="text-gray-500">{msg}</span>}
          <button onClick={save} disabled={!dirty || busy} className="btn-primary disabled:opacity-40">
            {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Routine() {
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [wd, setWd] = useState(6)

  async function load() {
    try {
      const data = await listTemplates()
      setError('')
      setList(data)
    } catch (e) { setError(getErrorMessage(e)) }
  }
  useEffect(() => {
    let off = false
    listTemplates()
      .then((data) => { if (!off) { setError(''); setList(data) } })
      .catch((e) => !off && setError(getErrorMessage(e)))
    return () => { off = true }
  }, [])

  async function addSpecial() {
    const name = window.prompt('Nama template hari khusus (mis. Libur Nasional):')
    if (!name?.trim()) return
    try { await createTemplate({ kind: 'special', name: name.trim(), weekday: wd }); load() } catch (e) { setError(getErrorMessage(e)) }
  }

  if (error) return <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>
  if (!list) return <p className="text-gray-500">Memuat...</p>

  const base = list.find((t) => t.kind === 'base')
  const specials = list.filter((t) => t.kind === 'special')

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-serif text-2xl font-bold text-brown">Rutinitas</h2>
        <p className="text-sm text-gray-500">Rutinitas dasar berlaku setiap hari. Hari khusus menambah atau mengganti aktivitas.</p>
      </div>

      {base && <TemplateCard t={base} onChanged={load} />}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Hari khusus</h3>
          <div className="flex items-center gap-2">
            <select value={wd} onChange={(e) => setWd(Number(e.target.value))} className="input">
              {WEEKDAYS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}
            </select>
            <button onClick={addSpecial} className="btn-primary">+ Hari khusus</button>
          </div>
        </div>
        {specials.length === 0 && <p className="card text-sm text-gray-500">Belum ada hari khusus.</p>}
        {specials.map((t) => <TemplateCard key={t.id} t={t} onChanged={load} />)}
      </div>
    </div>
  )
}

export default Routine