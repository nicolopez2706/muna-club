import { Link } from 'react-router-dom'

/** Wordmark in the brand display font. Swap for the official logo file when it is added to /public/brand. */
export default function Logo({ className = '', light = false }: { className?: string; light?: boolean }) {
  return (
    <Link to="/" className={`group inline-flex items-center gap-2 font-display text-2xl font-bold tracking-tight ${light ? 'text-white' : 'text-ink'} ${className}`} aria-label="Muna Club, inicio">
      <span className="relative grid size-9 place-items-center rounded-full bg-pink ring-2 ring-ink transition-transform duration-500 group-hover:rotate-[200deg]">
        <span className="absolute size-5 rounded-full border-[3px] border-dashed border-blue" />
        <span className="absolute -bottom-1 size-2.5 rounded-full bg-yellow ring-2 ring-ink" />
      </span>
      <span>
        muna<span className="text-orange">club</span>
        <span className="text-pink">__</span>
      </span>
    </Link>
  )
}
