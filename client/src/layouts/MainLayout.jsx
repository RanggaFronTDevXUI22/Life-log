import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import api from '../api/client'
import SyncBadge from '../components/SyncBadge'
import { startSync } from '../lib/sync'

const MORE = ['/settings', '/history', '/stats', '/templates', '/backup']

const menus = [
  { to: '/dashboard', label: 'Beranda', icon: '🏡', match: (p) => p === '/dashboard' },
  { to: '/', label: 'Jurnal', icon: '✍️', match: (p) => p === '/' },
    { to: '/todo', label: 'To-do', icon: '✅', match: (p) => p.startsWith('/todo') },
  { to: '/reflections', label: 'Refleksi', icon: '🔭', match: (p) => p.startsWith('/reflections') },
  { to: '/calendar', label: 'Kalender', icon: '📅', match: (p) => p.startsWith('/calendar') },
  { to: '/settings', label: 'Pengaturan', icon: '⚙️', match: (p) => MORE.some((x) => p.startsWith(x)) },
]

function MainLayout() {
  const { pathname } = useLocation()

  const [dark, setDark] = useState(() => {
    try {
      const saved = localStorage.getItem('theme')
      if (saved) return saved === 'dark'
    } catch {
      // abaikan
    }
    return false
  })

  useEffect(() => {
    startSync()
  }, [])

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
    if (!document.startViewTransition || reduce) return apply()
    document.startViewTransition(apply).ready.then(() => {
      document.documentElement.animate(
        { clipPath: ['inset(0 0 100% 0)', 'inset(0 0 0 0)'] },
        { duration: 600, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' }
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

  return (
    <div className="min-h-screen bg-gray-50 text-ink md:flex">
      {/* Sidebar (laptop) */}
      <aside className="hidden w-60 shrink-0 flex-col border-r bg-white p-5 md:sticky md:top-0 md:flex md:h-screen">
        <h1 className="text-2xl font-bold text-brown">LifeLog</h1>
        <p className="mb-6 text-xs text-gray-500">Ruang pribadi untuk mengingat dan memahami perjalananmu.</p>
        <nav className="flex-1 space-y-1">
          {menus.map((m) => (
            <Link
              key={m.to}
              to={m.to}
              className={`flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                m.match(pathname) ? 'bg-peach text-ink' : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              <span className="text-base">{m.icon}</span>
              {m.label}
            </Link>
          ))}
        </nav>
        <button onClick={logout} className="btn-secondary w-full">Keluar</button>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b bg-white/90 px-4 py-3 backdrop-blur md:px-8">
          <span className="font-serif text-lg font-bold text-brown md:hidden">LifeLog</span>
          <div className="ml-auto flex items-center gap-3">
            <SyncBadge />
            <button onClick={toggleTheme} className="rounded-xl border px-3 py-1 text-sm" aria-label="Ganti tema">
              {dark ? '☀️' : '🌙'}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl p-4 pb-28 md:p-8 md:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Bottom navigation (HP) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-white/95 px-2 pt-2 backdrop-blur md:hidden"
        style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {menus.map((m) => (
          <Link
            key={m.to}
            to={m.to}
            className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium ${
              m.match(pathname) ? 'bg-peach/50 text-ink' : 'text-gray-500'
            }`}
          >
            <span className="text-xl leading-none">{m.icon}</span>
            {m.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}

export default MainLayout