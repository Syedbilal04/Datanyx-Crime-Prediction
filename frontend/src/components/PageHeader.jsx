/**
 * Page title block. Props: title, subtitle (optional), actions (node, right-aligned on wide screens),
 * art (optional path to a decorative Civic Atlas image in /atlas/headers; shown on the right from 768 px,
 * faded into the paper so the title stays on clean space. Decorative only: never data).
 */
export default function PageHeader({ title, subtitle, actions, art }) {
  return (
    <header
      className={`relative isolate mb-7 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between ${
        art ? 'min-h-36 md:min-h-44 md:py-4' : ''
      }`}
    >
      {art && (
        <img
          src={art}
          alt=""
          aria-hidden="true"
          className="animate-fade pointer-events-none absolute -right-4 -top-8 -z-10 hidden h-[calc(100%+3rem)] w-[58%] object-cover object-right [mask-image:linear-gradient(to_right,transparent,black_45%)] md:block lg:-right-10"
        />
      )}
      <div className="rise min-w-0">
        <h1 className="text-3xl font-semibold text-slate-900 sm:text-[2.5rem] sm:leading-[1.1]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-[62ch] text-[0.95rem] leading-relaxed text-slate-600 sm:text-base">{subtitle}</p>}
      </div>
      {actions && <div className="rise flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
