import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Expand, Map as MapIcon, Play } from 'lucide-react'
import PageHeader from '../components/PageHeader.jsx'
import Card from '../components/Card.jsx'

/**
 * Narrated 3-minute walkthrough of the project, for presenting from the site itself.
 * The video is a static file in public/demo, rendered from the separate Remotion project
 * (datanyx-demo-video); its figures follow docs/PITCH.md as verified on 29 Nov 2026.
 * Chapter times are each scene's start in that render plus 1 s (past the crossfade), in seconds.
 */
const SRC = '/demo/datanyx-demo.mp4'
const POSTER = '/demo/datanyx-demo-poster.jpg'

const CHAPTERS = [
  { t: 0, label: 'Why it matters: the cited surge' },
  { t: 18, label: 'Official data is late; news is messy' },
  { t: 41, label: 'Extract with verbatim evidence' },
  { t: 61, label: 'Keep only Telangana crime' },
  { t: 78, label: 'Merge duplicate stories' },
  { t: 92, label: 'Reliability with reasons' },
  { t: 109, label: 'The live map' },
  { t: 124, label: 'Alerts and watch zones' },
  { t: 133, label: 'News beside official NCRB figures' },
  { t: 147, label: 'Measured accuracy' },
  { t: 167, label: 'Where we lose' },
  { t: 189, label: 'Close' },
]

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export default function Demo() {
  const video = useRef(null)
  const [current, setCurrent] = useState(0)
  const [failed, setFailed] = useState(false)

  const seek = (t) => {
    const v = video.current
    if (!v) return
    v.currentTime = t
    v.play().catch(() => {})
  }
  const fullscreen = () => video.current?.requestFullscreen?.().catch(() => {})
  const active = CHAPTERS.reduce((a, c, i) => (current >= c.t ? i : a), 0)

  return (
    <div>
      <PageHeader
        title="Demo video"
        subtitle="A narrated three-minute walkthrough: how news becomes a checked, mapped incident, and what we measured, including where we lose."
        actions={
          <button
            type="button"
            onClick={fullscreen}
            className="inline-flex items-center gap-2 rounded-[10px] border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:border-slate-400"
          >
            <Expand size={16} aria-hidden="true" />
            Full screen
          </button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <Card padded={false} className="overflow-hidden">
          {failed ? (
            <div className="flex aspect-video items-center justify-center bg-slate-900 p-6 text-center text-sm text-slate-300">
              The video file is missing. Copy datanyx-demo.mp4 into frontend/public/demo/ and reload.
            </div>
          ) : (
            <video
              ref={video}
              src={SRC}
              poster={POSTER}
              controls
              preload="metadata"
              playsInline
              className="block aspect-video w-full bg-slate-900"
              onTimeUpdate={(e) => setCurrent(e.currentTarget.currentTime)}
              onError={() => setFailed(true)}
            >
              Your browser cannot play this video.
            </video>
          )}
          <p className="border-t border-slate-100 px-4 py-3 text-xs leading-relaxed text-slate-500 sm:px-5">
            Narration is synthetic (text to speech) and captions are burned in. Figures follow the verified pitch sheet;
            the live pages show the current numbers.
          </p>
        </Card>

        <Card as="nav" aria-label="Video chapters" padded={false} className="self-start">
          <p className="px-4 pt-4 text-sm font-semibold text-slate-900">Chapters</p>
          <ol className="mt-2 pb-2">
            {CHAPTERS.map((c, i) => (
              <li key={c.t}>
                <button
                  type="button"
                  onClick={() => seek(c.t)}
                  aria-current={i === active ? 'true' : undefined}
                  className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm transition-colors ${
                    i === active ? 'bg-accent-50 font-medium text-accent-800' : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="w-10 shrink-0 tabular-nums text-slate-500">{clock(c.t)}</span>
                  <span className="min-w-0">{c.label}</span>
                  {i === active && <Play size={13} aria-hidden="true" className="ml-auto shrink-0 text-accent-700" />}
                </button>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <div className="mt-6">
        <Link
          to="/map"
          className="inline-flex items-center gap-2 rounded-[10px] bg-slate-900 px-5 py-3 text-sm font-medium text-white hover:bg-accent-800"
        >
          <MapIcon size={17} aria-hidden="true" />
          Now explore the live map
        </Link>
      </div>
    </div>
  )
}
