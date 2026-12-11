import { AnimatePresence, motion } from 'framer-motion'
import { lazyFresh } from '../lib/lazy'
import { shrinkPhoto } from '../lib/photo'
import { Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DijeCloseup from '../components/DijeCloseup'
import Modal from '../components/Modal'
import PetAvatar from '../components/PetAvatar'
import PatternTray from '../components/PatternTray'
import PetForm, { speciesEmoji } from '../components/PetForm'
import Swatch, { finishName } from '../components/Swatch'
import { toast } from '../components/Toast'
import { auth as authApi, discounts, newOrderCode, orders, pets as petsApi, stockAlerts, uploadImage } from '../lib/api'
import { BRAID_COLORS, DIJE_COLORS, NEUTRAL_CORD } from '../lib/defaults'
import { isAvailable, unavailableIn } from '../lib/availability'
import { GLITTER_AMOUNTS, GLITTER_COLORS, GLITTER_KINDS, MAX_GLITTER_COLORS, glitterText } from '../lib/glitter'
import { MAX_BEADS, dijeAvailable, estimate, priceOf, styleName, money, pieceCounts, summarize } from '../lib/order'
import type { CatalogItem, DiscountCheck, Pet } from '../lib/types'
import { surprisePattern } from '../lib/surprise'
import { useApp } from '../store/app'
import { useDesign } from '../store/design'
import type { Focus } from '../three/CollarStage'

const CollarStage = lazyFresh(() => import('../three/CollarStage'))
const TryOn = lazyFresh(() => import('../three/TryOn'))

const STEPS: { key: string; label: string; focus: Focus }[] = [
  { key: 'pet', label: 'Mascota', focus: 'all' },
  { key: 'style', label: 'Estilo', focus: 'all' },
  { key: 'size', label: 'Medida', focus: 'top' },
  { key: 'pattern', label: 'Mostacillas', focus: 'top' },
  { key: 'details', label: 'Dije', focus: 'top' },
  { key: 'review', label: 'Resumen', focus: 'all' },
]
const MAX_PATTERN = MAX_BEADS
/** a colour swatch that looks like woven cord */
const cordBg = (hex: string) =>
  `repeating-linear-gradient(55deg, rgba(255,255,255,.22) 0 2px, transparent 2px 5px), repeating-linear-gradient(-55deg, rgba(0,0,0,.18) 0 2px, transparent 2px 5px), radial-gradient(circle at 35% 30%, color-mix(in srgb, ${hex} 75%, white), ${hex} 55%, color-mix(in srgb, ${hex} 70%, black))`

function StepTitle({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return (
    <div>
      <p className="font-bold text-pink">{kicker}</p>
      <h2 className="h-display mt-1 text-4xl font-bold md:text-5xl">{title}</h2>
      {children && <p className="mt-3 text-ink/65">{children}</p>}
    </div>
  )
}

function PieceButton({ item, onClick, count, selected, onNotify }: { item: CatalogItem; onClick: () => void; count?: number; selected?: boolean; onNotify?: () => void }) {
  const out = item.stock === 0
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.9 }}
      onClick={out ? onNotify : onClick}
      className={`relative flex flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center transition ${selected ? 'border-ink/10 bg-yellow' : 'border-ink/10 bg-white hover:border-ink/50'}`}
    >
      <span className={out ? 'opacity-40 grayscale' : ''}>
        <Swatch item={item} size={60} />
      </span>
      <span className="text-xs leading-tight font-semibold">{item.name.replace(/^(Pase|Pasante) /, '')}</span>
      {out && <span className="rounded-full bg-orange px-2 py-0.5 text-[11px] font-bold text-white">Sin stock · Avisame</span>}
      {!!count && <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-pink text-xs font-bold ring-2 ring-white">{count}</span>}
    </motion.button>
  )
}

/** "Avisame cuando vuelva": leaves an email for a piece without stock */
function NotifyForm({ item, onDone }: { item: CatalogItem; onDone: () => void }) {
  const user = useApp((s) => s.user)
  const [email, setEmail] = useState(user?.email ?? '')
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await stockAlerts.add(item.id, email)
          toast('¡Listo! Te avisamos apenas vuelva 💌')
          onDone()
        } catch (err) {
          toast((err as Error).message, 'error')
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="flex items-center gap-3">
        <Swatch item={item} size={56} />
        <p className="text-ink/70">
          <b className="text-ink">{item.name}</b> se nos agotó. Dejanos tu email y te escribimos cuando vuelva.
        </p>
      </div>
      <input type="email" inputMode="email" required className="input text-base" placeholder="tu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="btn btn-primary w-full" disabled={busy}>
        {busy ? 'Guardando…' : 'Avisame cuando vuelva'}
      </button>
    </form>
  )
}

export default function Builder() {
  const { user, catalog, catalogById, site } = useApp()
  const has = (k: Parameters<typeof isAvailable>[1], v: string) => isAvailable(site, k, v)
  const outBg = (bg: string, ok: boolean) => (ok ? bg : `linear-gradient(135deg, transparent 45%, #2b1838 46% 54%, transparent 55%), ${bg}`)
  const { design, set, petId, setPet, step, setStep } = useDesign()
  const [myPets, setMyPets] = useState<Pet[]>([])
  const [addPet, setAddPet] = useState(false)
  const [filter, setFilter] = useState<string>('todas')
  const [busy, setBusy] = useState(false)
  const [notifyFor, setNotifyFor] = useState<CatalogItem | null>(null)
  /** discount code the customer validated at the summary step */
  const [promo, setPromo] = useState<Extract<DiscountCheck, { ok: true }> | null>(null)
  const nav = useNavigate()

  useEffect(() => {
    if (user) petsApi.mine().then(setMyPets).catch(() => {})
    else setMyPets([])
  }, [user])

  const pet = myPets.find((p) => p.id === petId) ?? null
  const [view, setView] = useState<'collar' | 'pet'>('collar')
  const [localPhoto, setLocalPhoto] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const photo = pet?.photo_url ?? localPhoto
  const onPhoto = async (f: File | undefined) => {
    if (!f) return
    setUploading(true)
    try {
      const small = await shrinkPhoto(f)
      if (pet && user) {
        const url = await uploadImage(small, 'pets')
        const saved = await petsApi.save({ ...pet, photo_url: url })
        setMyPets((ps) => ps.map((p) => (p.id === saved.id ? saved : p)))
      } else {
        setLocalPhoto(await new Promise<string>((res) => {
          const r = new FileReader()
          r.onload = () => res(r.result as string)
          r.readAsDataURL(small)
        }))
      }
    } catch (e) {
      toast((e as Error).message || 'No pudimos cargar la foto')
    } finally {
      setUploading(false)
    }
  }
  // designs saved before pasantes joined the row: move them into the middle of it (keeping the 10 limit)
  useEffect(() => {
    if (!design.feature_ids.length) return
    const mid = Math.ceil(design.pattern.length / 2)
    set({ pattern: [...design.pattern.slice(0, mid), ...design.feature_ids, ...design.pattern.slice(mid)].slice(0, MAX_PATTERN), feature_ids: [] })
  }, [design.feature_ids, design.pattern, set])
  const petName = pet?.name ?? 'tu mascota'
  const active = catalog.filter((i) => i.active)
  // cuentas, pases and pasantes are all pieces of the same row (max 10 between all of them)
  const beads = active.filter((i) => i.category === 'cuenta' || i.category === 'pase' || i.category === 'pasante')
  const group = (b: CatalogItem) => (b.category === 'pase' ? 'pases' : b.category === 'pasante' ? 'pasantes' : b.finish ?? 'plastica')
  const finishes = ['todas', ...new Set(beads.map(group))]
  const shownBeads = beads.filter((b) => filter === 'todas' || group(b) === filter)
  const total = useMemo(() => estimate(design, catalogById, site.pricing), [design, catalogById, site.pricing])
  const pieces = useMemo(() => pieceCounts(design, catalogById), [design, catalogById])
  // the price changed (other style, dije on/off): check the code again for the new amount
  const promoCode = promo?.code
  useEffect(() => {
    if (!promoCode) return
    let live = true
    discounts
      .check(promoCode, total)
      .then((r) => {
        if (!live) return
        setPromo(r.ok ? r : null)
        if (!r.ok) toast(`Sacamos el código ${promoCode}: ${r.message}`, 'error')
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [promoCode, total])
  const finalTotal = promo ? promo.total : total

  const go = (n: number) => {
    setStep(Math.max(0, Math.min(STEPS.length - 1, n)))
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function choosePet(p: Pet) {
    setPet(p.id)
    if (p.neck_cm) set({ neck_cm: p.neck_cm, neck_set: true })
    if (!design.engraving) set({ engraving: p.name })
    if (p.favorite_color && design.style === 'trenzado') set({ braid_colors: [p.favorite_color, design.braid_colors[1] && design.braid_colors[1] !== NEUTRAL_CORD ? design.braid_colors[1] : p.favorite_color] })
  }

  function surprise() {
    set({ pattern: surprisePattern(catalog.filter((i) => i.stock !== 0), design.braid_colors[0] ?? '#ffffff', MAX_PATTERN) })
  }

  async function send() {
    if (!user) {
      toast('Creá tu cuenta para enviar el pedido. Tu diseño queda guardado 💾')
      nav('/ingresar?next=/disenar')
      return
    }
    if (!design.neck_set) {
      go(STEPS.findIndex((s) => s.key === 'size'))
      return toast('Falta la medida del cuello', 'error')
    }
    if (design.braid_colors.includes(NEUTRAL_CORD)) {
      go(STEPS.findIndex((s) => s.key === 'pattern'))
      return toast('Falta elegir el color del hilo', 'error')
    }
    const missing = unavailableIn(design, site)
    if (missing.length) {
      go(STEPS.findIndex((s) => s.key === (missing[0] === 'un color de hilo' ? 'pattern' : 'details')))
      return toast(`Se nos acabó ${missing.join(' y ')}: elegí otro, porfa 🙏`, 'error')
    }
    const dijeOn = design.dije && dijeAvailable(design.style, site.pricing)
    const phone = (design.dije_phone ?? user.phone ?? '').trim()
    if (dijeOn && !phone) {
      go(STEPS.findIndex((s) => s.key === 'details'))
      return toast('Necesitamos tu teléfono para el dorso del dije', 'error')
    }
    if (dijeOn && !design.engraving.trim()) {
      go(STEPS.findIndex((s) => s.key === 'details'))
      return toast('Escribí el nombre de tu mascota para el dije', 'error')
    }
    // an account without a phone keeps this one as its contact too
    if (dijeOn && !user.phone) await authApi.updateProfile({ phone }).catch(() => {})
    setBusy(true)
    try {
      const final = dijeOn ? { ...design, dije_phone: phone } : design
      const code = newOrderCode()
      const summary = summarize(final, catalogById, pet, user, total, site, code, promo && { code: promo.code, amount: promo.discount })
      const o = await orders.create({ code, pet_id: pet?.id ?? null, pet_snapshot: pet, customer_snapshot: { full_name: user.full_name, email: user.email, phone: user.phone || phone, city: user.city }, design: final, summary, total, discount_code: promo?.code ?? null })
      nav(`/pedido/${o.id}`)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const current = STEPS[step]
  const needsNeck = current.key === 'size' && !design.neck_set // both styles need the neck measure
  const needsColor = current.key === 'pattern' && design.braid_colors.includes(NEUTRAL_CORD)
  const canNext = !needsNeck && !needsColor

  return (
    <div className="lg:grid lg:min-h-[calc(100vh-72px)] lg:grid-cols-[1.25fr_1fr]">
      {/* 3D stage */}
      <div className="sticky top-[64px] z-10 h-[42vh] overflow-hidden border-b-2 border-ink/10 stage-bg lg:top-[72px] lg:h-[calc(100vh-72px)] lg:border-r-2 lg:border-b-0">
        <Suspense fallback={null}>
          {view === 'pet' && photo ? (
            <TryOn className="relative size-full" photo={photo} design={design} byId={catalogById} phone={design.dije_phone ?? user?.phone} storageKey={pet?.id ?? 'local'} />
          ) : view === 'pet' ? (
            <div className="grid size-full place-items-center p-6 text-center">
              <label className="flex max-w-xs cursor-pointer flex-col items-center gap-3 rounded-[28px] border-2 border-dashed border-ink/40 bg-white/70 px-6 py-8 backdrop-blur transition hover:border-pink">
                <span className="text-4xl">📸</span>
                <span className="font-extrabold text-lg">Subí una foto de {petName}</span>
                <span className="text-sm text-ink/60">De frente, con el cuello a la vista. Te mostramos el collar puesto y lo acomodás con el dedo.</span>
                <span className="btn-primary mt-1 px-5 py-2 text-sm">{uploading ? 'Cargando…' : 'Elegir foto'}</span>
                <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => onPhoto(e.target.files?.[0])} />
              </label>
            </div>
          ) : (
            <CollarStage className="relative size-full cursor-grab active:cursor-grabbing" design={design} byId={catalogById} phone={design.dije_phone ?? user?.phone} focus={current.focus} spin={current.key === 'review'} confetti={current.key === 'review'} />
          )}
        </Suspense>
        {(
          <div className="absolute top-3 right-3 z-10 flex rounded-full sm:top-14 sm:right-auto sm:left-3 md:top-[68px] md:left-5 lg:top-5 lg:right-5 lg:left-auto border-2 border-ink/10 bg-white/90 p-1 text-sm font-bold backdrop-blur">
            {(['collar', 'pet'] as const).map((v) => (
              <button key={v} onClick={() => setView(v)} className={`relative rounded-full px-3 py-1 transition ${view === v ? 'text-ink' : 'text-ink/50'}`}>
                {view === v && <motion.span layoutId="stageview" className="absolute inset-0 rounded-full bg-yellow" />}
                <span className="relative">{v === 'collar' ? 'Collar' : pet ? `Puesto en ${pet.name}` : 'En tu mascota'}</span>
              </button>
            ))}
          </div>
        )}
        <div className="absolute top-3 left-3 z-10 hidden items-center gap-2 rounded-full sm:flex border-2 border-ink/10 bg-white/90 px-3 py-1.5 font-extrabold text-sm backdrop-blur md:top-5 md:left-5 md:text-base">
          {pet ? speciesEmoji(pet.species) : '✨'} El collar de {petName}
        </div>
        {view === 'pet' && photo && (
          <label className="absolute top-14 right-3 z-10 cursor-pointer sm:top-[100px] sm:right-auto sm:left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold backdrop-blur md:top-[116px] md:left-5 lg:top-[68px] lg:right-5 lg:left-auto">
            {uploading ? 'Cargando…' : 'Cambiar foto'}
            <input type="file" accept="image/*" className="hidden" disabled={uploading} onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
        )}
        {/* on the pet photo the adjust controls live at the bottom, so the note goes up top there */}
        <div className={`pointer-events-none absolute z-10 rounded-2xl bg-white/85 px-3 py-1 text-[11px] font-semibold text-ink/70 backdrop-blur md:text-xs ${view === 'pet' && photo ? 'top-14 left-3 sm:top-[140px] md:top-[156px] md:left-5 lg:top-[110px] lg:right-5 lg:left-auto' : 'bottom-3 left-3 max-w-[60%] md:bottom-5 md:left-5'}`}>
          Vista previa en 3D<span className={view === 'pet' && photo ? 'hidden' : 'hidden sm:inline'}> · el collar real, hecho a mano, puede variar un poco en colores y detalles</span>
        </div>
        <div className={`absolute right-3 bottom-3 rounded-full bg-ink/80 ${view === 'pet' ? 'hidden' : ''} px-3 py-1 text-xs font-semibold text-white md:right-5 md:bottom-5`}>
          {design.neck_cm} cm · {pieces.reduce((s, p) => s + p.qty, 0)} piezas
        </div>
      </div>

      {/* panel */}
      <div className="flex flex-col">
        <div className="sticky top-[calc(64px+42vh)] z-10 border-b-2 border-ink/10 bg-cream/95 px-4 py-3 backdrop-blur lg:top-[72px] md:px-8">
          <div className="flex gap-1.5">
            {STEPS.map((s, i) => (
              <button key={s.key} onClick={() => go(i)} className="group flex-1" aria-label={s.label}>
                <div className={`h-2 rounded-full transition-all ${i <= step ? 'bg-pink' : 'bg-ink/10'} ${i === step ? 'bg-pink ring-2 ring-pink/40 ring-offset-1' : ''}`} />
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
                          Primero quiero diseñarlo →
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
                          className={`flex items-center gap-3 rounded-3xl border-2 p-4 text-left transition ${petId === p.id ? 'border-ink/10 bg-yellow shadow-[0_10px_30px_-14px_rgba(43,24,56,.25)]' : 'border-ink/15 bg-white hover:border-ink/50'}`}
                        >
                          <PetAvatar pet={p} className="size-16 shrink-0 overflow-hidden rounded-full ring-2 ring-white" />
                          <span>
                            <span className="block font-extrabold text-2xl">{p.name}</span>
                            <span className="text-sm text-ink/60">{[p.breed, p.neck_cm && `${p.neck_cm} cm`].filter(Boolean).join(' · ')}</span>
                          </span>
                        </motion.button>
                      ))}
                      <button onClick={() => setAddPet(true)} className="grid min-h-24 place-items-center rounded-3xl border-2 border-dashed border-ink/30 p-4 font-extrabold text-lg transition hover:border-ink/10 hover:bg-white">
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
                        { v: 'trenzado', t: 'Trenzado', d: 'Paracord trenzado a mano en dos colores, con tus mostacillas al frente.', e: '🧶', c: 'bg-teal' },
                        { v: 'cuentas', t: 'Regulable', d: 'Cordón regulable de un color, liviano y con tus mostacillas al frente.', e: '📿', c: 'bg-pink' },
                      ] as const
                    ).map((o) => (
                      <motion.button
                        whileHover={{ y: -4 }}
                        whileTap={{ scale: 0.97 }}
                        key={o.v}
                        onClick={() => set({ style: o.v })}
                        className={`rounded-3xl border-2 border-ink/10 p-6 text-left transition ${design.style === o.v ? `${o.c} shadow-[0_10px_30px_-14px_rgba(43,24,56,.25)]` : 'bg-white opacity-70 hover:opacity-100'}`}
                      >
                        <span className="text-5xl">{o.e}</span>
                        <span className="mt-3 block font-extrabold text-3xl">{o.t}</span>
                        <span className="mt-2 block text-ink/75">{o.d}</span>
                        {site.pricing.show_prices && priceOf(o.v, false, site.pricing) > 0 && <span className="mt-3 block font-bold">desde {money(priceOf(o.v, false, site.pricing), site.pricing.currency)}</span>}
                      </motion.button>
                    ))}
                  </div>
                </>
              )}

              {current.key === 'size' && (
                <>
                  <StepTitle kicker="Paso 3" title="La medida justa">
                    {design.style === 'trenzado'
                      ? 'Obligatoria: el trenzado lleva broche atrás y no se agranda. Medí el cuello con un centímetro, dejando lugar para dos dedos.'
                      : 'Obligatoria también: el regulable se agranda y achica con los nudos, pero lo armamos a partir de la medida del cuello.'}
                    {pet?.neck_cm ? ` Cargaste ${pet.neck_cm} cm para ${pet.name}.` : ''}
                  </StepTitle>
                  <div className="card p-6">
                    <div className="text-center font-extrabold text-7xl font-bold">
                      {String(design.neck_cm).replace('.', ',')}
                      <span className="text-3xl text-ink/50"> cm</span>
                    </div>
                    <input type="range" min={15} max={70} step={0.5} value={design.neck_cm} onChange={(e) => set({ neck_cm: Number(e.target.value), neck_set: true })} className="mt-6 w-full accent-pink" aria-label="Contorno de cuello" />
                    <div className="mt-4 flex items-center justify-center gap-2">
                      <label htmlFor="neck" className="text-sm font-bold">Escribila:</label>
                      <NeckInput value={design.neck_set ? design.neck_cm : null} onChange={(neck_cm) => set({ neck_cm, neck_set: true })} />
                      <span className="text-sm text-ink/60">cm</span>
                    </div>
                    <div className="mt-2 flex justify-between text-xs font-bold text-ink/50">
                      <span>Mini</span>
                      <span>Mediano</span>
                      <span>Gigante</span>
                    </div>
                  </div>
                  <p className="text-sm text-ink/60">El collar se hace con un poquito más de largo para que quede cómodo. Mirá cómo cambia la cantidad de cuentas arriba.</p>
                </>
              )}

              {current.key === 'pattern' && (
                <>
                  <StepTitle kicker="Paso 4" title="Elegí tus mostacillas">
                    Hasta {MAX_PATTERN} piezas entre cuentas, pases y pasantes, en el orden que quieras: van al frente del collar. Podés poner menos, o dejarlo en nuestras manos con Sorprendeme.
                  </StepTitle>
                  {design.style === 'cuentas' ? (
                    <div>
                      <span className="label">Color del cordón</span>
                      <div className="flex flex-wrap gap-2">
                        {BRAID_COLORS.map((c) => (
                          <button key={c.hex} title={has('cord', c.hex) ? c.name : `${c.name}: sin stock por ahora`} aria-label={c.name} disabled={!has('cord', c.hex)} onClick={() => set({ braid_colors: [c.hex, design.braid_colors[1] && design.braid_colors[1] !== NEUTRAL_CORD ? design.braid_colors[1] : c.hex] })} className={`size-11 rounded-full ring-2 transition ${design.braid_colors[0] === c.hex ? 'scale-110 ring-blue ring-offset-2' : 'ring-ink/20 hover:scale-105'} disabled:cursor-not-allowed disabled:opacity-35`} style={{ background: outBg(cordBg(c.hex), has('cord', c.hex)) }} />
                        ))}
                      </div>
                    </div>
                  ) : (
                    [0, 1].map((slot) => (
                      <div key={slot}>
                        <span className="label">Hilo {slot + 1}</span>
                        <div className="flex flex-wrap gap-2">
                          {BRAID_COLORS.map((c) => (
                            <button
                              key={c.hex}
                              title={has('cord', c.hex) ? c.name : `${c.name}: sin stock por ahora`}
                              aria-label={c.name}
                              disabled={!has('cord', c.hex)}
                              onClick={() => {
                                const next = design.braid_colors.slice(0, 2)
                                while (next.length < 2) next.push(next[0] ?? c.hex)
                                next[slot] = c.hex
                                // the first pick dyes both threads; a second pick makes it two-colour
                                if (next[1 - slot] === NEUTRAL_CORD) next[1 - slot] = c.hex
                                set({ braid_colors: next })
                              }}
                              className={`size-11 rounded-full ring-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${design.braid_colors[slot] === c.hex ? 'scale-110 ring-blue ring-offset-2' : 'ring-ink/20 hover:scale-105'}`}
                              style={{ background: outBg(cordBg(c.hex), has('cord', c.hex)) }}
                            />
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                  <div className="card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold whitespace-nowrap">
                        Tus piezas ({design.pattern.length}/{MAX_PATTERN})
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
                    <PatternTray pattern={design.pattern} byId={catalogById} onChange={(pattern) => set({ pattern })} />
                    {design.pattern.length > 1 && <p className="mt-2 text-xs text-ink/50">Arrastrá una mostacilla para cambiarla de lugar. Tocala para sacarla.</p>}
                  </div>
                  <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                    {finishes.map((f) => (
                      <button key={f} className="chip shrink-0 capitalize" data-on={filter === f} onClick={() => setFilter(f)}>
                        {f === 'todas' ? 'Todas' : f === 'pases' ? 'Pases' : f === 'pasantes' ? 'Pasantes' : finishName(f)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-5">
                    {shownBeads.map((b) => (
                      <PieceButton
                        key={b.id}
                        item={b}
                        count={design.pattern.filter((x) => x === b.id).length}
                        onClick={() => (design.pattern.length >= MAX_PATTERN ? toast(`Máximo ${MAX_PATTERN} piezas`, 'error') : set({ pattern: [...design.pattern, b.id] }))}
                        onNotify={() => setNotifyFor(b)}
                      />
                    ))}
                  </div>
                </>
              )}

              {current.key === 'details' && (
                <>
                  <StepTitle kicker="Paso 5" title="¿Le ponemos dije?">
                    Un dije de resina con el nombre de {petName}: huesito, chapita o flor.
                  </StepTitle>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {[true, false].map((d) => {
                      const soon = d && !dijeAvailable(design.style, site.pricing)
                      const on = design.dije === d && !soon
                      return (
                        <button
                          key={String(d)}
                          disabled={soon}
                          onClick={() => set(d && !design.engraving && pet ? { dije: d, engraving: pet.name } : { dije: d })}
                          className={`relative rounded-3xl border-2 border-ink/10 p-5 text-left transition ${on ? 'bg-yellow shadow-[0_10px_30px_-14px_rgba(43,24,56,.25)]' : 'bg-white'} ${soon ? 'cursor-not-allowed opacity-50' : 'hover:-translate-y-0.5'}`}
                        >
                          <span className="text-4xl">{d ? '🦴' : '✨'}</span>
                          <span className="mt-2 block font-extrabold text-2xl">{d ? 'Con dije' : 'Sin dije'}</span>
                          {soon ? (
                            <span className="mt-2 inline-block rounded-full bg-pink px-3 py-0.5 text-sm font-bold">Próximamente</span>
                          ) : (
                            site.pricing.show_prices && <span className="mt-1 block font-bold">{money(priceOf(design.style, d, site.pricing), site.pricing.currency)}</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                  {design.dije && dijeAvailable(design.style, site.pricing) && (
                    <>
                      <div>
                        <span className="label">Forma</span>
                        <div className="flex flex-wrap gap-2">
                          {(
                            [
                              ['hueso', 'Huesito', '🦴'],
                              ['circulo', 'Chapita', '⚪'],
                              ['flor', 'Flor', '🌼'],
                            ] as const
                          ).map(([v, t, e]) => (
                            <button key={v} disabled={!has('shape', v)} onClick={() => set({ dije_shape: v })} className="chip text-base disabled:cursor-not-allowed disabled:line-through disabled:opacity-40" data-on={(design.dije_shape ?? 'hueso') === v}>
                              {e} {t}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <span className="label">Color del dije</span>
                        <div className="flex flex-wrap gap-2">
                          {DIJE_COLORS.map((c) => (
                            <button key={c.hex} title={has('dije', c.hex) ? c.name : `${c.name}: sin stock por ahora`} aria-label={c.name} disabled={!has('dije', c.hex)} onClick={() => set({ dije_color: c.hex })} className={`size-11 rounded-full ring-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${design.dije_color === c.hex ? 'scale-110 ring-blue ring-offset-2' : 'ring-ink/20 hover:scale-105'}`} style={{ background: outBg(`radial-gradient(circle at 35% 30%, rgba(255,255,255,.7) 0 12%, transparent 30%), ${c.hex}`, has('dije', c.hex)) }} />
                          ))}
                        </div>
                      </div>
                      <div className="card space-y-4 p-4">
                        <figure className="-mx-1 rounded-2xl bg-cream/70 py-3 text-center">
                          <DijeCloseup shape={design.dije_shape ?? 'hueso'} color={design.dije_color} name={design.engraving || pet?.name || 'MUNA'} glitter={design.dije_glitter} className="mx-auto" />
                          <figcaption className="mt-1 text-xs text-ink/50">🔍 Tu dije de cerca · aproximado, cada uno sale único</figcaption>
                        </figure>
                        <div>
                          <span className="label">✨ Glitter adentro de la resina</span>
                          <div className="flex flex-wrap gap-2">
                            <button className="chip text-base" data-on={!design.dije_glitter} onClick={() => set({ dije_glitter: null })}>
                              Sin glitter
                            </button>
                            {GLITTER_KINDS.map((g) => (
                              <button key={g.k} title={has('gkind', g.k) ? g.hint : 'Sin stock por ahora'} disabled={!has('gkind', g.k)} className="chip text-base disabled:cursor-not-allowed disabled:line-through disabled:opacity-40" data-on={design.dije_glitter?.kind === g.k} onClick={() => set({ dije_glitter: { colors: ['holo'], amount: 2, ...design.dije_glitter, kind: g.k } })}>
                                {g.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        {design.dije_glitter && (
                          <>
                            <div>
                              <span className="label">
                                Colores del glitter <span className="font-normal text-ink/50">(hasta {MAX_GLITTER_COLORS})</span>
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {GLITTER_COLORS.map((c) => {
                                  const g = design.dije_glitter!
                                  const on = g.colors.includes(c.k)
                                  return (
                                    <button
                                      key={c.k}
                                      title={has('gcolor', c.k) ? c.name : `${c.name}: sin stock por ahora`}
                                      aria-label={c.name}
                                      aria-pressed={on}
                                      disabled={!has('gcolor', c.k) && !on}
                                      onClick={() => {
                                        const colors = on ? g.colors.filter((x) => x !== c.k) : [...g.colors, c.k].slice(-MAX_GLITTER_COLORS)
                                        set({ dije_glitter: { ...g, colors: colors.length ? colors : [c.k] } })
                                      }}
                                      className={`size-10 rounded-full ring-2 transition disabled:cursor-not-allowed disabled:opacity-35 ${on ? 'scale-110 ring-blue ring-offset-2' : 'ring-ink/20 hover:scale-105'}`}
                                      style={{ background: !has('gcolor', c.k) ? outBg(c.hex === 'holo' ? 'conic-gradient(from 20deg, #ff7ad9, #fff27a, #b8ff8a, #7fd3ff, #c9a2ff, #ff7ad9)' : c.hex, false) : c.hex === 'holo' ? 'conic-gradient(from 20deg, #ff7ad9, #fff27a, #b8ff8a, #7fd3ff, #c9a2ff, #ff7ad9)' : `radial-gradient(circle at 30% 30%, #fff 0 8%, transparent 9%), radial-gradient(circle at 65% 60%, rgba(255,255,255,.8) 0 6%, transparent 7%), ${c.hex}` }}
                                    />
                                  )
                                })}
                              </div>
                            </div>
                            <div>
                              <span className="label">¿Cuánto glitter?</span>
                              <div className="flex gap-1 rounded-full bg-cream p-1">
                                {GLITTER_AMOUNTS.map((a) => (
                                  <button key={a.v} onClick={() => set({ dije_glitter: { ...design.dije_glitter!, amount: a.v } })} className={`flex-1 rounded-full px-3 py-2 text-sm font-bold ${design.dije_glitter!.amount === a.v ? 'bg-white shadow-sm' : 'text-ink/50'}`}>
                                    {a.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                        <div>
                          <label className="label" htmlFor="dijenotes">
                            ¿Algo más para el dije? <span className="font-normal text-ink/50">(opcional)</span>
                          </label>
                          <textarea id="dijenotes" className="input text-base" rows={2} maxLength={300} placeholder="Ej: glitter solo en los bordes, que combine con el collar, una estrellita dorada al lado del nombre…" value={design.dije_notes ?? ''} onChange={(e) => set({ dije_notes: e.target.value })} />
                          <p className="mt-1 text-xs text-ink/50">Cada dije se hace a mano: lo que ves es una idea de cómo queda y lo charlamos con vos por WhatsApp.</p>
                        </div>
                      </div>
                      <div>
                        <label className="label" htmlFor="engr">Nombre de tu mascota</label>
                        <input id="engr" className="input font-extrabold text-xl uppercase" maxLength={8} placeholder={pet?.name ?? 'Ej: MUNA'} value={design.engraving} onChange={(e) => set({ engraving: e.target.value })} />
                        <p className="mt-1 text-xs text-ink/50">Va en mostacillas de letras, como el de Balu. Hasta 8 letras.</p>
                      </div>
                    </>
                  )}
                  {design.dije && dijeAvailable(design.style, site.pricing) && (
                    <div className="card space-y-2 bg-yellow/30 p-4">
                      <label className="label" htmlFor="dphone">📞 Teléfono para atrás del dije</label>
                      <p className="text-sm text-ink/65">Lo imprimimos en un papelito y queda sellado dentro de la resina, por si {petName} se pierde.</p>
                      <input id="dphone" type="tel" inputMode="tel" autoComplete="tel" className="input text-base" placeholder="351 123 4567" value={design.dije_phone ?? user?.phone ?? ''} onChange={(e) => set({ dije_phone: e.target.value.slice(0, 20) })} />
                      <p className="text-xs text-ink/55">{user?.phone ? 'Puede ser otro número que el de tu cuenta: el que quieras que llamen si la encuentran.' : 'El número al que tienen que llamar si la encuentran.'}</p>
                    </div>
                  )}
                  <div>
                    <label className="label" htmlFor="dnotes">Notas para nosotras</label>
                    <textarea id="dnotes" className="input" rows={3} placeholder="Ej: que el verde sea bien flúor, es para regalo, lo necesito para el 20…" value={design.notes} onChange={(e) => set({ notes: e.target.value })} />
                  </div>
                </>
              )}

              {current.key === 'review' && (
                <>
                  <StepTitle kicker="¡Listo!" title={`El collar de ${petName}`} />
                  <div className="card space-y-3 p-6">
                    <Row k="Collar" v={`${styleName(design.style)} ${design.dije && dijeAvailable(design.style, site.pricing) ? 'con dije' : 'sin dije'}`} />
                    <Row k="Medida" v={`${design.neck_cm} cm`} />
                    <Row
                      k={design.style === 'trenzado' ? 'Hilos' : 'Cordón'}
                      v={
                        <span className="flex gap-1">
                          {design.braid_colors.slice(0, design.style === 'trenzado' ? 2 : 1).map((c, i) => (
                            <span key={i} className="size-6 rounded-full ring-2 ring-ink/20" style={{ background: cordBg(c) }} />
                          ))}
                        </span>
                      }
                    />
                    {design.pattern.length > 0 && (
                      <Row
                        k={`Mostacillas (${design.pattern.length})`}
                        v={
                          <span className="flex flex-wrap justify-end gap-1">
                            {design.pattern.map((id, i) => catalogById[id] && <Swatch key={i} item={catalogById[id]} size={28} />)}
                          </span>
                        }
                      />
                    )}
                    {design.feature_ids.length > 0 && <Row k="Pasantes" v={design.feature_ids.map((id) => catalogById[id]?.name.replace('Pasante ', '')).join(', ')} />}
                    {design.dije && design.engraving && <Row k="Nombre en el dije" v={design.engraving.toUpperCase()} />}
                    {design.dije && <Row k="Glitter del dije" v={glitterText(design.dije_glitter)} />}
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
                      <div className="border-t-2 border-dashed border-ink/15 pt-3">
                        {promo && (
                          <>
                            <div className="flex items-center justify-between text-ink/60">
                              <span>Subtotal</span>
                              <span className="font-bold">{money(total, site.pricing.currency)}</span>
                            </div>
                            <div className="flex items-center justify-between text-blue">
                              <span className="font-bold">Código {promo.code}</span>
                              <span className="font-bold">-{money(promo.discount, site.pricing.currency)}</span>
                            </div>
                          </>
                        )}
                        <div className="flex items-center justify-between">
                          <span className="font-bold">Precio</span>
                          <span className="font-extrabold text-3xl">{money(finalTotal, site.pricing.currency)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                  <DiscountBox total={total} applied={promo} onChange={setPromo} showAmounts={site.pricing.show_prices} currency={site.pricing.currency} />
                  <p className="rounded-2xl bg-cream p-3 text-sm text-ink/70">
                    🎨 El collar que ves es una <b>vista previa en 3D</b>, una representación digital de tu diseño. Como cada collar se hace a mano, con cuentas y glitter reales, los colores, tamaños y brillos pueden variar un poco.
                  </p>
                  {!pet && user && <p className="rounded-2xl bg-yellow/40 p-3 text-sm">Tip: elegí a tu mascota en el paso 1 así tenemos todos sus datos.</p>}
                  <button onClick={send} disabled={busy} className="btn btn-primary w-full text-xl">
                    {busy ? 'Enviando…' : user ? 'Enviar pedido 💌' : 'Crear cuenta y enviar 💌'}
                  </button>
                  <p className="text-center text-sm text-ink/55">Revisamos tu diseño y te escribimos para coordinar el pago y la entrega.</p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {current.key !== 'review' && (
          <div className="sticky bottom-0 z-10 flex gap-3 border-t-2 border-ink/10 bg-white/95 px-4 py-3 backdrop-blur md:px-8">
            <button onClick={() => go(step - 1)} disabled={step === 0} className="btn btn-ghost">
              ←
            </button>
            <button onClick={() => go(step + 1)} disabled={!canNext} className="btn btn-blue flex-1 text-lg">
              {needsNeck ? 'Poné la medida del cuello' : needsColor ? 'Elegí el color del hilo' : step === 0 && !petId && user ? 'Seguir sin elegir' : 'Siguiente →'}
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
      <Modal open={!!notifyFor} onClose={() => setNotifyFor(null)} title="Avisame cuando vuelva">
        {notifyFor && <NotifyForm item={notifyFor} onDone={() => setNotifyFor(null)} />}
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

/**
 * Typed neck size. Keeps what you type as you type it (no correcting "3" into "15" mid-number),
 * accepts "32,5" or "32.5", and only rounds/limits it when you leave the field.
 * 16px text so iPhone Safari doesn't zoom in on focus.
 */
function NeckInput({ value, onChange }: { value: number | null; onChange: (cm: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const parse = (t: string) => Number(t.replace(',', '.'))
  const fix = (n: number) => Math.min(70, Math.max(15, Math.round(n * 2) / 2))
  return (
    <input
      id="neck"
      type="text"
      inputMode="decimal"
      autoComplete="off"
      className="input w-28 text-center text-base"
      placeholder="cm"
      value={draft ?? (value == null ? '' : String(value).replace('.', ','))}
      onFocus={() => setDraft(value == null ? '' : String(value).replace('.', ','))}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.,]/g, '').slice(0, 5)
        setDraft(t)
        const n = parse(t)
        // live preview only once it's a size that makes sense
        if (n >= 15 && n <= 70) onChange(Math.round(n * 2) / 2)
      }}
      onBlur={() => {
        const n = parse(draft ?? '')
        if (draft && Number.isFinite(n) && n > 0) onChange(fix(n))
        setDraft(null)
      }}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  )
}

/** "¿Tenés un código de descuento?" field at the summary step */
function DiscountBox({ total, applied, onChange, showAmounts, currency }: { total: number; applied: Extract<DiscountCheck, { ok: true }> | null; onChange: (r: Extract<DiscountCheck, { ok: true }> | null) => void; showAmounts: boolean; currency: string }) {
  const [code, setCode] = useState('')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function apply(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const r = await discounts.check(code, total)
      if (r.ok) {
        onChange(r)
        setCode('')
        toast(`¡Código aplicado! ${r.message} 🎉`)
      } else setError(r.message)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (applied)
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-teal/15 p-3">
        <span className="text-sm">
          🏷️ <b>{applied.code}</b> · {applied.message}
          {showAmounts && applied.message.includes("%") && <> (ahorrás {money(applied.discount, currency)})</>}
        </span>
        <button className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
          Quitar
        </button>
      </div>
    )
  if (!open)
    return (
      <button className="text-left text-sm font-bold text-blue underline-offset-4 hover:underline" onClick={() => setOpen(true)}>
        🏷️ ¿Tenés un código de descuento?
      </button>
    )
  return (
    <form onSubmit={apply} className="rounded-2xl bg-white p-3 shadow-sm">
      <label className="label" htmlFor="promo">
        Código de descuento
      </label>
      <div className="mt-1 flex gap-2">
        <input id="promo" className="input flex-1 uppercase" value={code} onChange={(e) => (setCode(e.target.value), setError(''))} placeholder="Ej: MUNA10" autoComplete="off" autoFocus />
        <button className="btn btn-blue" disabled={busy || !code.trim()}>
          {busy ? '…' : 'Aplicar'}
        </button>
      </div>
      {error && <p className="mt-2 text-sm font-bold text-orange">{error}</p>}
    </form>
  )
}
