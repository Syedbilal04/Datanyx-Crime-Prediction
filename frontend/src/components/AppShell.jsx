import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { BookOpen, ChartLine, CirclePlay, FlaskConical, LayoutDashboard, Map, Menu, Search, Siren, X } from 'lucide-react'
import { useApi } from '../hooks/useApi.js'
import { getHealth } from '../api/client.js'
import { formatDate, formatDateTime, formatNumber, formatRelative } from '../utils/format.js'
import BrandMark from './BrandMark.jsx'
import CommandPalette from './CommandPalette.jsx'
import ErrorBoundary from './ErrorBoundary.jsx'

/** Grouped by the job a visitor is doing: watch what is happening, analyse it, check why to trust it. */
const NAV_GROUPS = [
  {
    title: 'Monitor',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/map', label: 'Live Map', icon: Map },
      { to: '/alerts', label: 'Alerts', icon: Siren },
    ],
  },
  {
    title: 'Analyse',
    items: [
      { to: '/trends', label: 'Trends', icon: ChartLine },
      { to: '/model', label: 'Model Lab', icon: FlaskConical },
    ],
  },
  {
    title: 'Trust',
    items: [
      { to: '/methodology', label: 'Methodology', icon: BookOpen },
      { to: '/demo', label: 'Demo video', icon: CirclePlay },
    ],
  },
]
const NAV = NAV_GROUPS.flatMap((g) => g.items)

function Brand() {
  return (
    <NavLink to="/" className="group flex items-center gap-3 rounded-xl" aria-label="Telangana Crime Early-Warning, home">
      <BrandMark className="h-10 w-10 shrink-0 transition-transform duration-300 group-hover:-rotate-6" />
      <div className="leading-tight">
        <p className="font-display text-[0.95rem] font-semibold tracking-tight text-slate-900">Telangana</p>
        <p className="text-xs font-medium text-slate-500">Crime Early-Warning</p>
      </div>
    </NavLink>
  )
}

function NavList({ onNavigate }) {
  return (
    <nav aria-label="Main" className="flex flex-col gap-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <p className="mb-1.5 px-3 text-xs font-medium text-slate-400">{group.title}</p>
          <ul className="flex flex-col gap-0.5">
            {group.items.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-[background-color,color,box-shadow] duration-200 ${
                      isActive
                        ? 'bg-white text-slate-900 shadow-card ring-1 ring-slate-900/[0.07]'
                        : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon
                        size={18}
                        aria-hidden="true"
                        className={isActive ? 'text-accent-700' : 'text-slate-400 transition-colors group-hover:text-slate-700'}
                      />
                      {label}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  )
}

/** Status dot. A soft ring pulses only while the data service reports fresh data. */
function LiveDot({ live }) {
  const tone = live === true ? 'text-ok-600' : live === false ? 'text-danger-600' : 'text-slate-300'
  return (
    <span className={`relative inline-flex h-2 w-2 shrink-0 ${tone} ${live === true ? 'live-ping' : ''}`} aria-hidden="true">
      <span className="relative h-2 w-2 rounded-full bg-current" />
    </span>
  )
}

/**
 * Application frame: grouped left sidebar on atlas paper (drawer below 768 px), slim top bar with page title and
 * "Last ingested <relative> · N new today" from /api/health (falls back to built_at), and the routed page in <Outlet />.
 * Use as the layout route element in App.jsx. No props.
 */
export default function AppShell() {
  const [open, setOpen] = useState(false)
  const [palette, setPalette] = useState(false)
  const { pathname } = useLocation()
  const { data: health, error } = useApi((signal) => getHealth(signal), [])
  const current = NAV.find((n) => (n.end ? pathname === n.to : pathname.startsWith(n.to))) ?? NAV[0]

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  // Ctrl/Cmd+K opens the jump palette from anywhere.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette((v) => !v)
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    document.title = `${current.label} · Telangana Crime Early-Warning`
  }, [current.label])

  const ingested = health?.last_ingested_at
  const newToday = health?.new_today
  const status = ingested
    ? {
        text: `Last ingested ${formatRelative(ingested)}${newToday !== null && newToday !== undefined ? ` · ${formatNumber(newToday)} new today` : ''}`,
        short: `Ingested ${formatRelative(ingested)}`,
        live: true,
      }
    : health?.built_at
      ? { text: `Data updated ${formatDateTime(health.built_at)}`, short: `Updated ${formatDate(health.built_at)}`, live: true }
      : error
        ? { text: 'Data service offline', short: 'Offline', live: false }
        : { text: 'Checking data…', short: 'Checking…', live: null }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[4000] focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="atlas-paper fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/80 px-4 py-5 md:flex">
        <div className="px-1 pb-7">
          <Brand />
        </div>
        <NavList />
        <div className="mt-auto rounded-xl border border-slate-200/80 bg-white/75 p-3 backdrop-blur">
          <p className="flex items-center gap-2 text-xs font-medium text-slate-700" aria-live="polite">
            <LiveDot live={status.live} />
            {status.text}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-500">Decision support only. A news report is not proof of a crime.</p>
        </div>
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-[3000] md:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div className="animate-fade absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div className="atlas-paper animate-drawer absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col px-4 py-5 shadow-xl">
            <div className="flex items-center justify-between px-1 pb-6">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-white"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>
            <NavList onNavigate={() => setOpen(false)} />
            <p className="mt-auto flex items-center gap-2 px-1 text-xs font-medium text-slate-600">
              <LiveDot live={status.live} />
              {status.text}
            </p>
          </div>
        </div>
      )}

      <div className="md:pl-64">
        <header className="sticky top-0 z-[1500] flex h-14 items-center gap-3 border-b border-slate-200/70 bg-slate-50/80 px-4 backdrop-blur-md sm:px-6 lg:px-10">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
            aria-expanded={open}
            className="-ml-1.5 rounded-lg p-1.5 text-slate-600 hover:bg-white md:hidden"
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <BrandMark className="h-7 w-7 shrink-0 md:hidden" />
          <p className="min-w-0 flex-1 truncate font-display text-[0.95rem] font-semibold text-slate-900">
            <span className="hidden text-slate-400 sm:inline">
              Telangana Crime Early-Warning <span className="px-1 text-slate-300">/</span>{' '}
            </span>
            {current.label}
          </p>
          <button
            type="button"
            onClick={() => setPalette(true)}
            className="hidden shrink-0 items-center gap-2 rounded-[10px] border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-700 sm:flex"
          >
            <Search size={15} aria-hidden="true" />
            Jump to district
            <kbd className="ml-3 rounded border border-slate-200 px-1.5 text-[11px] font-medium text-slate-400">Ctrl K</kbd>
          </button>
          <p
            className="flex shrink-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 md:hidden"
            aria-live="polite"
          >
            <LiveDot live={status.live} />
            <span>{status.short}</span>
          </p>
        </header>

        <main id="main" key={pathname} className="animate-fade mx-auto w-full max-w-[84rem] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          <ErrorBoundary resetKey={pathname}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
      <CommandPalette open={palette} onClose={() => setPalette(false)} pages={NAV} />
    </div>
  )
}
