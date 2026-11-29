import StepPanel from '../../components/pipeline/StepPanel.jsx'
import { STEPS, usePipelineData } from '../../components/pipeline/steps.js'

/**
 * Methodology walkthrough: every step in its own section along a numbered rail, all details visible,
 * each illustrated with the same real report the Overview explorer uses.
 */
export default function Pipeline() {
  const data = usePipelineData()
  return (
    <ol className="relative space-y-6">
      {STEPS.map((s, i) => (
        <li key={s.key} className="relative grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4 sm:gap-6">
          <div className="relative flex justify-center">
            <span className="relative z-10 mt-7 flex h-10 w-10 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white tabular-nums">
              {i + 1}
            </span>
            {i < STEPS.length - 1 && <span className="absolute bottom-[-1.5rem] top-7 w-px bg-slate-200" aria-hidden="true" />}
          </div>
          <section
            aria-label={`Step ${i + 1}: ${s.title}`}
            className="grid grid-cols-1 gap-8 rounded-2xl border border-slate-900/[0.08] bg-white p-6 shadow-card sm:p-8 lg:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,1fr)] lg:gap-10"
          >
            <StepPanel index={i} data={data} />
          </section>
        </li>
      ))}
    </ol>
  )
}
