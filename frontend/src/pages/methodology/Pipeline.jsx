import { ChevronDown } from 'lucide-react'
import { getOverview } from '../../api/client.js'
import { useApi } from '../../hooks/useApi.js'
import { formatNumber } from '../../utils/format.js'

/**
 * Five-step pipeline, the same steps as the Overview. Each step shows one plain sentence, its live count from
 * /api/overview, and an honest status. Technical detail sits behind "How" so the overview stays scannable.
 * status: working (end to end) | rules (simple rules, to be upgraded).
 */
const STEPS = [
  {
    img: '/atlas/stages/collect.webp',
    title: 'Collect',
    does: 'Crime news is gathered daily from Telangana outlets and news searches.',
    count: (k) => k.news_incidents,
    unit: 'crime reports',
    status: 'working',
    how: 'RSS feeds from local outlets, Google News crime searches and GDELT. Links and headlines already seen are skipped on arrival. Official NCRB district tables are loaded separately and never mixed with news counts.',
  },
  {
    img: '/atlas/stages/verify.webp',
    title: 'Extract',
    does: 'A language model reads each article: is it a crime, what type, where and when.',
    count: (k) => k.news_incidents,
    unit: 'articles read',
    status: 'working',
    how: 'Every extracted field keeps a quote that appears word for word in the article. Records whose quote is not found in the source are rejected, and stories that are not crimes are excluded.',
    hideCount: true,
  },
  {
    img: '/atlas/stages/place.webp',
    title: 'Place',
    does: 'Place names are matched to a Telangana gazetteer.',
    count: (k) => k.geolocated,
    unit: 'reports on the map',
    status: 'working',
    how: 'An exact dot when the article names a locality; otherwise a ring at the police unit or district. A district-level report is never drawn as an exact spot.',
  },
  {
    img: '/atlas/stages/merge.webp',
    title: 'Merge and score',
    does: 'Stories about the same event become one incident, rated confirmed, likely or unverified.',
    count: (k) => k.clusters,
    unit: 'distinct events',
    status: 'rules',
    how: 'Two reports merge when category, date (within 2 days), place and wording agree. The score adds or subtracts points for outlet, corroboration, police action and hedging words, and every point is shown as a reason (decision 0008).',
  },
  {
    img: '/atlas/stages/alert.webp',
    title: 'Alert',
    does: 'Districts are flagged when weekly reports jump far above their usual level.',
    count: (k) => k.active_alerts,
    unit: 'active alerts',
    status: 'working',
    how: 'News alerts compare the last 7 days with a district’s usual week. Official alerts flag yearly surges in NCRB counts. Alerts are leads for review, not predictions.',
  },
]

const STATUS = {
  working: { label: 'Working', cls: 'bg-ok-50 text-ok-700 ring-ok-600/20' },
  rules: { label: 'Simple rules', cls: 'bg-warn-50 text-warn-700 ring-warn-600/20' },
}

export default function Pipeline() {
  const { data } = useApi((signal) => getOverview(signal), [])
  const k = data?.kpis ?? {}
  return (
    <ol className="grid grid-cols-1 gap-px overflow-hidden rounded-xl bg-slate-100 sm:grid-cols-2 lg:grid-cols-5">
      {STEPS.map((s, i) => {
        const st = STATUS[s.status]
        const value = s.count(k)
        return (
          <li key={s.title} className="flex flex-col bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl bg-slate-50">
                <img src={s.img} alt="" width="48" height="48" loading="lazy" className="h-full w-full scale-[1.3] object-cover mix-blend-multiply" />
              </span>
              <span className="text-xs font-medium text-slate-400 tabular-nums">Step {i + 1}</span>
            </div>
            <h3 className="mt-4 flex flex-wrap items-center gap-2 text-base font-semibold text-slate-900">
              {s.title}
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${st.cls}`}>{st.label}</span>
            </h3>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600">{s.does}</p>
            {!s.hideCount && typeof value === 'number' && (
              <p className="mt-3 text-sm text-slate-500">
                <span className="font-display text-xl font-semibold text-slate-900">{formatNumber(value)}</span> {s.unit}
              </p>
            )}
            <details className="group mt-3 border-t border-slate-100 pt-3">
              <summary className="flex cursor-pointer list-none items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800 [&::-webkit-details-marker]:hidden">
                How
                <ChevronDown size={14} className="transition-transform duration-200 group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{s.how}</p>
            </details>
          </li>
        )
      })}
    </ol>
  )
}
