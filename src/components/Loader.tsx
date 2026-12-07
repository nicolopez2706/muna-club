export default function Loader({ label = 'Cargando' }: { label?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center" role="status">
      <div className="flex flex-col items-center gap-4">
        <div className="flex gap-2">
          {['bg-pink', 'bg-yellow', 'bg-teal', 'bg-blue'].map((c, i) => (
            <span key={c} className={`size-4 animate-bounce rounded-full ring-2 ring-ink ${c}`} style={{ animationDelay: `${i * 0.12}s` }} />
          ))}
        </div>
        <span className="font-display text-ink/60">{label}…</span>
      </div>
    </div>
  )
}
