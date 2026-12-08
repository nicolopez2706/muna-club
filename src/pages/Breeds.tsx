import { useSearchParams } from 'react-router-dom'
import { lazyFresh } from '../lib/lazy'
import { Suspense } from 'react'
import { BREEDS } from '../lib/breeds'
import { DEFAULT_DESIGN } from '../lib/defaults'
import { useApp } from '../store/app'

const PetStage = lazyFresh(() => import('../three/pets/PetStage'))

/** Gallery of every breed we model, with the collar on. */
export default function Breeds() {
  const [q, setQ] = useSearchParams()
  const slug = q.get('r') ?? 'labrador'
  const byId = useApp((s) => s.catalogById)
  return (
    <div className="grid min-h-[calc(100vh-72px)] lg:grid-cols-[1.4fr_1fr]">
      <div className="relative h-[55vh] stage-bg lg:h-auto">
        <Suspense fallback={null}>
          <PetStage className="absolute inset-0" slug={slug} closeUp={q.get('v') === 'head'} side={q.get('v') === 'side'} design={DEFAULT_DESIGN} byId={byId} />
        </Suspense>
      </div>
      <div className="p-5 lg:p-8">
        <h1 className="font-extrabold text-3xl">Razas</h1>
        <div className="mt-4 flex flex-wrap gap-2">
          {BREEDS.map((b) => (
            <button key={b.slug} data-slug={b.slug} onClick={() => setQ({ r: b.slug })} className={`rounded-full border-2 border-ink/10 px-3 py-1 text-sm font-bold ${b.slug === slug ? 'bg-yellow' : 'bg-white'}`}>
              {b.name}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
