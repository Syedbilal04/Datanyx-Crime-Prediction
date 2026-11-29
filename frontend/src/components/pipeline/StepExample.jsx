import { formatDate, formatNumber, formatPeriod, formatRelative } from '../../utils/format.js'
import ReliabilityBadge from '../ReliabilityBadge.jsx'

function Row({ label, children }) {
  if (!children) return null
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-900">{children}</dd>
    </div>
  )
}

const REASON = /^(.*?)\s*\(([+\-−]\s?\d+)\)\s*$/

/** What one real report looks like at this step. */
export default function StepExample({ step, data }) {
  const { incident: i, alert: a } = data
  if (step === 'alert') {
    if (!a) return <p className="text-sm text-slate-500">No alert this week</p>
    const news = a.kind === 'news_volume'
    return (
      <dl className="divide-y divide-slate-100">
        <Row label="District">{a.scope_name}</Row>
        <Row label="This week">{news ? `${formatNumber(a.value)} reports` : a.crime_label}</Row>
        <Row label="Usual">{news ? `about ${formatNumber(a.baseline, 1)} a week` : null}</Row>
        <Row label="Period">{formatPeriod(a.period)}</Row>
        <Row label="Severity">
          <span className={`font-medium ${a.severity === 'high' ? 'text-danger-700' : 'text-warn-700'}`}>{a.severity === 'high' ? 'High' : 'Medium'}</span>
        </Row>
      </dl>
    )
  }
  if (!i) return <p className="text-sm text-slate-500">Loading a recent report…</p>
  const place = [i.locality || i.place_name, i.district].filter((v, n, arr) => v && arr.indexOf(v) === n).join(', ')
  if (step === 'collect') {
    return (
      <div>
        <p className="text-sm font-medium leading-snug text-slate-900">{i.title}</p>
        <dl className="mt-2 divide-y divide-slate-100">
          <Row label="Arrived">{formatRelative(i.occurred_at)}</Row>
          <Row label="Via">{i.publisher}</Row>
        </dl>
      </div>
    )
  }
  if (step === 'extract') {
    return (
      <div>
        <dl className="divide-y divide-slate-100">
          <Row label="What">{i.crime_category}</Row>
          <Row label="Where">{place}</Row>
          <Row label="When">{i.incident_date ? formatDate(i.incident_date) : null}</Row>
        </dl>
        {i.evidence_quote && (
          <p className="mt-3 rounded-lg bg-accent-50/70 px-3 py-2 text-sm text-slate-800 ring-1 ring-inset ring-accent-200/70">
            “{i.evidence_quote}”<span className="mt-0.5 block text-xs text-slate-500">Quoted word for word from the article</span>
          </p>
        )}
      </div>
    )
  }
  if (step === 'place') {
    const exact = i.geo_precision === 'locality'
    return (
      <dl className="divide-y divide-slate-100">
        <Row label="Place">{place}</Row>
        <Row label="Police">{i.police_unit}</Row>
        <Row label="On map">
          <span className="inline-flex items-center gap-2">
            <span className={`h-2.5 w-2.5 rounded-full ${exact ? 'bg-accent-700' : 'border-2 border-dashed border-slate-400'}`} aria-hidden="true" />
            {exact ? 'Exact dot at the locality' : 'Ring at the area, not an exact spot'}
          </span>
        </Row>
      </dl>
    )
  }
  // merge
  const reasons = (i.reliability_reasons ?? []).slice(0, 3)
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <ReliabilityBadge label={i.reliability_label} score={i.reliability_score} />
        {(i.cluster_size ?? i.source_count) > 1 && (
          <span className="text-sm text-slate-600">Reported by {i.cluster_size ?? i.source_count} outlets</span>
        )}
      </div>
      {reasons.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100">
          {reasons.map((r) => {
            const m = REASON.exec(r)
            const neg = m && /^[-−]/.test(m[2])
            return (
              <li key={r} className="flex items-start justify-between gap-3 py-2 text-sm text-slate-700">
                <span className="min-w-0">{m ? m[1] : r}</span>
                {m && <span className={`shrink-0 font-medium tabular-nums ${neg ? 'text-danger-700' : 'text-ok-700'}`}>{m[2].replace('-', '−')}</span>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
