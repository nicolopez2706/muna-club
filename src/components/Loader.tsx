import { MarkM } from './Logo'

export default function Loader({ label = 'Cargando' }: { label?: string }) {
  return (
    <div className="grid min-h-[40vh] place-items-center" role="status">
      <div className="flex flex-col items-center gap-4">
        <MarkM color="var(--color-pink)" className="size-16 animate-bounce" />
        <span className="font-extrabold text-ink/60">{label}…</span>
      </div>
    </div>
  )
}
