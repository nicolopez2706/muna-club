/**
 * The yellow moving band. Two identical copies slide side by side on the GPU (translate3d),
 * so the loop has no seam and Safari never drops a tile of text halfway through.
 */
export default function Marquee({ items, className = '' }: { items: string[]; className?: string }) {
  const dots = ['bg-pink', 'bg-yellow', 'bg-teal', 'bg-orange', 'bg-lime', 'bg-blush']
  // repeat the phrases so one copy is always wider than any screen
  const row = items.length ? Array.from({ length: Math.max(2, Math.ceil(12 / items.length)) }, () => items).flat() : []
  const copy = (hidden: boolean) => (
    <div aria-hidden={hidden || undefined} className="flex shrink-0 animate-marquee items-center whitespace-nowrap [backface-visibility:hidden] [will-change:transform]">
      {row.map((t, i) => (
        <span key={i} className="flex shrink-0 items-center gap-6 pr-6 font-extrabold text-2xl leading-normal font-semibold md:gap-8 md:pr-8 md:text-4xl">
          {t}
          <span className={`inline-block size-5 shrink-0 rounded-full ring-2 ring-white md:size-7 ${dots[i % dots.length]}`} />
        </span>
      ))}
    </div>
  )
  return (
    <div className={`relative flex overflow-hidden border-y-2 border-ink/10 py-4 ${className}`}>
      {copy(false)}
      {copy(true)}
    </div>
  )
}
