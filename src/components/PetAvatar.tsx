import type { Pet } from '../lib/types'
import { MarkM } from './Logo'

/** Pet photo, or the brand "M" tag in the pet's favourite colour with its initial. */
export default function PetAvatar({ pet, className = '' }: { pet: Partial<Pet>; className?: string }) {
  if (pet.photo_url) return <img src={pet.photo_url} alt="" className={`object-cover ${className}`} />
  const initial = (pet.name?.trim()[0] ?? '').toUpperCase()
  return (
    <div className={`grid place-items-center bg-white ${className}`}>
      <MarkM color={pet.favorite_color ?? 'var(--color-orange)'} className="size-[72%] transition-transform duration-500 hover:rotate-12">
        {initial && <span className="relative mt-[12%] ml-[6%] font-extrabold text-[1.6em] leading-none font-bold text-white drop-shadow-[0_2px_0_rgba(43,24,56,.35)]">{initial}</span>}
      </MarkM>
    </div>
  )
}
