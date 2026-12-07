import { AnimatePresence, motion } from 'framer-motion'
import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import PetAvatar from '../components/PetAvatar'
import PetForm, { speciesEmoji } from '../components/PetForm'
import Swatch, { finishName } from '../components/Swatch'
import { toast } from '../components/Toast'
import { orders, pets as petsApi } from '../lib/api'
import { petSlug } from '../lib/breeds'
import { BRAID_COLORS } from '../lib/defaults'
import { estimate, money, pieceCounts, summarize } from '../lib/order'
import type { CatalogItem, Pet } from '../lib/types'
import { useApp } from '../store/app'
import { useDesign } from '../store/design'
import type { Focus } from '../three/CollarStage'

const CollarStage = lazy(() => import('../three/CollarStage'))
const PetStage = lazy(() => import('../three/pets/PetStage'))

const STEPS: { key: string; label: string; focus: Focus }[] = [
  { key: 'pet', label: 'Mascota', focus: 'all' },
  { key: 'style', label: 'Estilo', focus: 'all' },
  { key: 'size', label: 'Medida', focus: 'top' },
  { key: 'pattern', label: 'Colores', focus: 'side' },
  { key: 'front', label: 'Pasantes', focus: 'front' },
  { key: 'details', label: 'Detalles', focus: 'front' },
  { key: 'review', label: 'Resumen', focus: 'all' },
]
const MAX_PATTERN = 8
const MAX_FEATURES = 3

function StepTitle({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div>
      <p className="font-bold text-pink">{kicker}</p>
      <h2 className="h-display mt-1 text-4xl font-bold md:text-5xl">{title}</h2>
      {children && <p className="mt-3 text-ink/65">{children}</p>}
    </div>
  )
}

function PieceButton({ item, onClick, count, selected }: { item: CatalogItem; onClick: () => void; count?: number; selected?: boolean }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      onClick={onClick}
      className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center transition ${selected ? 'border-ink bg-yellow' : 'border-ink/10 bg-white hover:border-ink/50'}`}
    >
      <Swatch item={item} size={60} />
      <span className="text-xs leading-tight font-semibold">{item.name.replace(/^(Pase|Pasante) /, '')}</span>
      {!!count && <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-pink text-xs font-bold ring-2 ring-ink">{count}</span>}
    </motion.button>
  )
}

export default function Builder() {
  const { user, catalog, catalogById, site } = useApp()
  const { design, set, petId, setPet, step, setStep } = useDesign()
  const [myPets, setMyPets] = useState<Pet[]>([])
  const [addPet, setAddPet] = useState(false)
  const [filter, setFilter] = useState<string>('todas')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()

  useEffect(() => {
    if (user) petsApi.mine().then(setMyPets).catch(() => {})
    else setMyPets([])
  }, [user])

  const pet = myPets.find((p) => p.id === petId) ?? null
  const breed = pet ? petSlug(pet) : null
  const [view, setView] = useState<'collar' | 'pet'>('collar')
  const petName = pet?.name ?? 'tu mascota'
  const active = catalog.filter((i) => i.active)
  const beads = active.filter((i) => i.category === 'cuenta' || i.category === 'pase')
  const finishes = ['todas', ...new Set(beads.map((b) => (b.category === 'pase' ? 'pases' : b.finish ?? 'plastica')))]
  const shownBeads = beads.filter((b) => filter === 'todas' || (filter === 'pases' ? b.category === 'pase' : b.category === 'cuenta' && (b.finish ?? 'plastica') === filter))
  const features = active.filter((i) => i.category === 'pasante')
  const total = useMemo(() => estimate(design, catalogById, site.pricing), [design, catalogById, site.pricing])
  const pieces = useMemo(() => pieceCounts(design, catalogById), [design, catalogById])

  const go = (n: number) => {
    setStep(Math.max(0, Math.min(STEPS.length - 1, n)))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function choosePet(p: Pet) {
    setPet(p.id)
    if (p.neck_cm) set({ neck_cm: p.neck_cm })
    if (p.favorite_color && design.style === 'trenzado') set({ braid_colors: [p.favorite_color, ...design.braid_colors.slice(1, 2)] })
  }

  function surprise() {
    const pool = beads
    const pick = () => pool[Math.floor(Math.random() * pool.length)].id
    set({ pattern: Array.from({ length: 2 + Math.floor(Math.random() * 3) }, pick) })
  }

  async function send() {
    if (!user) {
      toast('Creá tu cuenta para enviar el pedido. Tu diseño queda guardado 💾')
      nav('/ingresar?next=/disenar')
      return
    }
    if (design.style === 'cuentas' && design.pattern.length === 0) return toast('Elegí al menos una cuenta', 'error')
    setBusy(true)
    try {
      const summary = summarize(design, catalogById, pet, user, total, site)
      const o = await orders.create({ pet_id: pet?.id ?? null, pet_snapshot: pet, customer_snapshot: { full_name: user.full_name, email: user.email, phone: user.phone, city: user.city }, design, summary, total })
      nav(`/pedido/${o.id}`)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const current = STEPS[step]
  const canNext = step !== 3 || design.style === 'trenzado' || design.pattern.length > 0

  return (
    <div className="lg:grid lg:min-h-[calc(100vh-72px)] lg:grid-cols-[1.25fr_1fr]">
      {/* 3D stage */}
      <div className="sticky top-[64px] z-10 h-[42vh] overflow-hidden border-b-2 border-ink bg-gradient-to-br from-pink via-blush to-yellow lg:top-[72px] lg:h-[calc(100vh-72px)] lg:border-r-2 lg:border-b-0">
        <div className="pointer-events-none absolute inset-0 opacity-40 [background:radial-gradient(circle_at_center,white_0,transparent_60%)]" />
        <Suspense fallback={null}>
          {view === 'pet' && breed ? (
            <PetStage className="relative size-full cursor-grab active:cursor-grabbing" slug={breed} design={design} byId={catalogById} />
          ) : (
            <CollarStage className="relative size-full cursor-grab active:cursor-grabbing" design={design} byId={catalogById} focus={current.focus} spin={current.key === 'review'} confetti={current.key === 'review'} />
          )}
        </Suspense>
        {breed && (
          <div className="absolute top-3 right-3 flex rounded-full border-2 border-ink bg-white/90 p-1 text-sm font-bold backdrop-blur md:top-5 md:right-5">
            {(['collar', 'pet'] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={`relative rounded-full px-3 py-1 transition ${view === v ? 'text-ink' : 'text-ink/50'}`}>
                {view === v && <motion.span layoutId="stageview" className="absolute inset-0 rounded-full bg-yellow" />}
                <span className="relative">{v === 'collar' ? 'Collar' : `Puesto en ${pet?.name}`}</span>
              </button>
            ))}
          </div>
        )}
        <div className="absolute top-3 left-3 flex items-center gap-2 rounded-full border-2 border-ink bg-white/90 px-3 py-1.5 font-display text-sm backdrop-blur md:top-5 md:left-5 md:text-base">
          {pet ? speciesEmoji(pet.species) : '✨'} El collar de {petName}
        </div>
        <div className="absolute right-3 bottom-3 rounded-full bg-ink/80 px-3 py-1 text-xs font-semibold text-white md:right-5 md:bottom-5">
          {design.neck_cm} cm · {pieces.reduce((s, p) => s + p.qty, 0)} piezas
        </div>
      </div>

      {/* panel */}
      <div className="flex flex-col">
        <div className="sticky top-[calc(64px+42vh)] z-10 border-b-2 border-ink/10 bg-cream/95 px-4 py-3 backdrop-blur lg:top-[72px] md:px-8">
          <div className="flex gap-1.5">
            {STEPS.map((s, i) => (
              <button key={s.key} onClick={() => go(i)} className="group flex-1" aria-label={s.label}>
                <div className={`h-2 rounded-full transition-all ${i <= step ? 'bg-pink' : 'bg-ink/10'} ${i === step ? 'ring-2 ring-ink' : ''}`} />
                <span className={`mt-1 hidden text-[11px] font-bold sm:block ${i === step ? 'text-ink' : 'text-ink/40'}`}>{s.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 px-4 py-8 md:px-8">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ type: 'spring', stiffness: 260, damping: 28 }} className="space-y-6">
              {current.key === 'pet' && (
                <>
                  <StepTitle kicker="Paso 1" title="¿Para quién es?">
                    Elegí a tu mascota y usamos su medida y su personalidad para arrancar.
                  </StepTitle>
                  {!user ? (
                    <div className="card space-y-4 bg-blush/50 p-6">
                      <p className="text-lg">Para guardar a tu mascota y enviar el pedido necesitás una cuenta. Tarda un minuto.</p>
                      <div className="flex flex-wrap gap-3">
                        <Link to="/ingresar?next=/disenar" className="btn btn-primary">
                          Crear cuenta / Ingresar
                        </Link>
                        <button className="btn btn-ghost" onClick={() => go(1)}>
                          Primero quiero jugar →
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {myPets.map((p) => (
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          key={p.id}
                          onClick={() => choosePet(p)}
                          className={`flex items-center gap-3 rounded-3xl border-2 p-4 text-left transition ${petId === p.id ? 'border-ink bg-yellow shadow-[4px_4px_0_0_var(--color-ink)]' : 'border-ink/15 bg-white hover:border-ink/50'}`}
                        >
                          <PetAvatar pet={p} className="size-16 shrink-0 overflow-hidden rounded-full ring-2 ring-ink" />
                          <span>
                            <span className="block font-display text-2xl">{p.name}</span>
                            <span className="text-sm text-ink/60">{[p.breed, p.neck_cm && `${p.neck_cm} cm`].filter(Boolean).join(' · ')}</span>
                          </span>
                        </motion.button>
                      ))}
                      <button onClick={() => setAddPet(true)} className="grid min-h-24 place-items-center rounded-3xl border-2 border-dashed border-ink/30 p-4 font-display text-lg transition hover:border-ink hover:bg-white">
                        + {myPets.length ? 'Otra mascota' : 'Agregar mi mascota'}
                      </button>
                    </div>
                  )}
                </>
              )}

              {current.key === 'style' && (
                <>
                  <StepTitle kicker="Paso 2" title={`¿Qué estilo va con ${petName}?`} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    {(
                      [
                        { v: 'cuentas', t: 'Cuentas', d: 'Bolitas, pases y pasantes en la secuencia que quieras. Máximo color.', e: '📿', c: 'bg-pink' },
                        { v: 'trenzado', t: 'Trenzado', d: 'Hilos de colores trenzados a mano, con pasantes al frente.', e: '🧶', c: 'bg-teal' },
                      ] as const
                    ).map((o) => (
                      <motion.button
                        whileHover={{ y: -4 }}
                        whileTap={{ scale: 0.97 }}
                        key={o.v}
                        onClick={() => set({ style: o.v })}
                        className={`rounded-3xl border-2 border-ink p-6 text-left transition ${design.style === o.v ? `${o.c} shadow-[6px_6px_0_0_var(--color-ink)]` : 'bg-white opacity-70 hover:opacity-100'}`}
                      >
                        <span className="text-5xl">{o.e}</span>
                        <span className="mt-3 block font-display text-3xl">{o.t}</span>
                        <span className="mt-2 block text-ink/75">{o.d}</span>
                        {site.pricing.show_prices && (o.v === 'cuentas' ? site.pricing.base_cuentas : site.pricing.base_trenzado) > 0 && (
                          <span className="mt-3 block font-bold">desde {money(o.v === 'cuentas' ? site.pricing.base_cuentas : site.pricing.base_trenzado, site.pricing.currency)}</span>
                        )}
                      </motion.button>
                    ))}
                  </div>
                </>
              )}

              {current.key === 'size' && (
                <>
                  <StepTitle kicker="Paso 3" title="La medida justa">
                    {pet?.neck_cm ? `Usamos los ${pet.neck_cm} cm que cargaste para ${pet.name}. Podés ajustarlo.` : 'Medí el cuello dejando lugar para dos dedos.'}
                  </StepTitle>
                  <div className="card p-6">
                    <div className="text-center font-display text-7xl font-bold">
                      {design.neck_cm}
                      <span className="text-3xl text-ink/50"> cm</span>
                    </div>
                    <input type="range" min={15} max={70} step={0.5} value={design.neck_cm} onChange={(e) => set({ neck_cm: Number(e.target.value) })} className="mt-6 w-full accent-pink" aria-label="Contorno de cuello" />
                    <div className="mt-2 flex justify-between text-xs font-bold text-ink/50">
                      <span>Mini</span>
                      <span>Mediano</span>
                      <span>Gigante</span>
                    </div>
                  </div>
                  <p className="text-sm text-ink/60">El collar se hace con un poquito más de largo para que quede cómodo. Mirá cómo cambia la cantidad de cuentas arriba.</p>
                </>
              )}

              {current.key === 'pattern' && design.style === 'cuentas' && (
                <>
                  <StepTitle kicker="Paso 4" title="Armá tu secuencia">
                    Tocá las piezas en el orden que quieras. La secuencia se repite alrededor del collar.
                  </StepTitle>
                  <div className="card p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold">
                        Tu secuencia ({design.pattern.length}/{MAX_PATTERN})
                      </span>
                      <div className="flex gap-2">
                        <button onClick={surprise} className="btn btn-yellow btn-sm">
                          🎲 Sorprendeme
                        </button>
                        {design.pattern.length > 0 && (
                          <button onClick={() => set({ pattern: [] })} className="btn btn-ghost btn-sm">
                            Vaciar
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 flex min-h-16 flex-wrap items-center gap-2">
                      <AnimatePresence>
                        {design.pattern.map((id, i) => {
                          const it = catalogById[id]
                          if (!it) return null
                          return (
                            <motion.button
                              layout
                              key={`${id}-${i}`}
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              exit={{ scale: 0 }}
                              onClick={() => set({ pattern: design.pattern.filter((_, j) => j !== i) })}
                              className="group relative"
                              title={`Quitar ${it.name}`}
                            >
                              <Swatch item={it} size={60} />
                              <span className="absolute -top-1 -right-1 hidden size-5 place-items-center rounded-full bg-orange text-xs font-bold text-white group-hover:grid">×</span>
                            </motion.button>
                          )
                        })}
                      </AnimatePresence>
                      {design.pattern.length === 0 && <span className="text-sm text-ink/40">Todavía vacía: elegí piezas abajo 👇</span>}
                    </div>
                  </div>
                  <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                    {finishes.map((f) => (
                      <button key={f} className="chip shrink-0 capitalize" data-on={filter === f} onClick={() => setFilter(f)}>
                        {f === 'todas' ? 'Todas' : f === 'pases' ? 'Pases' : finishName(f)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                    {shownBeads.map((b) => (
                      <PieceButton
                        key={b.id}
                        item={b}
                        count={design.pattern.filter((x) => x === b.id).length}
                        onClick={() => (design.pattern.length >= MAX_PATTERN ? toast(`Máximo ${MAX_PATTERN} piezas en la secuencia`, 'error') : set({ pattern: [...design.pattern, b.id] }))}
                      />
                    ))}
                  </div>
                </>
              )}

              {current.key === 'pattern' && design.style === 'trenzado' && (
                <>
                  <StepTitle kicker="Paso 4" title="Colores del trenzado">
                    Elegí dos hilos, uno para cada lado del tejido. Si repetís el color, sale de un solo color.
                  </StepTitle>
                  {[0, 1].map((slot) => (
                    <div key={slot}>
                      <span className="label">Hilo {slot + 1}</span>
                      <div className="flex flex-wrap gap-2">
                        {BRAID_COLORS.map((c) => (
                          <button
                            key={c.hex}
                            title={c.name}
                            onClick={() => {
                              const next = design.braid_colors.slice(0, 2)
                              while (next.length < 2) next.push(next[0] ?? c.hex)
                              next[slot] = c.hex
                              set({ braid_colors: next })
                            }}
                            className={`size-11 rounded-full ring-2 transition ${design.braid_colors[slot] === c.hex ? 'scale-110 ring-ink ring-offset-2' : 'ring-ink/20 hover:scale-105'}`}
                            style={{ background: `repeating-linear-gradient(55deg, rgba(255,255,255,.22) 0 2px, transparent 2px 5px), repeating-linear-gradient(-55deg, rgba(0,0,0,.18) 0 2px, transparent 2px 5px), radial-gradient(circle at 35% 30%, color-mix(in srgb, ${c.hex} 75%, white), ${c.hex} 55%, color-mix(in srgb, ${c.hex} 70%, black))` }}
                            aria-label={c.name}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </>
              )}

              {current.key === 'front' && (
                <>
                  <StepTitle kicker="Paso 5" title="Las estrellas del frente">
                    Hasta {MAX_FEATURES} pasantes en el centro del collar. Tocá de nuevo para sacarlos.
                  </StepTitle>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {features.map((f) => {
                      const count = design.feature_ids.filter((x) => x === f.id).length
                      return (
                        <PieceButton
                          key={f.id}
                          item={f}
                          count={count}
                          selected={count > 0}
                          onClick={() => {
                            if (design.feature_ids.length >= MAX_FEATURES) return toast(`Máximo ${MAX_FEATURES} pasantes`, 'error')
                            const mid = Math.floor(design.feature_ids.length / 2)
                            const next = [...design.feature_ids]
                            next.splice(mid, 0, f.id)
                            set({ feature_ids: next })
                          }}
                        />
                      )
                    })}
                  </div>
                  {design.feature_ids.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold">Al frente:</span>
                      {design.feature_ids.map((id, i) => (
                        <button key={i} onClick={() => set({ feature_ids: design.feature_ids.filter((_, j) => j !== i) })} className="chip" data-on>
                          {catalogById[id]?.name.replace('Pasante ', '')} ×
                        </button>
                      ))}
                    </div>
                  )}
                  <button onClick={() => set({ feature_ids: [] })} className="text-sm font-semibold text-blue">
                    Prefiero sin pasantes
                  </button>
                </>
              )}

              {current.key === 'details' && (
                <>
                  <StepTitle kicker="Paso 6" title="El toque final" />
                  <div>
                    <label className="label" htmlFor="engr">¿Le sumamos su nombre?</label>
                    <input id="engr" className="input font-display text-xl" maxLength={14} placeholder={pet?.name ?? 'Ej: MUNA'} value={design.engraving} onChange={(e) => set({ engraving: e.target.value })} />
                    <p className="mt-1 text-xs text-ink/50">Opcional. Te confirmamos cómo queda según las letras disponibles.</p>
                  </div>
                  <div>
                    <label className="label" htmlFor="dnotes">Notas para nosotras</label>
                    <textarea id="dnotes" className="input" rows={4} placeholder="Ej: que el verde sea bien flúor, es para regalo, lo necesito para el 20…" value={design.notes} onChange={(e) => set({ notes: e.target.value })} />
                  </div>
                </>
              )}

              {current.key === 'review' && (
                <>
                  <StepTitle kicker="¡Listo!" title={`El collar de ${petName}`} />
                  <div className="card space-y-3 p-6">
                    <Row k="Estilo" v={design.style === 'trenzado' ? 'Trenzado' : 'Cuentas'} />
                    <Row k="Medida" v={`${design.neck_cm} cm`} />
                    {design.style === 'trenzado' ? (
                      <Row
                        k="Hilos"
                        v={
                          <span className="flex gap-1">
                            {design.braid_colors.slice(0, 2).map((c, i) => (
                              <span key={i} className="size-6 rounded-full ring-2 ring-ink/20" style={{ background: c }} />
                            ))}
                          </span>
                        }
                      />
                    ) : (
                      <Row
                        k="Secuencia"
                        v={
                          <span className="flex flex-wrap justify-end gap-1">
                            {design.pattern.map((id, i) => catalogById[id] && <Swatch key={i} item={catalogById[id]} size={24} />)}
                          </span>
                        }
                      />
                    )}
                    {design.feature_ids.length > 0 && <Row k="Pasantes" v={design.feature_ids.map((id) => catalogById[id]?.name.replace('Pasante ', '')).join(', ')} />}
                    {design.engraving && <Row k="Nombre" v={design.engraving} />}
                    <details className="pt-2">
                      <summary className="cursor-pointer text-sm font-bold text-blue">Ver lista de piezas ({pieces.reduce((s, p) => s + p.qty, 0)})</summary>
                      <ul className="mt-2 space-y-1 text-sm">
                        {pieces.map((p) => (
                          <li key={p.item.id} className="flex items-center gap-2">
                            <Swatch item={p.item} size={18} /> {p.qty} × {p.item.name}
                          </li>
                        ))}
                      </ul>
                    </details>
                    {site.pricing.show_prices && total > 0 && (
                      <div className="flex items-center justify-between border-t-2 border-dashed border-ink/15 pt-3">
                        <span className="font-bold">Estimado</span>
                        <span className="font-display text-3xl">{money(total, site.pricing.currency)}</span>
                      </div>
                    )}
                  </div>
                  {!pet && user && <p className="rounded-2xl bg-yellow/40 p-3 text-sm">Tip: elegí a tu mascota en el paso 1 así tenemos todos sus datos.</p>}
                  <button onClick={send} disabled={busy} className="btn btn-primary w-full text-xl">
                    {busy ? 'Enviando…' : user ? 'Enviar pedido 💌' : 'Crear cuenta y enviar 💌'}
                  </button>
                  <p className="text-center text-sm text-ink/55">Revisamos tu diseño y te escribimos para confirmar precio y entrega.</p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {current.key !== 'review' && (
          <div className="sticky bottom-0 z-10 flex gap-3 border-t-2 border-ink bg-white/95 px-4 py-3 backdrop-blur md:px-8">
            <button onClick={() => go(step - 1)} disabled={step === 0} className="btn btn-ghost">
              ←
            </button>
            <button onClick={() => go(step + 1)} disabled={!canNext} className="btn btn-blue flex-1 text-lg">
              {step === 0 && !petId && user ? 'Seguir sin elegir' : 'Siguiente'} →
            </button>
          </div>
        )}
      </div>

      <Modal open={addPet} onClose={() => setAddPet(false)} title="Nueva mascota">
        <PetForm
          onCancel={() => setAddPet(false)}
          onSaved={(p) => {
            setAddPet(false)
            setMyPets((x) => [...x, p])
            choosePet(p)
          }}
        />
      </Modal>
    </div>
  )
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-ink/60">{k}</span>
      <span className="text-right font-semibold">{v}</span>
    </div>
  )
}
