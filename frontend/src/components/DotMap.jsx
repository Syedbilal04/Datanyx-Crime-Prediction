import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { getMapDistricts } from '../api/client.js'
import { useApi } from '../hooks/useApi.js'
import { formatNumber } from '../utils/format.js'

/*
 * Dot-matrix map of Telangana built from the real district polygons (GET /api/map/districts).
 * Pattern inspired by dotted "animated map" components on 21st.dev; drawing and data are our own.
 * - Each dot belongs to the district it falls in (found by painting the polygons on an offscreen canvas).
 * - Dot strength follows that district's share of news reports (property news_count).
 * - Districts named in this week's alerts get one ring marker (red high, amber medium); dots stay ink so the map never reads as all-red.
 */

const COLS = 46 // dots across; rows follow the state's aspect ratio
const COS_LAT = Math.cos((18 * Math.PI) / 180)

function ringsOf(geometry) {
  if (!geometry) return []
  if (geometry.type === 'Polygon') return geometry.coordinates
  if (geometry.type === 'MultiPolygon') return geometry.coordinates.flat()
  return []
}

/** Grid of dots, each tagged with a district index, plus each district's label point. */
function buildDots(features) {
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const f of features) {
    for (const ring of ringsOf(f.geometry)) {
      for (const [lon, lat] of ring) {
        minX = Math.min(minX, lon)
        maxX = Math.max(maxX, lon)
        minY = Math.min(minY, lat)
        maxY = Math.max(maxY, lat)
      }
    }
  }
  const w = (maxX - minX) * COS_LAT
  const h = maxY - minY
  const step = w / COLS
  const rows = Math.ceil(h / step)
  const scale = 8 // canvas pixels per grid cell
  const canvas = document.createElement('canvas')
  canvas.width = COLS * scale
  canvas.height = rows * scale
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const px = (lon) => (((lon - minX) * COS_LAT) / step) * scale
  const py = (lat) => ((maxY - lat) / step) * scale
  features.forEach((f, i) => {
    ctx.fillStyle = `rgb(${i + 1},0,0)`
    ctx.beginPath()
    for (const ring of ringsOf(f.geometry)) {
      ring.forEach(([lon, lat], j) => (j ? ctx.lineTo(px(lon), py(lat)) : ctx.moveTo(px(lon), py(lat))))
      ctx.closePath()
    }
    ctx.fill('evenodd')
  })
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data
  const dots = []
  const sums = features.map(() => ({ x: 0, y: 0, n: 0 }))
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < COLS; c++) {
      const ix = Math.floor((c + 0.5) * scale)
      const iy = Math.floor((r + 0.5) * scale)
      const d = data[(iy * canvas.width + ix) * 4] - 1
      if (d >= 0 && d < features.length) {
        dots.push({ c, r, d })
        sums[d].x += c
        sums[d].y += r
        sums[d].n += 1
      }
    }
  }
  const centers = sums.map((s) => (s.n ? { c: s.x / s.n, r: s.y / s.n } : null))
  return { dots, rows, centers }
}

/**
 * Props: alerts (this week's alerts from /api/overview; uses district/scope_name and severity), className.
 * Decorative alternative text is given by the caption; each district is also a keyboard link to the map.
 */
export default function DotMap({ alerts = [], className = '' }) {
  const { data } = useApi((signal) => getMapDistricts({}, signal), [])
  const features = useMemo(() => data?.features ?? [], [data])
  const grid = useMemo(() => (features.length ? buildDots(features) : null), [features])
  const [hover, setHover] = useState(null)

  const alertBy = useMemo(() => {
    const m = new Map()
    for (const a of alerts) {
      const name = a.district || a.scope_name
      if (!name) continue
      const prev = m.get(name)
      if (!prev || (a.severity === 'high' && prev !== 'high')) m.set(name, a.severity)
    }
    return m
  }, [alerts])

  if (!grid) return <div className={className} aria-hidden="true" />

  const max = Math.max(1, ...features.map((f) => f.properties?.news_count ?? 0))
  const S = 10 // svg units per cell
  const names = features.map((f) => f.properties?.district)
  const hoverF = hover !== null ? features[hover] : null

  return (
    <figure className={`relative ${className}`}>
      <svg viewBox={`0 0 ${COLS * S} ${grid.rows * S}`} className="h-full w-full" role="img" aria-label="Dot map of Telangana districts, shaded by number of news reports">
        {grid.dots.map(({ c, r, d }) => {
          const share = Math.sqrt((features[d].properties?.news_count ?? 0) / max)
          const fill = hover === d ? 'var(--color-accent-700)' : 'var(--color-slate-900)'
          const op = 0.1 + share * 0.55
          return (
            <circle
              key={`${c}-${r}`}
              className="dot-in"
              cx={c * S + S / 2}
              cy={r * S + S / 2}
              r={hover === d ? 3.4 : 2.7}
              fill={fill}
              opacity={hover === null || hover === d ? op : op * 0.45}
              style={{ '--d': `${c * 18 + r * 6}ms` }}
            />
          )
        })}
        {grid.centers.map((ctr, d) => {
          if (!ctr || !alertBy.get(names[d])) return null
          const high = alertBy.get(names[d]) === 'high'
          return (
            <g key={names[d]} transform={`translate(${ctr.c * S + S / 2} ${ctr.r * S + S / 2})`} className="pointer-events-none">
              {high && <circle r="8" fill="none" stroke="var(--color-danger-600)" strokeWidth="1.5" className="ring-once" />}
              <circle r="7" fill="var(--color-slate-50)" stroke={high ? 'var(--color-danger-600)' : 'var(--color-warn-600)'} strokeWidth="1.5" />
              <circle r="3.5" fill={high ? 'var(--color-danger-600)' : 'var(--color-warn-600)'} />
            </g>
          )
        })}
      </svg>

      {/* Invisible hit areas per district: hover shows the numbers, click opens the map filtered to it. */}
      <div className="absolute inset-0">
        {grid.centers.map((ctr, d) =>
          ctr ? (
            <Link
              key={names[d]}
              to={`/map?district=${encodeURIComponent(names[d])}`}
              onMouseEnter={() => setHover(d)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(d)}
              onBlur={() => setHover(null)}
              aria-label={`${names[d]}: ${formatNumber(features[d].properties?.news_count ?? 0)} news reports. Open on the map`}
              className="absolute h-14 w-14 -translate-x-1/2 -translate-y-1/2 rounded-full"
              style={{ left: `${((ctr.c + 0.5) / COLS) * 100}%`, top: `${((ctr.r + 0.5) / grid.rows) * 100}%` }}
            />
          ) : null,
        )}
      </div>

      {hoverF && grid.centers[hover] && (
        <figcaption
          className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+14px)] whitespace-nowrap rounded-lg border border-slate-900/[0.08] bg-white px-3 py-2 text-xs shadow-lift"
          style={{ left: `${((grid.centers[hover].c + 0.5) / COLS) * 100}%`, top: `${((grid.centers[hover].r + 0.5) / grid.rows) * 100}%` }}
        >
          <span className="block text-sm font-semibold text-slate-900">{names[hover]}</span>
          <span className="text-slate-500 tabular-nums">
            {formatNumber(hoverF.properties?.news_count ?? 0)} news reports
            {alertBy.get(names[hover]) ? `, ${alertBy.get(names[hover])} alert this week` : ''}
          </span>
        </figcaption>
      )}
    </figure>
  )
}
