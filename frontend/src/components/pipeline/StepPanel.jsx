import { formatNumber } from '../../utils/format.js'
import { STATUS, STEPS } from './steps.js'
import StepExample from './StepExample.jsx'

/**
 * One pipeline step with room to breathe: illustration, plain explanation with its live count and how it works,
 * and the real report at this step. Shared by the Overview explorer and the Methodology walkthrough.
 * Props: index (0-4), data (from usePipelineData), as (heading tag, default "h3").
 */
export default function StepPanel({ index, data, as: Heading = 'h3' }) {
  const step = STEPS[index]
  const st = STATUS[step.status]
  const value = step.metric?.(data.kpis)
  return (
    <>
        <div className="mx-auto w-40 lg:mx-0 lg:w-full">
          <div className="aspect-square overflow-hidden rounded-2xl bg-slate-50">
            <img src={step.img} alt="" width="208" height="208" className="h-full w-full scale-[1.15] object-cover mix-blend-multiply" />
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-sm text-slate-500 tabular-nums">Step {index + 1} of {STEPS.length}</p>
          <Heading className="mt-1 flex flex-wrap items-center gap-2 text-2xl font-semibold text-slate-900">
            {step.title}
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${st.cls}`}>{st.label}</span>
          </Heading>
          <p className="mt-3 max-w-[46ch] text-base leading-relaxed text-slate-700">{step.does}</p>
          {typeof value === 'number' && (
            <p className="mt-5 flex items-baseline gap-2">
              <span className="font-display text-4xl font-semibold leading-none text-slate-900">{formatNumber(value)}</span>
              <span className="text-sm text-slate-500">{step.unit}</span>
            </p>
          )}
          <p className="mt-5 max-w-[52ch] text-sm leading-relaxed text-slate-500">{step.how}</p>
        </div>

        <div className="min-w-0">
          <div className="h-full rounded-xl border border-slate-900/[0.07] bg-slate-50/60 p-5">
            <p className="text-sm font-medium text-slate-900">{step.key === 'alert' ? 'This week’s top alert' : 'A real report at this step'}</p>
            <div className="mt-3">
              <StepExample step={step.key} data={data} />
            </div>
          </div>
        </div>
    </>
  )
}
