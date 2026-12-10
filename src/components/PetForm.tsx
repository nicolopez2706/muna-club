import { shrinkPhoto } from '../lib/photo'
import { AnimatePresence, motion } from 'framer-motion'
import { useState, type FormEvent } from 'react'
import { pets, uploadImage } from '../lib/api'
import { BREEDS } from '../lib/breeds'
import { BRAND, PERSONALITY_TAGS } from '../lib/defaults'
import type { Pet, PetSize, Species } from '../lib/types'
import PetAvatar from './PetAvatar'
import { toast } from './Toast'

const SPECIES: { v: Species; label: string; emoji: string }[] = [
  { v: 'perro', label: 'Perro', emoji: '🐶' },
  { v: 'gato', label: 'Gato', emoji: '🐱' },
  { v: 'otro', label: 'Otro', emoji: '🐾' },
]
const SIZES: { v: PetSize; label: string; neck: number }[] = [
  { v: 'mini', label: 'Mini', neck: 22 },
  { v: 'chico', label: 'Chico', neck: 28 },
  { v: 'mediano', label: 'Mediano', neck: 36 },
  { v: 'grande', label: 'Grande', neck: 46 },
  { v: 'gigante', label: 'Gigante', neck: 56 },
]
export const speciesEmoji = (s?: Species | null) => SPECIES.find((x) => x.v === s)?.emoji ?? '🐾'

export default function PetForm({ initial, onSaved, onCancel }: { initial?: Partial<Pet>; onSaved: (p: Pet) => void; onCancel?: () => void }) {
  const [p, setP] = useState<Partial<Pet>>({ species: 'perro', size: 'mediano', neck_cm: 36, personality: [], ...initial })
  const [busy, setBusy] = useState(false)
  const [help, setHelp] = useState(false)
  const set = (patch: Partial<Pet>) => setP((x) => ({ ...x, ...patch }))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!p.name?.trim()) return toast('¿Cómo se llama tu mascota?', 'error')
    setBusy(true)
    try {
      const saved = await pets.save({ ...p, name: p.name.trim() })
      toast(`¡${saved.name} ya es parte del club! 🎉`)
      onSaved(saved)
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function onPhoto(f?: File) {
    if (!f) return
    try {
      // phone photos are huge (and often HEIC): make them a light JPEG first
      const small = await shrinkPhoto(f, 1400).catch(() => f)
      if (small.size > 8_000_000) return toast('La foto es muy pesada (máx 8 MB)', 'error')
      set({ photo_url: await uploadImage(small, 'pets') })
    } catch (err) {
      toast((err as Error).message, 'error')
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="flex items-center gap-4">
        <label className="group relative grid size-28 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-ink/30 bg-blush/40 text-4xl transition hover:border-ink/10">
          <PetAvatar pet={p} className="absolute inset-0" />
          <span className="absolute inset-x-0 bottom-0 bg-ink/70 py-0.5 text-center text-[10px] font-bold text-white opacity-0 transition group-hover:opacity-100">FOTO</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </label>
        <div className="flex-1">
          <label className="label" htmlFor="pet-name">Nombre</label>
          <input id="pet-name" className="input font-extrabold text-xl" placeholder="Ej: Muna" value={p.name ?? ''} onChange={(e) => set({ name: e.target.value })} required />
        </div>
      </div>

      <div>
        <span className="label">Es un…</span>
        <div className="flex flex-wrap gap-2">
          {SPECIES.map((s) => (
            <button type="button" key={s.v} className="chip" data-on={p.species === s.v} onClick={() => set({ species: s.v })}>
              {s.emoji} {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="breed">Raza</label>
          <input id="breed" list="breed-list" className="input" placeholder="Elegí o escribí la raza" value={p.breed ?? ''} onChange={(e) => set({ breed: e.target.value })} />
          <datalist id="breed-list">
            {BREEDS.filter((b) => b.species === (p.species === 'gato' ? 'gato' : 'perro')).map((b) => (
              <option key={b.slug} value={b.name} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="label" htmlFor="bday">Cumpleaños</label>
          <input id="bday" type="date" className="input" value={p.birthday ?? ''} onChange={(e) => set({ birthday: e.target.value || null })} />
        </div>
      </div>

      <div>
        <span className="label">Tamaño</span>
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <button type="button" key={s.v} className="chip" data-on={p.size === s.v} onClick={() => set({ size: s.v, neck_cm: p.neck_cm && p.size !== s.v && initial?.neck_cm ? p.neck_cm : s.neck })}>
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-cream p-4">
        <div className="flex items-center justify-between">
          <label className="label mb-0" htmlFor="neck">Contorno de cuello</label>
          <button type="button" onClick={() => setHelp((h) => !h)} className="text-sm font-semibold text-blue">
            ¿Cómo lo mido?
          </button>
        </div>
        <AnimatePresence>
          {help && (
            <motion.p initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden pt-2 text-sm text-ink/70">
              Pasá un centímetro de costura alrededor del cuello, donde usaría el collar, dejando lugar para dos dedos. Si no tenés, usá un hilo y medilo después con una regla.
            </motion.p>
          )}
        </AnimatePresence>
        <div className="mt-3 flex items-center gap-4">
          <input id="neck" type="range" min={15} max={70} step={0.5} value={p.neck_cm ?? 30} onChange={(e) => set({ neck_cm: Number(e.target.value) })} className="flex-1 accent-pink" />
          <div className="flex items-baseline gap-1 rounded-xl border-2 border-ink/10 bg-white px-3 py-1">
            <input type="number" min={10} max={90} step={0.5} value={p.neck_cm ?? ''} onChange={(e) => set({ neck_cm: Number(e.target.value) })} className="w-14 bg-transparent text-right font-extrabold text-xl outline-none" aria-label="Centímetros" />
            <span className="text-sm">cm</span>
          </div>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="kg">Peso (kg)</label>
          <input id="kg" type="number" step="0.1" min={0} className="input" value={p.weight_kg ?? ''} onChange={(e) => set({ weight_kg: e.target.value ? Number(e.target.value) : null })} />
        </div>
        <div>
          <span className="label">Color favorito</span>
          <div className="flex flex-wrap gap-2">
            {Object.values(BRAND).map((c) => (
              <button type="button" key={c} onClick={() => set({ favorite_color: c })} className={`size-9 rounded-full ring-2 transition ${p.favorite_color === c ? 'scale-110 ring-blue ring-offset-2' : 'ring-ink/20'}`} style={{ background: c }} aria-label={c} />
            ))}
          </div>
        </div>
      </div>

      <div>
        <span className="label">Personalidad</span>
        <div className="flex flex-wrap gap-2">
          {PERSONALITY_TAGS.map((t) => {
            const on = p.personality?.includes(t)
            return (
              <button type="button" key={t} className="chip" data-on={on} onClick={() => set({ personality: on ? p.personality!.filter((x) => x !== t) : [...(p.personality ?? []), t] })}>
                {t}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label className="label" htmlFor="notes">Algo más que tengamos que saber</label>
        <textarea id="notes" rows={3} className="input" placeholder="Alergias, si tira mucho de la correa, si le gustan los colores fuertes…" value={p.notes ?? ''} onChange={(e) => set({ notes: e.target.value })} />
      </div>

      <div className="flex flex-wrap justify-end gap-3">
        {onCancel && (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Cancelar
          </button>
        )}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar mascota'}
        </button>
      </div>
    </form>
  )
}
