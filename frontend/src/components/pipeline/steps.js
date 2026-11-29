import { getIncident, getOverview } from '../../api/client.js'
import { useApi } from '../../hooks/useApi.js'

/*
 * The five steps from headline to alert, shared by the Overview explorer and the Methodology walkthrough.
 * Every step is illustrated with one real report that just went through the system (no sample data):
 * the newest report placed at a named locality and covered by the most outlets.
 */

export const STEPS = [
  {
    key: 'collect',
    img: '/atlas/stages/collect.webp',
    title: 'Collect',
    lead: 'Gather the news',
    does: 'Crime news is gathered every day from Telangana outlets, Google News searches and GDELT.',
    how: 'RSS feeds from five local outlets, Google News crime searches and GDELT. Links and headlines already seen are skipped on arrival. Official NCRB tables are loaded separately and never mixed with news counts.',
    metric: (k) => k.news_incidents,
    unit: 'crime reports collected',
    short: 'reports',
    status: 'working',
  },
  {
    key: 'extract',
    img: '/atlas/stages/verify.webp',
    title: 'Extract',
    lead: 'Read what, where and when',
    does: 'A language model reads each article: is it a crime, what type, where and when it happened.',
    how: 'Every extracted field keeps a quote that must appear word for word in the article. A record whose quote is not found is rejected, and stories that are not crimes are left out.',
    metric: null,
    unit: null,
    status: 'working',
  },
  {
    key: 'place',
    img: '/atlas/stages/place.webp',
    title: 'Place',
    lead: 'Put it on the map',
    does: 'Place names are matched to a Telangana gazetteer, so each report lands where it happened.',
    how: 'An exact dot only when the article names a locality. Otherwise the report sits in a ring at its police unit or district, and is never drawn as an exact spot.',
    metric: (k) => k.geolocated,
    unit: 'reports on the map',
    short: 'on the map',
    status: 'working',
  },
  {
    key: 'merge',
    img: '/atlas/stages/merge.webp',
    title: 'Merge and score',
    lead: 'One event, one rating',
    does: 'Reports of the same event become one incident, rated confirmed, likely or unverified, with reasons.',
    how: 'Reports merge when category, date (within 2 days), place and wording agree. The score adds or removes points for the outlet, corroboration, police action and hedging words; every point is shown (decision 0008).',
    metric: (k) => k.clusters,
    unit: 'distinct events',
    short: 'events',
    status: 'rules',
  },
  {
    key: 'alert',
    img: '/atlas/stages/alert.webp',
    title: 'Alert',
    lead: 'Flag what is unusual',
    does: 'A district is flagged when its weekly reports jump far above its usual level.',
    how: 'News alerts compare the last 7 days with the district’s usual week. Official alerts flag yearly surges in NCRB counts. Alerts are leads for review, not predictions.',
    metric: (k) => k.active_alerts,
    unit: 'active alerts',
    short: 'active alerts',
    status: 'working',
  },
]

export const STATUS = {
  working: { label: 'Working', cls: 'bg-ok-50 text-ok-700 ring-ok-600/20' },
  rules: { label: 'Simple rules', cls: 'bg-warn-50 text-warn-700 ring-warn-600/20' },
}

/** Overview data plus the full record of one real example incident. */
export function usePipelineData() {
  const overview = useApi((signal) => getOverview(signal), [])
  const list = overview.data?.latest_incidents ?? []
  const pick =
    [...list].sort(
      (a, b) => (b.geo_precision === 'locality') - (a.geo_precision === 'locality') || (b.source_count ?? 0) - (a.source_count ?? 0),
    )[0] ?? null
  const detail = useApi((signal) => getIncident(pick.id, signal), [pick?.id], { enabled: Boolean(pick) })
  return { kpis: overview.data?.kpis ?? {}, alert: overview.data?.latest_alerts?.[0] ?? null, incident: detail.data ?? pick, loading: overview.loading }
}

