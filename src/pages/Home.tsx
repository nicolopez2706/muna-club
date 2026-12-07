import { AnimatePresence, motion, useScroll, useTransform } from 'framer-motion'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Blobs from '../components/Blobs'
import Marquee from '../components/Marquee'
import Swatch, { finishName } from '../components/Swatch'
import { BRAID_COLORS, DEFAULT_DESIGN } from '../lib/defaults'
import type { CatalogCategory, CatalogItem, CollarDesign } from '../lib/types'
import { useApp } from '../store/app'

const CollarStage = lazy(() => import('../three/CollarStage'))

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

function randomDesign(items: CatalogItem[]): CollarDesign {
  const cuentas = items.filter((i) => i.active && i.category === 'cuenta')
  const pases = items.filter((i) => i.active && i.category === 'pase')
  const pasantes = items.filter((i) => i.active && i.category === 'pasante')
  const braided = Math.random() < 0.25
  const pattern = [pick(cuentas), pick(pases), pick(cuentas), pick(cuentas)].filter(Boolean).map((i) => i.id)
  return {
    ...DEFAULT_DESIGN,
    style: braided ? 'trenzado' : 'cuentas',
    pattern,
    braid_colors: [pick(BRAID_COLORS).hex, pick(BRAID_COLORS).hex, pick(BRAID_COLORS).hex],
    feature_ids: pasantes.length ? Array.from({ length: 1 + Math.floor(Math.random() * 2) }, () => pick(pasantes).id) : [],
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
  const [design, setDesign] = useState<CollarDesign>(DEFAULT_DESIGN)
  useEffect(() => {
    if (!catalog.length) return
    const t = setInterval(() => setDesign(randomDesign(catalog)), 6500)
    return () => clearInterval(t)
  }, [catalog])

  return (
    <section ref={ref} className="grain relative overflow-hidden">
      <Blobs />
      <div className="relative mx-auto grid max-w-7xl items-center gap-4 px-4 pt-6 pb-10 md:grid-cols-[1.05fr_1fr] md:px-8 md:pt-10 md:pb-20">
        <motion.div style={{ y }} className="order-2 md:order-1">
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
            <Link to="/disenar" className="btn btn-primary text-lg">
              {h.cta} <span aria-hidden>→</span>
            </Link>
            <a href="#como" className="btn btn-ghost text-lg">
              Cómo funciona
            </a>
          </motion.div>
        </motion.div>
        <div className="relative order-1 h-[46vh] min-h-[320px] md:order-2 md:h-[640px]">
          <div className="absolute inset-[12%] rounded-full bg-yellow/70 blur-3xl" />
          <Suspense fallback={<StageFallback />}>
            <CollarStage className="relative size-full cursor-grab active:cursor-grabbing" design={design} byId={catalogById} focus="hero" spin confetti />
          </Suspense>
          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.1, type: 'spring' }} className="absolute right-2 bottom-4 hidden rotate-6 rounded-2xl border-2 border-ink bg-teal px-3 py-2 font-display text-sm sm:block">
            arrastralo y giralo ↺
          </motion.div>
        </div>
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
  const [tab, setTab] = useState<CatalogCategory>('cuenta')
  const [hover, setHover] = useState<CatalogItem | null>(null)
  const items = catalog.filter((i) => i.active && i.category === tab)
  const preview = useMemo<CollarDesign>(() => {
    const it = hover ?? items[0]
    if (!it) return DEFAULT_DESIGN
    if (it.category === 'pasante') return { ...DEFAULT_DESIGN, feature_ids: [it.id, it.id, it.id] }
    if (it.category === 'pase') return { ...DEFAULT_DESIGN, pattern: ['seed-19', it.id], feature_ids: [] }
    return { ...DEFAULT_DESIGN, pattern: [it.id], feature_ids: [] }
  }, [hover, items])

  return (
    <section id="piezas" className="relative scroll-mt-24 overflow-hidden border-y-2 border-ink bg-ink py-24 text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:grid-cols-[1fr_1.1fr] md:px-8">
        <div className="md:sticky md:top-24 md:self-start">
          <h2 className="h-display text-5xl font-bold md:text-7xl">
            Cada pieza, <span className="text-yellow">elegida</span> a mano
          </h2>
          <p className="mt-4 max-w-md text-lg text-white/70">Pasá por encima de una pieza para verla en el collar.</p>
          <div className="relative mt-6 h-[340px] rounded-[2rem] border-2 border-white/20 bg-gradient-to-br from-blue/40 via-pink/25 to-yellow/20 md:h-[440px]">
            <Suspense fallback={<StageFallback />}>
              <CollarStage className="size-full" design={preview} byId={catalogById} focus="side" />
            </Suspense>
            <AnimatePresence mode="wait">
              {(hover ?? items[0]) && (
                <motion.div key={(hover ?? items[0])!.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="absolute bottom-4 left-4 rounded-full bg-white px-4 py-2 font-display text-ink">
                  {(hover ?? items[0])!.name}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div>
          <div className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => setTab(t.key)} className={`rounded-full border-2 px-5 py-2 font-display text-lg transition ${tab === t.key ? 'border-yellow bg-yellow text-ink' : 'border-white/30 hover:border-white'}`}>
                {t.label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-white/70">{TABS.find((t) => t.key === tab)?.hint}</p>
          <motion.div layout className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <AnimatePresence mode="popLayout">
              {items.map((it, i) => (
                <motion.button
                  layout
                  key={it.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={{ delay: i * 0.02 }}
                  onMouseEnter={() => setHover(it)}
                  onFocus={() => setHover(it)}
                  onClick={() => setHover(it)}
                  className={`group flex items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${hover?.id === it.id ? 'border-pink bg-white/10' : 'border-white/15 hover:border-white/50'}`}
                >
                  <span className="transition group-hover:animate-wiggle">
                    <Swatch item={it} size={44} />
                  </span>
                  <span>
                    <span className="block leading-tight font-semibold">{it.name.replace(/^(Pase|Pasante) /, '')}</span>
                    {it.finish && <span className="text-xs text-white/50">{finishName(it.finish)}</span>}
                  </span>
                </motion.button>
              ))}
            </AnimatePresence>
          </motion.div>
          <Link to="/disenar" className="btn btn-yellow mt-10">
            Armar el mío →
          </Link>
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
        <p className="mx-auto mt-4 max-w-xl text-lg text-ink/75">Creá tu cuenta, sumá a tu mascota y diseñalo en 3D. Guada recibe tu pedido al instante.</p>
        <Link to="/disenar" className="btn btn-primary mt-8 text-xl">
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
      <Pieces />
      <About />
      <Faq />
      <Cta />
    </>
  )
}
