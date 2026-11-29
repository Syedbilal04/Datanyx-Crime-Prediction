import Card from './Card.jsx'

const TONES = {
  neutral: { icon: 'bg-slate-100 text-slate-600', value: 'text-slate-900' },
  accent: { icon: 'bg-accent-50 text-accent-700', value: 'text-slate-900' },
  ok: { icon: 'bg-ok-50 text-ok-700', value: 'text-ok-700' },
  warn: { icon: 'bg-warn-50 text-warn-700', value: 'text-warn-700' },
  danger: { icon: 'bg-danger-50 text-danger-700', value: 'text-danger-700' },
}

/**
 * Headline number. Props: label, value (string|number, shown as given: format before passing),
 * sublabel (optional), icon (lucide component, optional), tone ("neutral"|"accent"|"ok"|"warn"|"danger").
 * Tone colours only the icon chip and value; use it for status meaning (green/amber/red).
 */
export default function KpiCard({ label, value, sublabel, icon: Icon, tone = 'neutral' }) {
  const t = TONES[tone] ?? TONES.neutral
  return (
    <Card className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <p className={`mt-1 font-display text-2xl font-semibold tracking-tight sm:text-[2rem] sm:leading-tight ${t.value}`}>{value}</p>
        {sublabel && <p className="mt-1 text-xs text-slate-500">{sublabel}</p>}
      </div>
      {Icon && (
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${t.icon}`} aria-hidden="true">
          <Icon size={18} />
        </span>
      )}
    </Card>
  )
}
