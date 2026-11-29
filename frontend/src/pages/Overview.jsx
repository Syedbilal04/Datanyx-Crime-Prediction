import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookMarked, Calculator, Layers, Map as MapIcon, MapPin } from 'lucide-react'
import { getOfficialReference, getOverview } from '../api/client.js'
import { useApi } from '../hooks/useApi.js'
import Card from '../components/Card.jsx'
import SurgeCard from '../components/SurgeCard.jsx'
import ReliabilityBadge from '../components/ReliabilityBadge.jsx'
import CitedBadge from '../components/CitedBadge.jsx'
import Disclaimer from '../components/Disclaimer.jsx'
import LoadingState from '../components/LoadingState.jsx'
import ErrorState from '../components/ErrorState.jsx'
import EmptyState from '../components/EmptyState.jsx'
import DotMap from '../components/DotMap.jsx'
import { formatDate, formatNumber, formatPercent, formatPeriod, formatRelative } from '../utils/format.js'

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const num = (v) => (isNum(v) ? formatNumber(v) : '—')
const press = 'transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]'

/* ------------------------------------------------------------------ hero */

/** Cobalt contour lines that draw in once on load. Decorative; geometry is fictional (from contour-field.svg). */
function ContourDraw() {
  const paths = [
    'M-80 760C230 830 225 490 530 570S940 920 1200 590S1470 260 1690 340',
    'M-80 672C210 742 245 402 550 482S960 832 1220 502S1490 172 1690 252',
    'M-80 584C190 654 265 314 570 394S980 744 1240 414S1510 84 1690 164',
    'M-80 496C170 566 285 226 590 306S1000 656 1260 326S1530 -4 1690 76',
  ]
  return (
    <svg
      className="contour-draw pointer-events-none absolute inset-0 h-full w-full text-accent-700"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      aria-hidden="true"
    >
      {paths.map((d, i) => (
        <path key={d} d={d} pathLength="1" stroke="currentColor" strokeOpacity={0.08 + i * 0.025} strokeWidth="1.25" style={{ '--i': i }} />
      ))}
    </svg>
  )
}

/** One alert as a single scannable row: where, what, and the jump against its usual level. */
function AlertRow({ a }) {
  const news = a.kind === 'news_volume'
  const high = a.severity === 'high'
  return (
    <li className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
      <span className={`h-2 w-2 shrink-0 rounded-full ${high ? 'bg-danger-600' : 'bg-warn-600'}`} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-900">
          {a.scope_name}
          <span className="sr-only">, {high ? 'high' : 'medium'} severity</span>
        </p>
        <p className="truncate text-xs text-slate-500">{news ? 'News reports this week' : a.crime_label}</p>
      </div>
      <p className="shrink-0 text-right text-sm tabular-nums">
        {news && isNum(a.value) ? (
          <>
            <span className={`font-semibold ${high ? 'text-danger-700' : 'text-warn-700'}`}>{formatNumber(a.value)}</span>
            <span className="text-slate-400"> vs {formatNumber(a.baseline, 1)} usual</span>
          </>
        ) : (
          <span className={`font-semibold ${high ? 'text-danger-700' : 'text-warn-700'}`}>{formatPercent(a.change_pct, { signed: true })}</span>
        )}
      </p>
    </li>
  )
}

/** Reliability split: stacked bar of the real shares plus the three counts. */
function ReliabilitySplit({ k, compact = false }) {
  const parts = [
    { key: 'confirmed', label: 'Confirmed', value: k.confirmed, bar: 'bg-ok-600', text: 'text-ok-700' },
    { key: 'likely', label: 'Likely', value: k.likely, bar: 'bg-warn-600', text: 'text-warn-700' },
    { key: 'unverified', label: 'Unverified', value: k.unverified, bar: 'bg-danger-600', text: 'text-danger-700' },
  ]
  const total = parts.reduce((s, p) => s + (isNum(p.value) ? p.value : 0), 0)
  if (!total) return <p className="text-sm text-slate-500">Reliability scores not available</p>
  return (
    <div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={parts.map((p) => `${p.label} ${formatNumber(p.value)}`).join(', ')}>
        {parts.map((p, i) => (
          <span key={p.key} className={`grow-x h-full rounded-[2px] ${p.bar}`} style={{ width: `${(p.value / total) * 100}%`, '--d': `${900 + i * 120}ms` }} />
        ))}
      </div>
      <ul className={`mt-3 flex flex-wrap gap-x-5 gap-y-2 ${compact ? 'text-xs' : 'text-sm'}`}>
        {parts.map((p) => (
          <li key={p.key}>
            <span className={`block font-display font-semibold ${compact ? 'text-base' : 'text-lg'} ${p.text}`}>{formatNumber(p.value)}</span>
            <span className="text-slate-500">{p.label}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The product itself, rising from the bottom of the hero: this week's alerts and how sure the reports are. */
function WeekPanel({ data }) {
  const k = data.kpis ?? {}
  const alerts = (data.latest_alerts ?? []).slice(0, 4)
  const period = alerts[0]?.period
  return (
    <div className="rise relative z-10 mx-4 -mt-20 overflow-hidden rounded-2xl border border-slate-900/[0.08] bg-white shadow-lift sm:mx-6 lg:mx-10 lg:-mt-24" style={{ '--d': '480ms' }}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <span className="live-ping relative inline-flex h-2 w-2 text-ok-600" aria-hidden="true">
            <span className="relative h-2 w-2 rounded-full bg-current" />
          </span>
          This week{period ? <span className="font-normal text-slate-500">{formatPeriod(period)}</span> : null}
        </p>
        <Link to="/alerts" className="inline-flex items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800">
          All {num(k.active_alerts)} alerts
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <div className="grid grid-cols-1 divide-y divide-slate-100 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:divide-x md:divide-y-0">
        <div className="px-5 py-4">
          {alerts.length ? (
            <ul className="divide-y divide-slate-100">{alerts.map((a) => <AlertRow key={a.id} a={a} />)}</ul>
          ) : (
            <p className="py-6 text-sm text-slate-500">Nothing unusual flagged this week</p>
          )}
        </div>
        <div className="flex flex-col justify-between gap-5 px-5 py-4">
          <div>
            <p className="text-sm text-slate-500">Reports collected</p>
            <p className="font-display text-[2rem] font-semibold leading-tight text-slate-900">{num(k.news_incidents)}</p>
            <p className="text-xs text-slate-500">across {num(k.districts_covered)} districts</p>
          </div>
          <ReliabilitySplit k={k} compact />
        </div>
      </div>
    </div>
  )
}

function Hero({ data }) {
  return (
    <section className="relative isolate -mx-4 -mt-6 sm:-mx-6 lg:-mx-10 lg:-mt-9">
      <div className="relative overflow-hidden">
        <ContourDraw />
        <div className="relative grid grid-cols-1 items-center gap-6 px-4 pb-32 pt-10 sm:px-6 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:px-10 lg:pb-36 lg:pt-14">
          <div>
            <p className="rise text-sm text-slate-500">
              Telangana{data?.updated_at ? `, updated ${formatDate(data.updated_at)}` : ''}
            </p>
            <h1
              className="rise mt-3 max-w-[13ch] text-[2.75rem] font-semibold leading-[1.02] tracking-[-0.03em] text-slate-900 sm:text-6xl lg:text-[4.5rem]"
              style={{ '--d': '100ms' }}
            >
              Crime news, checked and mapped
            </h1>
            <p className="rise mt-5 max-w-[40ch] text-base leading-relaxed text-slate-600 sm:text-lg" style={{ '--d': '200ms' }}>
              Telangana news reports, merged across outlets, scored for reliability and watched for spikes.
            </p>
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ '--d': '300ms' }}>
              <Link
                to="/map"
                className={`inline-flex items-center gap-2 rounded-[10px] bg-slate-900 px-5 py-3 text-sm font-medium text-white hover:bg-accent-800 ${press}`}
              >
                <MapIcon size={17} aria-hidden="true" />
                Open the live map
              </Link>
              <Link
                to="/methodology"
                className={`inline-flex items-center gap-2 rounded-[10px] border border-slate-300 bg-white/80 px-5 py-3 text-sm font-medium text-slate-800 hover:border-slate-400 hover:bg-white ${press}`}
              >
                How it works
              </Link>
            </div>
          </div>
          {/* The real state, drawn in dots: shading follows report volume, rings mark this week's alerts. */}
          <div className="relative mx-auto w-full max-w-[30rem]">
            <DotMap alerts={data?.latest_alerts} className="aspect-[1/1]" />
            <p className="mt-2 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-900/50" aria-hidden="true" />Darker means more reports</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full border-[1.5px] border-danger-600" aria-hidden="true" />Alert this week</span>
            </p>
          </div>
        </div>
      </div>
      {data && <WeekPanel data={data} />}
    </section>
  )
}

/* ------------------------------------------------------------- pipeline */

function Stage({ step, img, title, children, to, linkLabel, delay }) {
  return (
    <li className="rise flex min-w-0 flex-col" style={{ '--d': `${delay}ms` }}>
      <div className="flex items-center justify-between gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-50">
          <img src={img} alt="" width="56" height="56" loading="lazy" className="h-full w-full scale-[1.3] object-cover mix-blend-multiply" />
        </span>
        <span className="text-xs font-medium text-slate-400 tabular-nums">Step {step}</span>
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      <div className="mt-1 flex-1 text-sm text-slate-600">{children}</div>
      <Link to={to} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800">
        {linkLabel}
        <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </li>
  )
}

const Big = ({ children }) => (
  <span className="mb-0.5 block font-display text-[1.75rem] font-semibold leading-tight text-slate-900">{children}</span>
)

/** Each stage of the pipeline with its live count. Stages count different things, so this is not drawn as a funnel. */
function Pipeline({ k }) {
  return (
    <section aria-labelledby="pipeline" className="mt-14">
      <SectionHead id="pipeline" title="From headline to alert" lede="Live counts. Each stage counts something different, so this is not a funnel." />
      <Card padded={false}>
        <ol className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-5 lg:divide-x [&>li]:p-5">
          <Stage step={1} img="/atlas/stages/collect.webp" title="Collect" to="/methodology" linkLabel="Sources" delay={0}>
            <Big>{num(k.news_incidents)}</Big>crime reports
          </Stage>
          <Stage step={2} img="/atlas/stages/merge.webp" title="Merge" to="/map" linkLabel="Merged stories" delay={80}>
            <Big>{num(k.clusters)}</Big>distinct events
          </Stage>
          <Stage step={3} img="/atlas/stages/place.webp" title="Place" to="/map" linkLabel="Open map" delay={160}>
            <Big>{num(k.geolocated)}</Big>reports on the map
          </Stage>
          <Stage step={4} img="/atlas/stages/verify.webp" title="Score" to="/methodology" linkLabel="How scoring works" delay={240}>
            <Big>{num(k.confirmed)}</Big>reports rated confirmed
          </Stage>
          <Stage step={5} img="/atlas/stages/alert.webp" title="Flag" to="/alerts" linkLabel="Review alerts" delay={320}>
            <Big>{num(k.active_alerts)}</Big>active alerts, {num(k.high_alerts)} high
          </Stage>
        </ol>
      </Card>
    </section>
  )
}

/* ------------------------------------------------------- section chrome */

const TAGS = {
  cited: { icon: BookMarked, text: 'Quoted from the police review', cls: 'border border-dashed border-slate-300 bg-white text-slate-600' },
  computed: { icon: Calculator, text: 'Computed from NCRB records', cls: 'bg-accent-50 text-accent-700 ring-1 ring-inset ring-accent-200' },
}

function SectionHead({ id, title, lede, tag, action }) {
  const t = tag ? TAGS[tag] : null
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="min-w-0">
        <h2 id={id} className="text-xl font-semibold text-slate-900 sm:text-2xl">{title}</h2>
        {lede && <p className="mt-1 max-w-[64ch] text-sm text-slate-500">{lede}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {t && (
          <p className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${t.cls}`}>
            <t.icon size={13} aria-hidden="true" />
            {t.text}
          </p>
        )}
        {action}
      </div>
    </div>
  )
}

/* ------------------------------------------------- cited vs computed */

const showValue = (v) => (isNum(v) ? formatNumber(v) : v === null || v === undefined || v === '' ? '—' : v)
// The four figures quoted in problem statement 1702 lead the strip; the rest sit behind "Show all".
const FEATURED_REFERENCE = ['organised_crime|Telangana', 'narcotics|Telangana', 'narcotics|Cyberabad', 'narcotics|Warangal']
const refKey = (it) => `${it.metric}|${it.area}`
const metricLabel = (metric) => {
  const text = String(metric ?? '').replace(/_/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}
const periodText = (from, to) => (from && to && from !== to ? `${from} to ${to}` : from || to || '')

/** Figures quoted from an external source. Dashed "clipping" styling: visibly cited, never computed. */
function ReferenceStrip() {
  const { data: items, loading, error } = useApi((signal) => getOfficialReference(signal), [])
  const [showAll, setShowAll] = useState(false)
  const head = <SectionHead id="problem" title="What the police reported" tag="cited" />
  if (loading && !items) return null
  if (error || !items?.length) {
    return (
      <section aria-labelledby="problem" className="mt-14">
        {head}
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white">
          <EmptyState title="Reference figures not loaded" message="Cited figures appear once the reference file is loaded." className="min-h-24 py-5" />
        </div>
      </section>
    )
  }
  const featured = FEATURED_REFERENCE.map((k) => items.find((it) => refKey(it) === k)).filter(Boolean)
  const rest = items.filter((it) => !FEATURED_REFERENCE.includes(refKey(it)))
  const lead = featured.length ? featured : items.slice(0, 4)
  const visible = showAll ? [...lead, ...(featured.length ? rest : items.slice(4))] : lead
  const hiddenCount = items.length - lead.length
  return (
    <section aria-labelledby="problem" className="mt-14">
      {head}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {visible.map((it) => (
          <li
            key={`${it.metric}-${it.area}-${it.period_from}-${it.period_to}`}
            title={it.note || undefined}
            className="flex flex-col rounded-2xl border border-dashed border-slate-300 bg-white/70 p-5"
          >
            <p className="text-sm text-slate-600">
              {metricLabel(it.metric)}
              {it.area ? `, ${it.area}` : ''}
            </p>
            {!isNum(it.value_from) && !isNum(it.value_to) && isNum(it.change_pct) ? (
              <p className="mt-2 font-display text-[1.75rem] font-semibold leading-tight text-slate-900">
                {formatPercent(it.change_pct, { signed: true, digits: 2 })}
              </p>
            ) : (
              <p className="mt-2 flex flex-wrap items-baseline gap-x-2 font-display text-[1.75rem] font-semibold leading-tight text-slate-900">
                <span className="text-slate-400">{showValue(it.value_from)}</span>
                <ArrowRight size={16} className="self-center text-slate-300" aria-label="to" />
                <span>{showValue(it.value_to)}</span>
              </p>
            )}
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {periodText(it.period_from, it.period_to)}
              {isNum(it.change_pct) && (isNum(it.value_from) || isNum(it.value_to)) && (
                <span className="font-medium text-slate-700"> ({formatPercent(it.change_pct, { signed: true, digits: 2 })})</span>
              )}
              {!isNum(it.value_from) && !isNum(it.value_to) && ', counts not published'}
            </p>
            <div className="mt-auto pt-4">
              <CitedBadge source={it.source_name} url={it.source_url} />
            </div>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mt-3 text-sm font-medium text-accent-700 hover:text-accent-800"
        >
          {showAll ? 'Show fewer' : `Show all ${items.length} cited figures`}
        </button>
      )}
    </section>
  )
}

function SurgeSection({ surges }) {
  return (
    <section aria-labelledby="surges" className="mt-14">
      <SectionHead
        id="surges"
        title="Where official counts surged"
        tag="computed"
        action={
          <Link to="/trends" className="inline-flex items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800">
            Trends
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        }
      />
      {surges?.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {surges.map((s) => (
            <SurgeCard
              key={`${s.label}-${s.from_year}-${s.to_year}`}
              label={s.label}
              fromYear={s.from_year}
              fromValue={s.from_value}
              toYear={s.to_year}
              toValue={s.to_value}
              changePct={s.change_pct}
            />
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState title="No surges to show" message="Surge figures appear once official records are loaded." className="min-h-28" />
        </Card>
      )}
    </section>
  )
}

/* ------------------------------------------------------------ latest */

function LatestReports({ incidents }) {
  return (
    <Card as="section" aria-labelledby="latest">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="latest" className="text-lg font-semibold text-slate-900">Latest reports</h2>
        <Link to="/map" className="inline-flex items-center gap-1 text-sm font-medium text-accent-700 hover:text-accent-800">
          Open map
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      {incidents?.length ? (
        <ul className="divide-y divide-slate-100">
          {incidents.map((i) => (
            <li key={i.id} className="py-3">
              <p className="line-clamp-2 text-sm font-medium leading-snug text-slate-900">
                {i.url ? (
                  <a href={i.url} target="_blank" rel="noreferrer noopener" className="hover:text-accent-700">
                    {i.summary_1line || i.title}
                  </a>
                ) : (
                  i.summary_1line || i.title
                )}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                <ReliabilityBadge label={i.reliability_label} />
                {i.source_count > 1 && (
                  <span className="inline-flex items-center gap-1">
                    <Layers size={12} aria-hidden="true" />
                    {i.source_count} outlets
                  </span>
                )}
                {(i.locality || i.district) && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin size={12} aria-hidden="true" />
                    {[i.locality, i.district].filter((v, idx, arr) => v && arr.indexOf(v) === idx).join(', ')}
                  </span>
                )}
                <span className="tabular-nums">{formatRelative(i.occurred_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState illustrated title="No reports yet" message="New reports appear here as they are collected." className="min-h-32" />
      )}
    </Card>
  )
}

const PRINCIPLES = [
  ['Every claim links to its article', 'Extracted details carry a word-for-word quote from the source.'],
  ['Unverified stays hidden', 'The map opens on confirmed and likely reports only.'],
  ['Models graded honestly', 'Backtests and baselines, including when a model is not ready.'],
]

function Trust() {
  return (
    <section aria-labelledby="trust" className="flex flex-col overflow-hidden rounded-2xl border border-slate-900/[0.08] bg-white shadow-card">
      <picture className="block bg-[#fdf2e3]">
        <source srcSet="/atlas/evidence-panel.avif" type="image/avif" />
        <img
          src="/atlas/evidence-panel-640.webp"
          alt="Ivory document sculptures joined to a single blue glass lens"
          width="640"
          height="640"
          loading="lazy"
          className="aspect-[16/7] w-full object-cover object-[50%_40%]"
        />
      </picture>
      <div className="flex flex-1 flex-col p-5">
        <h2 id="trust" className="text-lg font-semibold text-slate-900">Built to be checked</h2>
        <dl className="mt-3 space-y-3">
          {PRINCIPLES.map(([t, d]) => (
            <div key={t}>
              <dt className="text-sm font-medium text-slate-900">{t}</dt>
              <dd className="text-sm text-slate-500">{d}</dd>
            </div>
          ))}
        </dl>
        <Link to="/model" className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-medium text-accent-700 hover:text-accent-800">
          See the evaluation
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
    </section>
  )
}

/** Landing page: scene hero with this week's brief, live pipeline, official picture, latest reports, trust. */
export default function Overview() {
  const { data, loading, error, refetch } = useApi((signal) => getOverview(signal), [])

  return (
    <>
      <Hero data={data} />

      {loading && !data && (
        <Card className="mt-10">
          <LoadingState label="Loading the latest figures…" height="min-h-56" />
        </Card>
      )}
      {error && !data && (
        <Card className="mt-10">
          <ErrorState message={error} onRetry={refetch} />
        </Card>
      )}

      {data && (
        <>
          <Pipeline k={data.kpis ?? {}} />
          <SurgeSection surges={data.surges} />
        </>
      )}
      <ReferenceStrip />
      {data && (
        <div className="mt-14 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <LatestReports incidents={data.latest_incidents} />
          <Trust />
        </div>
      )}

      <Disclaimer className="mt-12 border-t border-slate-200 pt-5">
        News reports are leads, not verified crime statistics. Official NCRB counts are shown separately. Model output is research only, never a live warning.
      </Disclaimer>
    </>
  )
}
