import { formatNumber } from '../../utils/format.js'

/**
 * Counts for the current filter in one quiet band: shown, confirmed, likely, unverified,
 * with a stacked bar of the real shares underneath (only for the categories being shown).
 */
export default function SummaryStrip({ total, counts, loading, unverifiedHidden }) {
  const parts = [
    { key: 'confirmed', label: 'Confirmed', hint: 'Corroborated', value: counts.confirmed, dot: 'bg-ok-600', text: 'text-ok-700' },
    { key: 'likely', label: 'Likely', hint: 'Awaiting corroboration', value: counts.likely, dot: 'bg-warn-600', text: 'text-warn-700' },
    {
      key: 'unverified',
      label: 'Unverified',
      hint: unverifiedHidden ? 'Hidden by default' : 'Single or weak source',
      value: unverifiedHidden ? null : counts.unverified,
      dot: 'bg-danger-600',
      text: 'text-danger-700',
    },
  ]
  const shown = parts.reduce((s, p) => s + (p.value ?? 0), 0)
  return (
    <section
      aria-label="Summary of incidents shown"
      aria-busy={loading || undefined}
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-card transition-opacity ${loading ? 'opacity-60' : ''}`}
    >
      <dl className="grid grid-cols-2 divide-slate-100 lg:grid-cols-4 lg:divide-x [&>div]:px-5 [&>div]:py-4">
        <div>
          <dt className="text-sm font-medium text-slate-600">Reports shown</dt>
          <dd className="mt-0.5 font-display text-[1.75rem] font-semibold leading-tight tracking-tight text-slate-900">{formatNumber(total)}</dd>
          <dd className="text-xs text-slate-500">{loading ? 'Updating…' : 'Matching your filters'}</dd>
        </div>
        {parts.map((p) => (
          <div key={p.key}>
            <dt className="flex items-center gap-1.5 text-sm font-medium text-slate-600">
              <span className={`h-2 w-2 rounded-full ${p.dot}`} aria-hidden="true" />
              {p.label}
            </dt>
            <dd className={`mt-0.5 font-display text-[1.75rem] font-semibold leading-tight tracking-tight ${p.value === null ? 'text-slate-300' : p.text}`}>
              {p.value === null ? '—' : formatNumber(p.value)}
            </dd>
            <dd className="text-xs text-slate-500">{p.hint}</dd>
          </div>
        ))}
      </dl>
      {shown > 0 && (
        <div className="flex h-1.5 overflow-hidden rounded-b-2xl bg-slate-100" aria-hidden="true">
          {parts.map((p) =>
            p.value ? <span key={p.key} className={`${p.dot} h-full transition-[width] duration-500`} style={{ width: `${(p.value / shown) * 100}%` }} /> : null,
          )}
        </div>
      )}
    </section>
  )
}
