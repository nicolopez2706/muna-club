import { Link } from 'react-router-dom'

const base = import.meta.env.BASE_URL

/** Official Muna wordmark (public/brand/logo-muna.png). */
export default function Logo({ className = '', height = 34 }: { className?: string; height?: number }) {
  return (
    <Link to="/" className={`group inline-flex shrink-0 items-center ${className}`} aria-label="Muna Club, inicio">
      <img src={`${base}brand/logo-muna.png`} alt="muna" style={{ height }} className="w-auto transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105" />
    </Link>
  )
}

/** The small "M" tag mark, recoloured with CSS so it can take any brand colour. */
export function MarkM({ color = 'var(--color-orange)', className = '', children }: { color?: string; className?: string; children?: React.ReactNode }) {
  const url = `url(${base}brand/logo-m.png)`
  return (
    <span className={`relative inline-grid place-items-center ${className}`}>
      <span aria-hidden className="absolute inset-0" style={{ background: color, maskImage: url, WebkitMaskImage: url, maskSize: 'contain', WebkitMaskSize: 'contain', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat', maskPosition: 'center', WebkitMaskPosition: 'center' }} />
      {children}
    </span>
  )
}
