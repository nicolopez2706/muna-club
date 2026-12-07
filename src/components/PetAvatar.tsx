import { lazy, Suspense } from 'react'
import type { Pet } from '../lib/types'
import { petKind } from '../three/PetModel'
import { useApp } from '../store/app'
import { useInView } from './useInView'

const PetStage = lazy(() => import('../three/PetStage'))
const EMOJI = { perro: '🐶', gato: '🐱', otro: '🐾' } as const

/** Live 3D portrait of the pet (breathing, looking around). Uses the photo when the owner uploaded one. */
export default function PetAvatar({ pet, className = '' }: { pet: Partial<Pet>; className?: string }) {
  const byId = useApp((s) => s.catalogById)
  const [ref, seen] = useInView<HTMLDivElement>()
  if (pet.photo_url) return <img src={pet.photo_url} alt="" className={`object-cover ${className}`} />
  const fallback = <span className="grid size-full place-items-center text-3xl">{EMOJI[pet.species ?? 'perro']}</span>
  return (
    <div ref={ref} className={`bg-gradient-to-b from-blush/60 to-yellow/50 ${className}`} style={{ background: pet.favorite_color ? `radial-gradient(circle at 50% 35%, white, ${pet.favorite_color}66)` : undefined }}>
      {seen ? (
        <Suspense fallback={fallback}>
          <PetStage className="size-full" kind={petKind(pet.species, pet.size)} byId={byId} mood={['idle', 'happy']} framing="portrait" interactive={false} />
        </Suspense>
      ) : (
        fallback
      )}
    </div>
  )
}
