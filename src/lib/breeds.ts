import type { Species } from './types'

export interface BreedRig {
  /** bone the collar hangs from; default: the middle bone whose name contains "neck" */
  bone?: string
  /** collar radius as a fraction of the animal's height */
  radius?: number
  /** fine tuning in bone space */
  pos?: [number, number, number]
  rot?: [number, number, number]
}

export interface Breed {
  slug: string
  name: string
  species: Species
  /** GLB in public/models/breeds/, rigged and animated. Empty until we get a realistic model. */
  model?: string
  rig?: BreedRig
}

/**
 * The breeds a customer can pick. When a realistic model is added to public/models/breeds/<slug>.glb,
 * set `model` here and the designer shows the collar on that breed.
 */
export const BREEDS: Breed[] = [
  { slug: 'mestizo', name: 'Mestizo', species: 'perro' },
  { slug: 'caniche', name: 'Caniche (poodle)', species: 'perro' },
  { slug: 'labrador', name: 'Labrador', species: 'perro' },
  { slug: 'golden', name: 'Golden retriever', species: 'perro' },
  { slug: 'ovejero-aleman', name: 'Ovejero alemán', species: 'perro' },
  { slug: 'bulldog-frances', name: 'Bulldog francés', species: 'perro' },
  { slug: 'bulldog-ingles', name: 'Bulldog inglés', species: 'perro' },
  { slug: 'pug', name: 'Pug', species: 'perro' },
  { slug: 'beagle', name: 'Beagle', species: 'perro' },
  { slug: 'salchicha', name: 'Salchicha (dachshund)', species: 'perro' },
  { slug: 'chihuahua', name: 'Chihuahua', species: 'perro' },
  { slug: 'yorkshire', name: 'Yorkshire terrier', species: 'perro' },
  { slug: 'shih-tzu', name: 'Shih tzu', species: 'perro' },
  { slug: 'maltes', name: 'Maltés', species: 'perro' },
  { slug: 'schnauzer', name: 'Schnauzer', species: 'perro' },
  { slug: 'border-collie', name: 'Border collie', species: 'perro' },
  { slug: 'boxer', name: 'Bóxer', species: 'perro' },
  { slug: 'pitbull', name: 'Pitbull', species: 'perro' },
  { slug: 'dogo-argentino', name: 'Dogo argentino', species: 'perro' },
  { slug: 'rottweiler', name: 'Rottweiler', species: 'perro' },
  { slug: 'husky', name: 'Husky siberiano', species: 'perro' },
  { slug: 'boston-terrier', name: 'Boston terrier', species: 'perro' },
  { slug: 'cocker', name: 'Cocker spaniel', species: 'perro' },
  { slug: 'galgo', name: 'Galgo', species: 'perro' },
  { slug: 'shiba', name: 'Shiba inu', species: 'perro' },
  { slug: 'pomerania', name: 'Pomerania', species: 'perro' },
  { slug: 'gato-comun', name: 'Común europeo', species: 'gato' },
  { slug: 'siames', name: 'Siamés', species: 'gato' },
  { slug: 'persa', name: 'Persa', species: 'gato' },
  { slug: 'maine-coon', name: 'Maine coon', species: 'gato' },
]

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()

/** Matches what the customer typed ("ovejero", "Golden Retriever"…) to a breed. */
export function findBreed(text?: string | null): Breed | null {
  if (!text) return null
  const t = norm(text)
  return BREEDS.find((b) => norm(b.name) === t || b.slug === t) ?? BREEDS.find((b) => norm(b.name).startsWith(t) || t.startsWith(norm(b.name).split(' ')[0])) ?? null
}


/** The breed we draw for a pet: what the customer typed, else a generic dog or cat. */
export function petSlug(pet?: { breed?: string | null; species?: string | null } | null): string {
  const b = findBreed(pet?.breed)
  if (b) return b.slug
  return pet?.species === 'gato' ? 'gato-comun' : 'mestizo'
}
