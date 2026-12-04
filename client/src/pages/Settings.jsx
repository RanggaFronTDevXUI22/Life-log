import { Link } from 'react-router-dom'
import api from '../api/client'

const items = [
  { to: '/history', icon: '📖', title: 'Riwayat', desc: 'Baca kembali semua jurnal dan refleksi' },
  { to: '/stats', icon: '📊', title: 'Statistik', desc: 'Gambaran kebiasaan menulismu' },
  { to: '/templates', icon: '🧩', title: 'Template', desc: 'Atur pertanyaan jurnal' },
  { to: '/backup', icon: '💾', title: 'Cadangan', desc: 'Backup dan pulihkan data' },
]

function Settings() {
  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // abaikan
    }
    window.dispatchEvent(new Event('auth-expired'))
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h2 className="text-2xl font-semibold">Pengaturan</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => (
          <Link key={i.to} to={i.to} className="card block hover:ring-2 hover:ring-peach">
            <p className="text-2xl">{i.icon}</p>
            <p className="mt-1 font-semibold">{i.title}</p>
            <p className="text-sm text-gray-500">{i.desc}</p>
          </Link>
        ))}
      </div>
      <button onClick={logout} className="btn-secondary w-full sm:w-auto">Keluar</button>
    </div>
  )
}

export default Settings