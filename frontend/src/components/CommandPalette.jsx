import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CornerDownLeft, MapPin, Search } from 'lucide-react'
import { useFilters } from '../hooks/useFilters.js'

/*
 * Ctrl/Cmd+K jump palette: go to any page, or straight to a district on the Live Map.
 * Pattern from the command-menu components in the 21st.dev catalog; built here without new dependencies.
 * Props: open, onClose, pages ([{ to, label, icon }]).
 */
export default function CommandPalette({ open, onClose, pages }) {
  const navigate = useNavigate()
  const { filters } = useFilters()
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef(null)

  const items = useMemo(() => {
    const q = query.trim().toLowerCase()
    const match = (s) => !q || s.toLowerCase().includes(q)
    const districts = (filters?.districts ?? [])
      .filter(match)
      .sort()
      .map((d) => ({ key: `d-${d}`, label: d, hint: 'Show on map', icon: MapPin, to: `/map?district=${encodeURIComponent(d)}` }))
    const pageItems = pages.filter((p) => match(p.label)).map((p) => ({ key: `p-${p.to}`, label: p.label, hint: 'Page', icon: p.icon, to: p.to }))
    return [...districts, ...pageItems]
  }, [query, filters, pages])

  useEffect(() => {
    if (!open) return undefined
    const prev = document.activeElement
    inputRef.current?.focus()
    return () => prev?.focus?.({ preventScroll: true })
  }, [open])

  if (!open) return null

  const go = (item) => {
    if (!item) return
    navigate(item.to)
    setQuery('')
    setActive(0)
    onClose()
  }
  const onKeyDown = (e) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(items.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') go(items[active])
  }
  const current = Math.min(active, Math.max(0, items.length - 1))

  return (
    <div className="fixed inset-0 z-[3500] flex items-start justify-center px-4 pt-[14vh]" role="dialog" aria-modal="true" aria-label="Jump to a district or page">
      <div className="animate-fade absolute inset-0 bg-slate-900/30" onClick={onClose} aria-hidden="true" />
      <div className="rise relative w-full max-w-lg overflow-hidden rounded-2xl border border-slate-900/[0.08] bg-white shadow-lift" style={{ '--animate-rise': 'rise 0.22s var(--ease-out-soft) both' }}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-4">
          <Search size={18} className="shrink-0 text-slate-400" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="District or page"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={items[current] ? `palette-${items[current].key}` : undefined}
            className="h-13 w-full bg-transparent py-4 text-base text-slate-900 outline-none placeholder:text-slate-400"
          />
          <kbd className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" className="max-h-80 overflow-y-auto p-2">
          {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-slate-500">No district or page matches “{query}”</li>}
          {items.map((it, i) => {
            const Icon = it.icon
            const on = i === current
            return (
              <li
                key={it.key}
                id={`palette-${it.key}`}
                role="option"
                aria-selected={on}
                onMouseMove={() => setActive(i)}
                onClick={() => go(it)}
                className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors duration-100 ${on ? 'bg-slate-100 text-slate-900' : 'text-slate-700'}`}
              >
                <Icon size={16} className={on ? 'text-accent-700' : 'text-slate-400'} aria-hidden="true" />
                <span className="flex-1 font-medium">{it.label}</span>
                <span className="text-xs text-slate-400">{it.hint}</span>
                {on && <CornerDownLeft size={14} className="text-slate-400" aria-hidden="true" />}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
