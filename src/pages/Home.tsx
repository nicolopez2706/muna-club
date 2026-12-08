import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Blobs from '../components/Blobs'
import { MarkM } from '../components/Logo'
import Marquee from '../components/Marquee'
import Swatch, { finishName } from '../components/Swatch'
import { BRAID_COLORS, DIJE_COLORS, DEFAULT_DESIGN } from '../lib/defaults'
import type { CatalogCategory, CatalogItem, CollarDesign, CollarStyle } from '../lib/types'
import { useApp } from '../store/app'
import { useDesign } from '../store/design'
import PatternTray from '../components/PatternTray'
import { toast } from '../components/Toast'

const CollarStage = lazy(() => import('../three/CollarStage'))

export function useMediaQuery(q: string) {
  const [m, setM] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const mq = window.matchMedia(q)
    const on = () => setM(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [q])
  return m
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

function randomDesign(items: CatalogItem[]): CollarDesign {
  const cuentas = items.filter((i) => i.active && i.category === 'cuenta')
  const pases = items.filter((i) => i.active && i.category === 'pase')
  const pasantes = items.filter((i) => i.active && i.category === 'pasante')
  const braided = Math.random() < 0.55
  const n = 6 + Math.floor(Math.random() * 5)
  const pattern = Array.from({ length: n }, (_, i) => (i % 3 === 1 ? pick(pases) : pick(cuentas))).filter(Boolean).map((i) => i.id)
  const dije = braided
  return {
    ...DEFAULT_DESIGN,
    style: braided ? 'trenzado' : 'cuentas',
    pattern,
    braid_colors: [pick(BRAID_COLORS).hex, pick(BRAID_COLORS).hex],
    feature_ids: pasantes.length && Math.random() < 0.5 ? [pick(pasantes).id] : [],
    dije,
    dije_color: pick(DIJE_COLORS).hex,
    engraving: dije ? pick(['MUNA', 'BALU', 'LOLA', 'TOBY', 'NALA']) : '',
  }
}

function StageFallback() {
  return (
    <div className="grid size-full place-items-center">
      <div className="size-48 animate-spin rounded-full border-[10px] border-dashed border-pink [animation-duration:6s]" />
    </div>
  )
}

function Hero() {
  const { site, catalog, catalogById } = useApp()
  const h = site.hero
  const ref = useRef<HTMLElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const y = useTransform(scrollYProgress, [0, 1], [0, 160])
  const rotate = useTransform(scrollYProgress, [0, 1], [0, -8])
  // first thing you see: the signature braided collar with its name tag dropping in
  const [design, setDesign] = useState<CollarDesign>({ ...DEFAULT_DESIGN, style: 'trenzado', braid_colors: ['#D9141E', '#D9141E'], dije: true, dije_color: '#FF87EB', engraving: 'MUNA' })
  const desktop = useMediaQuery('(min-width: 768px)')
  useEffect(() => {
    if (!catalog.length) return
    const t = setInterval(() => setDesign(randomDesign(catalog)), 6500)
    return () => clearInterval(t)
  }, [catalog])

  return (
    <section ref={ref} className="grain relative overflow-hidden">
      <Blobs />
      {/* full-bleed 3D layer: the collar floats over the page instead of sitting in a box */}
      <div className="absolute inset-x-0 top-0 h-[62vh] min-h-[380px] [mask-image:linear-gradient(to_bottom,black_75%,transparent)] md:inset-0 md:h-auto md:[mask-image:none]">
        <div className="absolute top-[18%] left-1/2 size-[60vw] max-h-[560px] max-w-[560px] -translate-x-1/2 rounded-full bg-yellow/25 blur-3xl md:left-[72%]" />
        <Suspense fallback={<StageFallback />}>
          <CollarStage className="relative size-full cursor-grab active:cursor-grabbing" design={design} byId={catalogById} focus="hero" spin confetti shadow={false} offset={desktop ? [0.24, 0] : [0, -0.02]} />
        </Suspense>
      </div>
      <div className="pointer-events-none relative mx-auto grid max-w-7xl items-center gap-4 px-4 pt-6 pb-10 md:min-h-[680px] md:grid-cols-[1.05fr_1fr] md:px-8 md:pt-10 md:pb-20">
        <motion.div style={{ y }} className="order-2 md:order-1 [&_a]:pointer-events-auto">
          <motion.span initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-4 py-1.5 text-sm font-bold">
            <span className="size-2.5 animate-pulse rounded-full bg-orange" /> {h.kicker}
          </motion.span>
          <h1 className="h-display mt-5 text-[3.4rem] font-bold sm:text-7xl lg:text-[6.5rem]">
            {h.title.split(' ').map((w, i) => (
              <motion.span key={i} className="mr-3 inline-block" initial={{ y: 60, opacity: 0, rotate: 6 }} animate={{ y: 0, opacity: 1, rotate: 0 }} transition={{ delay: 0.1 + i * 0.08, type: 'spring', stiffness: 160, damping: 14 }}>
                {w}
              </motion.span>
            ))}
            <br />
            <motion.span style={{ rotate }} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.45, type: 'spring', stiffness: 180, damping: 12 }} className="relative inline-block text-pink [-webkit-text-stroke:2px_var(--color-ink)] [paint-order:stroke_fill]">
              {h.highlight}
              <svg className="absolute -bottom-3 left-0 w-full" viewBox="0 0 300 20" fill="none" preserveAspectRatio="none" aria-hidden>
                <motion.path d="M4 14 C 60 2, 120 22, 180 10 S 280 6, 296 12" stroke="var(--color-orange)" strokeWidth="6" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.9, duration: 0.9 }} />
              </svg>
            </motion.span>
          </h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="mt-8 max-w-lg text-lg text-ink/75 md:text-xl">
            {h.subtitle}
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.85 }} className="mt-8 flex flex-wrap gap-3">
            <Link to="/disenar" onClick={() => useDesign.getState().reset()} className="btn btn-primary text-lg">
              {h.cta} <span aria-hidden>→</span>
            </Link>
            <Link to="/#como" className="btn btn-ghost text-lg">
              Cómo funciona
            </Link>
          </motion.div>
        </motion.div>
        <div className="relative order-1 h-[46vh] min-h-[300px] md:order-2 md:h-[600px]">
        </div>
      </div>
    </section>
  )
}


const B = `${import.meta.env.BASE_URL}brand/fotos/`
const SHOTS = [
  { src: 'post-club.webp', alt: 'Boston terrier sobre fondo lima: ¿estás listo para sumarte al club?', rot: -7 },
  { src: 'collar-trenzado-balu.webp', alt: 'Collar trenzado rojo con chapita de hueso que dice BALU', rot: 4, main: true },
  { src: 'post-lanzamiento.webp', alt: 'Perrito asomándose por un papel amarillo roto', rot: -3 },
  { src: 'post-tranqui.webp', alt: 'Gato durmiendo: estamos preparando algo, vos tranqui', rot: 6 },
  { src: 'post-personalidad.webp', alt: 'Salchicha en la cama: tu mascota tiene personalidad, que se note', rot: -5 },
]

function Personality() {
  const area = useRef<HTMLDivElement>(null)
  const wide = useMediaQuery('(min-width: 1024px)') // the scattered, draggable collage needs room; smaller screens swipe
  return (
    <section className="relative overflow-hidden py-24">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="flex flex-col items-start gap-6 md:flex-row md:items-end md:justify-between">
          <motion.h2 initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="h-display max-w-3xl text-5xl font-bold md:text-7xl">
            Tu mascota tiene personalidad. <span className="text-orange">Que se note.</span>
          </motion.h2>
          <MarkM color="var(--color-pink)" className="hidden size-28 shrink-0 animate-wiggle md:inline-grid" />
        </div>
        <p className="mt-4 max-w-xl text-lg text-ink/70">Cada collar sale de nuestras manos con su nombre, sus colores y su onda. {wide ? 'Arrastrá las fotos 👇' : 'Deslizá para ver más 👉'}</p>
      </div>
      <div ref={area} className="relative mx-auto mt-10 flex max-w-7xl snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-8 lg:h-[560px] lg:snap-none lg:overflow-visible lg:px-8">
        {SHOTS.map((p, i) => (
          <motion.figure
            key={p.src}
            drag={wide}
            dragConstraints={area}
            dragElastic={0.2}
            whileDrag={{ scale: 1.06, rotate: 0, zIndex: 30 }}
            whileHover={wide ? { y: -10, rotate: p.rot / 2 } : undefined}
            initial={{ opacity: 0, y: 80, rotate: 0 }}
            whileInView={{ opacity: 1, y: 0, rotate: wide ? p.rot : 0 }}
            viewport={{ once: true, margin: '-80px' }}
            transition={{ type: 'spring', stiffness: 120, damping: 16, delay: i * 0.08 }}
            className={`card shrink-0 snap-center overflow-hidden bg-white p-2.5 lg:cursor-grab lg:active:cursor-grabbing lg:absolute ${p.main ? 'w-72 lg:top-6 lg:left-[38%] lg:z-10 lg:w-[22rem]' : 'w-60 lg:w-64'} ${['lg:top-10 lg:left-[3%]', '', 'lg:top-24 lg:left-[20%]', 'lg:top-2 lg:right-[18%]', 'lg:top-28 lg:right-[2%]'][i]}`}
          >
            <img src={B + p.src} alt={p.alt} draggable={false} loading="lazy" className="aspect-[4/5] w-full rounded-2xl object-cover select-none" />
            {p.main && <figcaption className="px-2 pt-2.5 pb-1 font-display text-lg">Collar trenzado + chapita con nombre</figcaption>}
          </motion.figure>
        ))}
      </div>
    </section>
  )
}

function Steps() {
  const steps = useApp((s) => s.site.steps)
  const colors = ['bg-pink', 'bg-yellow', 'bg-teal', 'bg-blush', 'bg-lime']
  return (
    <section id="como" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 md:px-8">
      <motion.h2 initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="h-display text-5xl font-bold md:text-7xl">
        Así de <span className="text-blue">fácil</span>
      </motion.h2>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {steps.map((s, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 60, rotate: i % 2 ? 3 : -3 }}
            whileInView={{ opacity: 1, y: 0, rotate: i % 2 ? 1 : -1 }}
            whileHover={{ rotate: 0, y: -6 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ delay: i * 0.12, type: 'spring', stiffness: 120 }}
            className={`card relative overflow-hidden p-8 ${colors[i % colors.length]}`}
          >
            <span className="font-display text-8xl leading-none font-bold text-white [-webkit-text-stroke:2px_var(--color-ink)]">{i + 1}</span>
            <h3 className="mt-4 font-display text-3xl font-semibold">{s.title}</h3>
            <p className="mt-3 text-lg text-ink/80">{s.text}</p>
          </motion.div>
        ))}
      </div>
    </section>
  )
}

const TABS: { key: CatalogCategory; label: string; hint: string }[] = [
  { key: 'cuenta', label: 'Cuentas', hint: 'Las protagonistas: nacaradas, moras, tornasoladas, metalizadas y más.' },
  { key: 'pase', label: 'Pases', hint: 'Separadores con color que le dan ritmo al collar.' },
  { key: 'pasante', label: 'Pasantes', hint: 'Las piezas estrella que van al frente.' },
]

function Pieces() {
  const { catalog, catalogById } = useApp()
  const nav = useNavigate()
  const [tab, setTab] = useState<CatalogCategory>('cuenta')
  // everything you tap stays: cuentas and pases go in the row, pasantes in the middle
  const [pattern, setPattern] = useState<string[]>([])
  const [features, setFeatures] = useState<string[]>([])
  const [last, setLast] = useState<CatalogItem | null>(null)
  const [style, setStyle] = useState<CollarStyle>('trenzado')
  const items = catalog.filter((i) => i.active && i.category === tab)
  const preview = useMemo<CollarDesign>(() => ({ ...DEFAULT_DESIGN, style, braid_colors: ['#E8178A', '#F7B6CF'], pattern, feature_ids: features }), [style, pattern, features])
  const count = (id: string) => pattern.filter((x) => x === id).length + features.filter((x) => x === id).length

  const add = (it: CatalogItem) => {
    if (it.category === 'pasante') {
      if (features.length >= 3) return toast('Hasta 3 pasantes', 'error')
      setFeatures([...features, it.id])
    } else {
      if (pattern.length >= 10) return toast('Hasta 10 mostacillas', 'error')
      setPattern([...pattern, it.id])
    }
    setLast(it)
  }
  const build = () => {
    const d = useDesign.getState()
    d.reset()
    d.set({ style, pattern, feature_ids: features })
    nav('/disenar')
  }
  const total = pattern.length + features.length

  return (
    <section id="piezas" className="relative scroll-mt-24 overflow-clip border-y-2 border-ink bg-ink py-24 text-white">
      <div className="mx-auto max-w-7xl px-4 md:hidden">
        <h2 className="h-display text-5xl font-bold">
          Cada pieza, <span className="text-yellow">elegida</span> a mano
        </h2>
        <p className="mt-4 text-lg text-white/70">Tocá las piezas y se van sumando al collar.</p>
      </div>
      <div className="mx-auto grid max-w-7xl gap-6 px-4 md:grid-cols-[1fr_1.1fr] md:gap-10 md:px-8">
        {/* on phones the collar stays pinned on top while you scroll the pieces */}
        <div className="sticky top-[64px] z-10 -mx-4 self-start bg-ink/95 px-4 pb-2 backdrop-blur md:top-24 md:mx-0 md:bg-transparent md:px-0 md:backdrop-blur-none">
          <h2 className="h-display hidden text-5xl font-bold md:block md:text-7xl">
            Cada pieza, <span className="text-yellow">elegida</span> a mano
          </h2>
          <p className="mt-4 hidden max-w-md text-lg text-white/70 md:block">Tocá las piezas y se van sumando al collar.</p>
          <div className="relative -mx-4 mt-2 h-[260px] md:-mx-16 md:h-[440px]">
            <div className="absolute inset-[15%] rounded-full bg-pink/30 blur-3xl" />
            <Suspense fallback={<StageFallback />}>
              <CollarStage className="relative size-full" design={preview} byId={catalogById} focus={total ? 'front' : 'all'} shadow={false} />
            </Suspense>
            <AnimatePresence mode="wait">
              {last && (
                <motion.div key={`${last.id}-${total}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-white px-3 py-1 text-sm font-display whitespace-nowrap text-ink md:bottom-4 md:px-4 md:py-2 md:text-base">
                  + {last.name}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {total > 0 && (
            <div className="rounded-2xl bg-white/10 p-2 md:p-3">
              <div className="flex items-center justify-between gap-2 text-xs font-bold md:text-sm">
                <span>
                  Tu selección · {pattern.length}/10 mostacillas{features.length ? ` · ${features.length} pasante${features.length > 1 ? 's' : ''}` : ''}
                </span>
                <button
                  onClick={() => {
                    setPattern([])
                    setFeatures([])
                    setLast(null)
                  }}
                  className="text-white/60 hover:text-white"
                >
                  Borrar todo
                </button>
              </div>
              <PatternTray pattern={[...pattern.slice(0, Math.ceil(pattern.length / 2)), ...features, ...pattern.slice(Math.ceil(pattern.length / 2))]} byId={catalogById} onChange={(row) => {
                setFeatures(row.filter((id) => catalogById[id]?.category === 'pasante'))
                setPattern(row.filter((id) => catalogById[id]?.category !== 'pasante'))
              }} />
            </div>
          )}
        </div>
        <div>
          <div className="mb-6 inline-flex rounded-full border-2 border-white/30 p-1" role="radiogroup" aria-label="Tipo de collar">
            {(['trenzado', 'cuentas'] as const).map((k) => (
              <button key={k} role="radio" aria-checked={style === k} onClick={() => setStyle(k)} className={`rounded-full px-5 py-2 font-display text-lg transition ${style === k ? 'bg-pink text-ink' : 'text-white/70 hover:text-white'}`}>
                {k === 'trenzado' ? 'Trenzado' : 'Regulable'}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)} className={`rounded-full border-2 px-5 py-2 font-display text-lg transition ${tab === t.key ? 'border-yellow bg-yellow text-ink' : 'border-white/30 hover:border-white'}`}>
                {t.label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-white/70">{TABS.find((t) => t.key === tab)?.hint}</p>
          <motion.div layout className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {items.map((it, i) => {
                const n = count(it.id)
                return (
                  <motion.button
                    layout
                    key={it.id}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    whileTap={{ scale: 0.95 }}
                    transition={{ delay: i * 0.02 }}
                    onClick={() => add(it)}
                    className={`group relative flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${n ? 'border-pink bg-white/10' : 'border-white/15 hover:border-white/50'}`}
                  >
                    <span className="shrink-0 transition group-hover:animate-wiggle">
                      <Swatch item={it} size={44} />
                    </span>
                    <span>
                      <span className="block leading-tight font-semibold break-words">{it.name.replace(/^(Pase|Pasante) /, '')}</span>
                      {it.finish && <span className="text-xs text-white/50">{finishName(it.finish)}</span>}
                    </span>
                    {n > 0 && <span className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-pink text-xs font-bold text-ink ring-2 ring-ink">{n}</span>}
                  </motion.button>
                )
              })}
            </AnimatePresence>
          </motion.div>
          <button onClick={build} className="btn btn-yellow mt-10">
            {total ? 'Armar el mío con esto →' : 'Armar el mío →'}
          </button>
        </div>
      </div>
    </section>
  )
}

function About() {
  const a = useApp((s) => s.site.about)
  return (
    <section id="nosotros" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 md:px-8">
      <motion.div initial={{ opacity: 0, scale: 0.96 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} className="card relative overflow-hidden bg-pink p-8 md:p-16">
        <div className="absolute -top-10 -right-10 size-56 rounded-full border-[18px] border-dashed border-yellow/80" />
        <div className="absolute -bottom-16 -left-10 size-40 rounded-full bg-teal/70" />
        <div className="relative max-w-3xl">
          <h2 className="h-display text-5xl font-bold md:text-7xl">{a.title}</h2>
          <p className="mt-6 text-xl leading-relaxed whitespace-pre-line md:text-2xl">{a.text}</p>
          <p className="mt-6 font-display text-3xl text-blue">— {a.signature}</p>
        </div>
      </motion.div>
    </section>
  )
}

function Faq() {
  const faq = useApp((s) => s.site.faq)
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="mx-auto max-w-4xl scroll-mt-24 px-4 py-12 md:px-8">
      <h2 className="h-display text-center text-5xl font-bold md:text-6xl">Preguntas</h2>
      <div className="mt-10 space-y-4">
        {faq.map((f, i) => (
          <div key={i} className="card overflow-hidden">
            <button className="flex w-full items-center justify-between gap-4 p-5 text-left font-display text-xl md:text-2xl" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>
              {f.q}
              <motion.span animate={{ rotate: open === i ? 45 : 0 }} className="grid size-9 shrink-0 place-items-center rounded-full bg-yellow text-2xl ring-2 ring-ink">
                +
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {open === i && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden">
                  <p className="px-5 pb-6 text-lg text-ink/75">{f.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  )
}

function Cta() {
  return (
    <section className="px-4 pt-16 md:px-8">
      <motion.div initial={{ y: 40, opacity: 0 }} whileInView={{ y: 0, opacity: 1 }} viewport={{ once: true }} className="card mx-auto max-w-5xl bg-yellow p-10 text-center md:p-16">
        <h2 className="h-display text-5xl font-bold md:text-7xl">¿Armamos el collar de tu mascota?</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg text-ink/75">Creá tu cuenta, sumá a tu mascota y diseñalo en 3D. Tu pedido nos llega al instante.</p>
        <Link to="/disenar" onClick={() => useDesign.getState().reset()} className="btn btn-primary mt-8 text-xl">
          Empezar ahora ✨
        </Link>
      </motion.div>
    </section>
  )
}

export default function Home() {
  const marquee = useApp((s) => s.site.marquee)
  return (
    <>
      <Hero />
      <Marquee items={marquee} className="-rotate-1 bg-yellow" />
      <Steps />
      <Personality />
      <Pieces />
      <About />
      <Faq />
      <Cta />
    </>
  )
}
