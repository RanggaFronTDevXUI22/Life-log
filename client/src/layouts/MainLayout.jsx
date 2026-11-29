import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import api from '../api/client'
import SyncBadge from '../components/SyncBadge'
import { startSync } from '../lib/sync'

const menus = [
  { to: '/dashboard', label: 'DASHBOARD', code: '01', icon: '⚡' },
  { to: '/', label: 'HARI INI', code: '02', icon: '🖋️' },
  { to: '/calendar', label: 'KALENDER', code: '03', icon: '📅' },
  { to: '/history', label: 'RIWAYAT', code: '04', icon: '💾' },
  { to: '/reflections', label: 'REFLEKSI', code: '05', icon: '🔮' },
  { to: '/stats', label: 'TELEMETRI', code: '06', icon: '📊' },
  { to: '/templates', label: 'PROTOKOL', code: '07', icon: '🧬' },
  { to: '/backup', label: 'ARCHIVE', code: '08', icon: '🛡️' },
]

function MainLayout() {
  const [open, setOpen] = useState(false)
  const location = useLocation()

  useEffect(() => {
    startSync()
  }, [])

  async function logout() {
    try {
      await api.post('/auth/logout')
    } catch {
      // abaikan
    }
    window.dispatchEvent(new Event('auth-expired'))
  }

  const currentMenu = menus.find((m) =>
    m.to === '/' ? location.pathname === '/' : location.pathname.startsWith(m.to)
  )

  const linkClass = ({ isActive }) =>
    `group relative flex items-center gap-3 px-3.5 py-2.5 text-xs font-semibold tracking-wider transition-all uppercase ${
      isActive
        ? 'text-[#00f0ff] bg-cyan-950/40 border-l-2 border-[#00f0ff] shadow-[inset_0_0_12px_rgba(0,240,255,0.2)]'
        : 'text-gray-400 hover:text-white hover:bg-white/5 border-l-2 border-transparent'
    }`

  return (
    <div className="cyber-bg min-h-screen text-slate-100 flex flex-col md:flex-row relative">
      {/* Scanline overlay for subtle retro cyberpunk vibe */}
      <div className="scanline fixed inset-0 z-50 pointer-events-none opacity-40" />

      {/* Backdrop overlay on mobile when sidebar is open */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm md:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* SIDEBAR */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#090c15]/95 border-r border-cyan-500/20 backdrop-blur-xl flex flex-col transition-transform duration-300 md:static md:w-60 md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand / Logo */}
        <div className="p-5 border-b border-cyan-500/20 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 bg-[#ff0055] shadow-[0_0_8px_#ff0055] inline-block animate-pulse"></span>
              <h1 className="text-xl font-black tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#00f0ff] via-[#ff0055] to-[#fcee0a]">
                LIFELOG
              </h1>
            </div>
            <p className="text-[10px] tracking-widest text-cyan-400/60 uppercase font-mono mt-0.5">
              NEURAL_LOG // V2.0
            </p>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="md:hidden text-cyan-400 hover:text-white p-1"
          >
            ✕
          </button>
        </div>

        {/* System Status Pill */}
        <div className="px-5 py-3 border-b border-cyan-500/10 bg-cyan-950/20">
          <div className="flex items-center justify-between text-[10px] text-cyan-400/70 font-mono">
            <span>SYS_STATUS:</span>
            <span className="text-[#00f0ff] font-bold flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00f0ff] inline-block"></span>
              ONLINE
            </span>
          </div>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 py-4 space-y-1 overflow-y-auto px-2">
          {menus.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.to === '/'}
              className={linkClass}
              onClick={() => setOpen(false)}
            >
              <span className="text-base">{m.icon}</span>
              <span className="flex-1 font-mono tracking-wider">{m.label}</span>
              <span className="text-[10px] opacity-40 font-mono">[{m.code}]</span>
            </NavLink>
          ))}
        </nav>

        {/* Bottom system footer */}
        <div className="p-4 border-t border-cyan-500/20 bg-black/40">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 text-xs font-semibold py-2 px-3 border border-red-500/40 text-red-400 bg-red-950/20 hover:bg-red-500/20 hover:border-red-400 hover:text-white transition-all uppercase tracking-wider"
          >
            <span>⏻</span> TERMINATE SESSION
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <div className="min-w-0 flex-1 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 h-16 flex items-center justify-between border-b border-cyan-500/20 bg-[#090c15]/85 px-4 md:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              className="p-2 border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/20 md:hidden flex items-center justify-center"
              onClick={() => setOpen(true)}
              aria-label="Buka menu"
            >
              ☰
            </button>
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-cyan-400/50 hidden sm:inline">LOC:</span>
              <span className="text-sm font-bold tracking-wider text-[#00f0ff] uppercase font-mono">
                {currentMenu ? currentMenu.label : 'SYSTEM'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 md:gap-5">
            {/* Sync Badge Component */}
            <div className="border border-cyan-500/20 bg-black/40 px-3 py-1 text-xs">
              <SyncBadge />
            </div>

            <button
              onClick={logout}
              className="hidden md:flex items-center gap-1.5 text-xs font-mono text-red-400 border border-red-500/30 px-3 py-1.5 bg-red-950/20 hover:bg-red-500/20 hover:border-red-400 transition-all uppercase"
            >
              <span>DISCONNECT</span>
            </button>
          </div>
        </header>

        {/* Page Content Body */}
        <main className="p-4 md:p-8 flex-1 max-w-5xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default MainLayout