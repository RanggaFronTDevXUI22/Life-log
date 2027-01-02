import { useCallback, useEffect, useState } from 'react'
import api, { getErrorMessage } from '../api/client'
import { useToast } from '../components/toastContext'
import { setMeta } from '../lib/localDb'
import { syncNow } from '../lib/sync'

const size = (b) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`)

function Backup() {
  const toast = useToast()
  const [files, setFiles] = useState([])
  const [dir, setDir] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const res = await api.get('/backups')
      setError('')
      setFiles(res.data.files)
      setDir(res.data.dir)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    let off = false
    api.get('/backups')
      .then((res) => {
        if (off) return
        setError('')
        setFiles(res.data.files)
        setDir(res.data.dir)
      })
      .catch((err) => !off && setError(getErrorMessage(err)))
      .finally(() => !off && setLoading(false))
    return () => { off = true }
  }, [])

  async function create() {
    setBusy(true)
    try {
      await api.post('/backups')
      toast('Backup dibuat')
      await load()
    } catch (err) {
      toast(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function restore(f) {
    if (!window.confirm(`Pulihkan data dari backup ini?\n\n${f.name}\n\nData saat ini akan diganti. Kondisi sekarang otomatis dibackup dulu, jadi bisa dibatalkan.`)) return
    setBusy(true)
    try {
      const res = await api.post('/backups/restore', { name: f.name })
      await setMeta('lastPull', '1970-01-01T00:00:00.000Z')
      await syncNow()
      toast(res.data.warning || 'Restore berhasil', res.data.warning ? 'error' : 'success')
      await load()
    } catch (err) {
      toast(getErrorMessage(err), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Cadangan Data</h2>
        <button onClick={create} disabled={busy} className="btn-primary disabled:opacity-50">{busy ? 'Memproses...' : '💾 Backup sekarang'}</button>
      </div>

      <p className="text-sm text-gray-500">
        Lokasi: <span className="">{dir}</span>. Dibuat otomatis sekali sehari, disimpan 30 terakhir. File tidak terenkripsi, jadi simpan salinannya di tempat yang aman.
      </p>

      {loading && <p className="text-gray-500">Memuat...</p>}
      {error && <p className="rounded bg-red-50 p-3 text-red-600">{error}</p>}
      {!loading && !error && files.length === 0 && <p className="card text-center text-gray-400">Belum ada backup.</p>}

      {files.length > 0 && (
        <div className="card divide-y p-0">
          {files.map((f) => (
            <div key={f.name} className="flex flex-wrap items-center justify-between gap-2 p-4">
              <div>
                <p className="font-medium">{new Date(f.createdAt).toLocaleString('id-ID')}</p>
                <p className="text-xs text-gray-500">{f.name} · {size(f.size)}</p>
              </div>
              <button onClick={() => restore(f)} disabled={busy} className="btn-secondary disabled:opacity-50">Restore</button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default Backup