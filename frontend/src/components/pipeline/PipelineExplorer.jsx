import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { formatNumber } from '../../utils/format.js'
import { STEPS, usePipelineData } from './steps.js'
import StepPanel from './StepPanel.jsx'

/**
 * Overview "From headline to alert": a step rail with one large panel per step.
 * Hover, click or arrow keys pick a step (an ARIA tablist); the panel follows one real report through it.
 * Pattern from feature-stepper components in the 21st.dev catalog, built in our own style.
 */
export default function PipelineExplorer() {
  const data = usePipelineData()
  const [active, setActive] = useState(0)
  const tabs = useRef([])
  const step = STEPS[active]

  const onKey = (e) => {
    const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const next = (active + dir + STEPS.length) % STEPS.length
    setActive(next)
    tabs.current[next]?.focus()
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-900/[0.08] bg-white shadow-card">
      {/* Step rail */}
      <div role="tablist" aria-label="Pipeline steps" onKeyDown={onKey} className="relative grid grid-flow-col auto-cols-[minmax(9.5rem,1fr)] overflow-x-auto border-b border-slate-100">
        {STEPS.map((s, i) => {
          const on = i === active
          const v = s.metric?.(data.kpis)
          return (
            <button
              key={s.key}
              ref={(el) => (tabs.current[i] = el)}
              type="button"
              role="tab"
              id={`step-tab-${s.key}`}
              aria-selected={on}
              aria-controls="step-panel"
              tabIndex={on ? 0 : -1}
              onClick={() => setActive(i)}
              onMouseEnter={() => setActive(i)}
              className={`group relative px-5 pb-4 pt-5 text-left transition-colors duration-200 ${on ? 'bg-white' : 'bg-slate-50/70 hover:bg-white'}`}
            >
              <span className="flex items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition-colors duration-200 ${
                    on ? 'bg-slate-900 text-white' : i < active ? 'bg-accent-100 text-accent-800' : 'bg-white text-slate-500 ring-1 ring-slate-200'
                  }`}
                >
                  {i + 1}
                </span>
                <span className={`text-sm font-semibold ${on ? 'text-slate-900' : 'text-slate-600'}`}>{s.title}</span>
              </span>
              <span className="mt-2 block h-5 text-xs text-slate-500">
                {typeof v === 'number' ? (
                  <>
                    <span className="font-medium text-slate-700 tabular-nums">{formatNumber(v)}</span> {s.short}
                  </>
                ) : (
                  s.lead
                )}
              </span>
              <span
                className={`absolute inset-x-0 bottom-0 h-[2px] origin-left bg-accent-700 transition-transform duration-300 ${on ? 'scale-x-100' : 'scale-x-0'}`}
                aria-hidden="true"
              />
            </button>
          )
        })}
      </div>

      {/* Panel for the selected step */}
      <div
        id="step-panel"
        role="tabpanel"
        aria-labelledby={`step-tab-${step.key}`}
        key={step.key}
        className="animate-fade grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10"
      >
        <StepPanel index={active} data={data} />
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-6 py-3.5 sm:px-8">
        <p className="text-xs text-slate-500">Hover, tap or use the arrow keys to move between steps</p>
        <Link to="/methodology" className="inline-flex items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800">
          Full methodology
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
