import { getModelClaims } from '../../api/client.js'
import { useApi } from '../../hooks/useApi.js'
import Card from '../../components/Card.jsx'
import DataTable from '../../components/DataTable.jsx'
import Disclaimer from '../../components/Disclaimer.jsx'
import ErrorState from '../../components/ErrorState.jsx'
import LoadingState from '../../components/LoadingState.jsx'

const fmt = (v) => (v === null || v === undefined ? '—' : Number(v).toFixed(2))

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const monthDay = (iso) => {
  const [y, m, d] = iso.split('-').map(Number)
  return d ? `${d} ${MONTHS[m - 1]} ${y}` : `${MONTHS[m - 1]} ${y}`
}

/**
 * Turns the API's raw period text into a short range, e.g.
 * "gold articles published 2026-01-07 to 2026-11-27" -> "Reference set, 7 Jan 2026 – 27 Nov 2026"
 * "test split (...; target months actually evaluated: ['2026-01', ... '2026-11'])" -> "11 held-out months, Jan 2026 – Nov 2026".
 * The full original text stays available as a tooltip.
 */
function periodLabel(raw) {
  if (!raw) return '—'
  const text = String(raw)
  const evaluated = text.match(/evaluated:\s*\[([^\]]*)\]/)
  if (evaluated) {
    const months = [...evaluated[1].matchAll(/\d{4}-\d{2}/g)].map((m) => m[0]).sort()
    if (months.length) return `${months.length} held-out months, ${monthDay(months[0])} – ${monthDay(months.at(-1))}`
  }
  const dates = [...text.matchAll(/\d{4}-\d{2}(?:-\d{2})?/g)].map((m) => m[0]).sort()
  if (dates.length >= 2) {
    const prefix = /gold|reference/i.test(text) ? 'Reference set, ' : ''
    return `${prefix}${monthDay(dates[0])} – ${monthDay(dates.at(-1))}`
  }
  return text
}
const TIE = 0.02

function verdict(row) {
  const a = row.model_value
  const b = row.baseline_value
  if (a === null || a === undefined || b === null || b === undefined) return { text: 'not measured', cls: 'text-slate-500' }
  if (Math.abs(a - b) < TIE) return { text: 'level', cls: 'text-slate-700' }
  return a > b ? { text: 'beats baseline', cls: 'text-ok-700' } : { text: 'below baseline', cls: 'text-danger-700' }
}

const PENDING_LABELS = {
  extraction: 'crime filter and category (waiting for the labelled reference set)',
  location_date: 'location and date (waiting for the labelled reference set)',
  early_warning: 'early warning',
}

const COLUMNS = [
  { key: 'claim', header: 'Claim', className: 'min-w-52 whitespace-normal font-medium text-slate-900' },
  { key: 'metric', header: 'Metric' },
  { key: 'model', header: 'Our method', className: 'min-w-36 whitespace-normal' },
  { key: 'model_value', header: 'Score', numeric: true, render: (r) => fmt(r.model_value) },
  { key: 'baseline', header: 'Baseline', className: 'min-w-36 whitespace-normal' },
  { key: 'baseline_value', header: 'Baseline score', numeric: true, render: (r) => fmt(r.baseline_value) },
  {
    key: 'verdict',
    header: 'Result',
    sortable: false,
    render: (r) => {
      const v = verdict(r)
      return <span className={`whitespace-nowrap font-medium ${v.cls}`}>{v.text}</span>
    },
  },
  { key: 'n', header: 'n', numeric: true },
  {
    key: 'period',
    header: 'Tested on',
    render: (r) => (
      <span title={r.period} className="whitespace-nowrap">
        {periodLabel(r.period)}
      </span>
    ),
  },
]

/** Every measured claim of the news pipeline, model vs a simple baseline, read from ml/outputs. */
export default function ClaimsTable() {
  const { data, loading, error, refetch } = useApi((signal) => getModelClaims(signal), [])

  if (loading && !data) return <Card><LoadingState label="Loading measured results…" height="min-h-32" /></Card>
  if (error && !data) return <Card><ErrorState message={error} onRetry={refetch} /></Card>

  const rows = (data?.claims ?? []).map((r, i) => ({ ...r, id: i }))
  const ref = data?.reference_labels
  return (
    <Card>
      <DataTable
        columns={COLUMNS}
        rows={rows}
        caption="Measured claims: each method against a simple baseline"
        emptyMessage="No results have been generated yet."
      />
      {data?.pending?.length > 0 && (
        <p className="mt-3 text-sm text-slate-600">
          Not measured yet: {data.pending.map((p) => PENDING_LABELS[p] ?? p).join('; ')}.
        </p>
      )}
      <Disclaimer className="mt-3">
        Scores are computed by the scripts in <code>ml/</code> on data the method never trained on. A result is shown even when it does not beat the
        baseline.
        {ref && (
          <>
            {' '}Crime-filter, category, location and date scores use {ref.labelled} reference articles from 2026, labelled blind by {ref.labeller},
            a different model from our extractor, which never saw our pipeline's output. Two independent labelling passes agreed with Cohen κ ={' '}
            {fmt(ref.kappa_is_crime)} on crime vs not and κ = {fmt(ref.kappa_category)} on category. These are model-made reference labels, not human
            labels.
          </>
        )}
      </Disclaimer>
    </Card>
  )
}
