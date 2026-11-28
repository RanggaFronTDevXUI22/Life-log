import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import api from '../api/client'
import SyncBadge from '../components/SyncBadge';
import { startSync } from '../lib/sync';


const menus = [
  { to: '/dashboard', label: 'Beranda', icon: '🏡' },
  { to: '/', label: 'Hari Ini', icon: '✍️' },
  { to: '/calendar', label: 'Kalender', icon: '📅' },
  { to: '/history', label: 'Riwayat', icon: '📖' },
  { to: '/reflections', label: 'Refleksi', icon: '🔭' },
  { to: '/stats', label: 'Statistik', icon: '📊' },
  { to: '/templates', label: 'Template', icon: '🧩' },
  { to: '/backup', label: 'Cadangan', icon: '💾' },
]

function MainLayout() {
  const [open, setOpen] = useState(false)

  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('theme')
      if (saved) return saved === 'dark'
    } catch {
      // abaikan
    }
    return true
  })
  
  useEffect(() => { startSync() }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem('theme', dark ? 'dark' : 'light')
    } catch {
      // abaikan
    }
  }, [dark])

  function toggleTheme() {
    const next = !dark
    const apply = () => {
      document.documentElement.classList.toggle('dark', next)
      setDark(next)
    }

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!document.startViewTransition || reduce) {
      apply()
      return
    }

    const transition = document.startViewTransition(apply)
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] },
        {
          duration: 700,
          easing: 'ease-in-out',
          pseudoElement: '::view-transition-new(root)',
        }
      )
    })
  }

  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // abaikan
    }
    window.dispatchEvent(new Event('auth-expired'))
  }

  const linkClass = ({ isActive }) =>
    `flex items-center gap-3 rounded-lg px-4 py-2 text-sm font-medium ${
      isActive ? 'bg-violet-600 text-white' : 'text-gray-700 hover:bg-gray-100'
    }`

  return (
    <div className="min-h-screen bg-gray-50 md:flex">
      {/* Latar gelap saat menu terbuka (HP) */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Sidebar: laci di HP, tetap di layar lebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 transform overflow-y-auto border-r bg-white p-4 transition-transform md:static md:w-60 md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <h1 className="mb-6 text-2xl font-bold text-violet-600">LifeLog</h1>
        <nav className="space-y-1">
          {menus.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.to === '/'}
              className={linkClass}
              onClick={() => setOpen(false)}
            >
              <span className="text-base">{m.icon}</span>
              <span>{m.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-white px-4 py-3 md:px-6">
          <button
            className="rounded border px-3 py-1 text-lg leading-none md:hidden"
            onClick={() => setOpen(true)}
            aria-label="Buka menu"
          >
            ☰
          </button>
          <span className="font-semibold text-violet-600 md:hidden">LifeLog</span>
          <span className="hidden text-sm text-gray-500 md:inline">
            Personal Finance Manager
          </span>
          <SyncBadge />
          <button
            onClick={toggleTheme}
            className="rounded border px-3 py-1 text-sm"
            aria-label="Ganti tema"
          >
            {dark ? '☀️' : '🌙'}
          </button>
          <button onClick={logout} className="rounded border px-3 py-1 text-sm">
            Keluar
          </button>
        </header>
        <main className="p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default MainLayout