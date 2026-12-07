export default function Blobs({ className = '' }: { className?: string }) {
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <div className="absolute -top-24 -left-24 size-[28rem] animate-blob bg-pink/55 blur-2xl" />
      <div className="absolute top-1/3 -right-32 size-[30rem] animate-blob bg-yellow/55 blur-2xl [animation-delay:-4s]" />
      <div className="absolute -bottom-32 left-1/4 size-[26rem] animate-blob bg-teal/45 blur-2xl [animation-delay:-8s]" />
    </div>
  )
}
