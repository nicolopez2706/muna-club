export default function Marquee({ items, className = '' }: { items: string[]; className?: string }) {
  const row = [...items, ...items]
  const dots = ['bg-pink', 'bg-yellow', 'bg-teal', 'bg-orange', 'bg-lime', 'bg-blush']
  return (
    <div className={`relative flex overflow-hidden border-y-2 border-ink py-4 ${className}`}>
      <div className="flex shrink-0 animate-marquee items-center gap-8 pr-8 whitespace-nowrap">
        {[...row, ...row].map((t, i) => (
          <span key={i} className="flex items-center gap-8 font-display text-2xl font-semibold md:text-4xl">
            {t}
            <span className={`inline-block size-5 rounded-full ring-2 ring-ink md:size-7 ${dots[i % dots.length]}`} />
          </span>
        ))}
      </div>
    </div>
  )
}
