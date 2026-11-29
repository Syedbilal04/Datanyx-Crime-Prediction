/**
 * Product mark: a map pin drawn as two contour rings on navy ink. Same drawing as public/favicon.svg.
 * Props: className (size, default "h-9 w-9"). Decorative: pair it with visible text or an aria-label.
 */
export default function BrandMark({ className = 'h-9 w-9' }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="#0F1B2D" />
      <path d="M16 5.5c-5 0-9 3.9-9 8.8 0 6.3 9 12.2 9 12.2s9-5.9 9-12.2c0-4.9-4-8.8-9-8.8Z" stroke="#7FA3F5" strokeWidth="1.4" />
      <path d="M16 8.9c-3.1 0-5.6 2.4-5.6 5.4 0 3.9 5.6 7.8 5.6 7.8s5.6-3.9 5.6-7.8c0-3-2.5-5.4-5.6-5.4Z" stroke="#B9CCF9" strokeWidth="1.4" />
      <circle cx="16" cy="14.4" r="2.4" fill="#fff" />
    </svg>
  )
}
