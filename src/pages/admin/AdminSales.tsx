import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import { statusDef, useStatuses } from '../../components/Status'
import { toast } from '../../components/Toast'
import { movements as mvApi, orders as api } from '../../lib/api'
import { money, styleName } from '../../lib/order'
import type { Movement, Order } from '../../lib/types'
import { useApp } from '../../store/app'
import MovementForm from './MovementForm'
import { byCategory, catEmoji, DAY, dmy, exportCosts, exportFull, exportPdf, exportSales, iso, ledger, startOfDay, summarize, type ExportCtx, type Period, type Summary } from './accounting'

type Preset = 'mes' | 'mesant' | '30' | '90' | 'año' | 'todo' | 'rango'
type Group = 'dia' | 'semana' | 'mes'
type View = 'resumen' | 'libro' | 'costos'
const PRESETS: { v: Preset; label: string }[] = [
  { v: 'mes', label: 'Este mes' },
  { v: 'mesant', label: 'Mes pasado' },
  { v: '30', label: '30 días' },
  { v: '90', label: '3 meses' },
  { v: 'año', label: 'Este año' },
  { v: 'todo', label: 'Todo' },
  { v: 'rango', label: 'Elegir fechas' },
]
const INC = '#465AE1'
const COST = '#F55A32'

function bucketStart(d: Date, g: Group) {
  const s = startOfDay(d)
  if (g === 'mes') return new Date(s.getFullYear(), s.getMonth(), 1)
  if (g === 'semana') return new Date(s.getTime() - ((s.getDay() + 6) % 7) * DAY) // monday
  return s
}
function nextBucket(d: Date, g: Group) {
  if (g === 'mes') return new Date(d.getFullYear(), d.getMonth() + 1, 1)
  return new Date(d.getTime() + (g === 'semana' ? 7 : 1) * DAY + 3 * 36e5) // +3h survives DST, then snap
}
function bucketLabel(d: Date, g: Group, long = false) {
  if (g === 'mes') return d.toLocaleDateString('es-AR', { month: long ? 'long' : 'short', year: long ? 'numeric' : '2-digit' })
  if (g === 'semana') return `${long ? 'Semana del ' : ''}${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })}`
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', ...(long ? { weekday: 'long' } : {}) })
}

interface Bucket {
  key: number
  label: string
  long: string
  inc: number
  cost: number
  count: number
}

/** ingresos vs costos side by side on one money axis; hover shows both and what was left */
function Bars({ data, fmt }: { data: Bucket[]; fmt: (n: number) => string }) {
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(600)
  const [hover, setHover] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = 230
  const padL = 56
  const padB = 26
  const max = Math.max(1, ...data.map((d) => Math.max(d.inc, d.cost)))
  const mag = Math.pow(10, Math.floor(Math.log10(max)))
  const step = max / mag > 5 ? 2 : 1
  const top = Math.ceil(max / mag / step) * mag * step
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * top)
  const plotW = Math.max(10, w - padL - 8)
  const slot = plotW / Math.max(1, data.length)
  const barW = Math.max(2, Math.min(22, (slot - 6) / 2))
  const y = (v: number) => 8 + (H - padB - 8) * (1 - v / top)
  const every = Math.ceil(data.length / Math.max(1, Math.floor(plotW / 56)))
  const short = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}k` : `$${n}`)
  const bar = (x: number, v: number, fill: string) => {
    const h = Math.max(0, y(0) - y(v))
    if (v <= 0) return null
    const r = Math.min(4, barW / 2, h)
    return <path d={`M${x},${y(0)} V${y(v) + r} Q${x},${y(v)} ${x + r},${y(v)} H${x + barW - r} Q${x + barW},${y(v)} ${x + barW},${y(v) + r} V${y(0)} Z`} fill={fill} />
  }
  const hb = hover !== null ? data[hover] : null
  return (
    <div ref={box} className="relative" onPointerLeave={() => setHover(null)}>
      <svg width={w} height={H} role="img" aria-label="Ingresos y costos por período">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={w - 4} y1={y(t)} y2={y(t)} stroke="rgba(43,24,56,.08)" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="rgba(43,24,56,.55)">
              {short(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = padL + i * slot + (slot - barW * 2 - 2) / 2
          return (
            <g key={d.key} onPointerEnter={() => setHover(i)} onClick={() => setHover(i)} opacity={hover === null || hover === i ? 1 : 0.55}>
              <rect x={padL + i * slot} y={8} width={slot} height={H - padB - 8} fill={hover === i ? 'rgba(43,24,56,.04)' : 'transparent'} />
              {bar(x0, d.inc, INC)}
              {bar(x0 + barW + 2, d.cost, COST)}
              {i % every === 0 && (
                <text x={padL + i * slot + slot / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="rgba(43,24,56,.55)">
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
        <line x1={padL} x2={w - 4} y1={y(0)} y2={y(0)} stroke="rgba(43,24,56,.25)" />
      </svg>
      {hb && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-xs whitespace-nowrap text-white shadow-lg" style={{ left: Math.min(w - 80, Math.max(80, padL + hover! * slot + slot / 2)) }}>
          <b className="block capitalize">{hb.long}</b>
          <span className="flex items-center gap-1.5">
            <i className="inline-block h-2 w-2 rounded-sm" style={{ background: INC }} /> Entró {fmt(hb.inc)}
            {hb.count ? ` · ${hb.count} venta${hb.count === 1 ? '' : 's'}` : ''}
          </span>
          <span className="flex items-center gap-1.5">
            <i className="inline-block h-2 w-2 rounded-sm" style={{ background: COST }} /> Salió {fmt(hb.cost)}
          </span>
          <b className="mt-0.5 block">
            {hb.inc - hb.cost >= 0 ? 'Quedó' : 'Faltó'} {fmt(Math.abs(hb.inc - hb.cost))}
          </b>
        </div>
      )}
    </div>
  )
}

/** change vs the previous period, coloured by whether it's good news */
function Delta({ cur, prev, upIsGood = true }: { cur: number; prev?: number | null; upIsGood?: boolean }) {
  if (prev == null) return null
  if (prev === 0 && cur === 0) return <span className="text-xs font-semibold text-ink/40">igual que antes</span>
  if (prev === 0) return <span className="text-xs font-semibold text-ink/50">antes: $0</span>
  const pct = Math.round(((cur - prev) / Math.abs(prev)) * 100)
  if (pct === 0) return <span className="text-xs font-semibold text-ink/50">＝ igual que antes</span>
  const good = pct > 0 === upIsGood
  return (
    <span className={`text-xs font-bold ${good ? 'text-emerald-700' : 'text-red-700'}`}>
      {pct > 0 ? '▲' : '▼'} {Math.abs(pct)}% <span className="font-semibold text-ink/45">vs antes</span>
    </span>
  )
}

function pctText(n: number) {
  return `${Math.round(n * 100)}%`
}

/** plain-words reading of the numbers */
function insights(s: Summary, prev: Summary | null, cats: ReturnType<typeof byCategory>, fmt: (n: number) => string, prevName: string) {
  const out: string[] = []
  if (!s.income && !s.costs) return ['Todavía no hay movimientos en este período.']
  if (s.net >= 0 && s.income) out.push(`De cada $100 que entraron, te quedaron $${Math.round((s.net / s.income) * 100)} limpios.`)
  else if (s.net < 0) out.push(`Salió ${fmt(-s.net)} más de lo que entró. Es normal si compraste insumos para varios meses; mirá un período más largo.`)
  if (prev && (prev.income || prev.costs)) {
    if (prev.net !== 0) {
      const d = Math.round(((s.net - prev.net) / Math.abs(prev.net)) * 100)
      if (Math.abs(d) >= 1) out.push(`Ganaste ${Math.abs(d)}% ${d > 0 ? 'más' : 'menos'} que ${prevName}.`)
    } else if (s.net > 0) out.push(`${prevName[0].toUpperCase()}${prevName.slice(1)} no hubo ganancia; ahora sí.`)
  }
  if (cats[0]) out.push(`Lo que más pesa en los costos es ${cats[0].k.toLowerCase()} (${pctText(cats[0].pct)}).`)
  if (s.count && s.costs) out.push(`Cada collar vendido cargó en promedio ${fmt(s.costs / s.count)} de gastos y se cobró ${fmt(s.salesTotal / s.count)}.`)
  return out
}

export default function AdminSales() {
  const statuses = useStatuses()
  const { liveSite: site, catalogById } = useApp()
  const [all, setAll] = useState<Order[] | null>(null)
  const [moves, setMoves] = useState<Movement[] | null>(null)
  const [moveErr, setMoveErr] = useState('')
  const [preset, setPreset] = useState<Preset>('mes')
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * DAY)))
  const [to, setTo] = useState(iso(new Date()))
  const [group, setGroup] = useState<Group>('dia')
  const [view, setView] = useState<View>('resumen')
  const [editing, setEditing] = useState<{ m: Movement | null; kind: Movement['kind'] } | null>(null)
  const [q, setQ] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [exportOpen, setExportOpen] = useState(false)
  const fmt = (n: number) => money(n, site.pricing.currency)

  useEffect(() => {
    api
      .all()
      .then(setAll)
      .catch((e) => (setAll([]), toast(e.message, 'error')))
    mvApi
      .all()
      .then(setMoves)
      .catch((e) => (setMoves([]), setMoveErr(e.message)))
  }, [])

  // the range in local days [start, end)
  const range = useMemo<Period>(() => {
    const today = startOfDay(new Date())
    const end = new Date(today.getTime() + DAY)
    if (preset === 'mes') return { start: new Date(today.getFullYear(), today.getMonth(), 1), end }
    if (preset === 'mesant') return { start: new Date(today.getFullYear(), today.getMonth() - 1, 1), end: new Date(today.getFullYear(), today.getMonth(), 1) }
    if (preset === 'año') return { start: new Date(today.getFullYear(), 0, 1), end }
    if (preset === 'todo') {
      let first = iso(today)
      for (const o of all ?? []) if (iso(new Date(o.created_at)) < first) first = iso(new Date(o.created_at))
      for (const m of moves ?? []) if (m.date < first) first = m.date
      return { start: startOfDay(new Date(`${first}T12:00:00`)), end }
    }
    if (preset === 'rango') return { start: startOfDay(new Date(`${from}T12:00:00`)), end: new Date(startOfDay(new Date(`${to}T12:00:00`)).getTime() + DAY) }
    return { start: new Date(today.getTime() - (Number(preset) - 1) * DAY), end }
  }, [preset, from, to, all, moves])

  // the same stretch of time right before, to compare against
  const prevRange = useMemo<Period | null>(() => {
    if (preset === 'todo') return null
    if (preset === 'mes' || preset === 'mesant') {
      const s = range.start
      const len = new Date().getDate() // this month so far vs the same days of last month
      const start = new Date(s.getFullYear(), s.getMonth() - 1, 1)
      return { start, end: preset === 'mes' ? new Date(Math.min(new Date(s.getFullYear(), s.getMonth(), 1).getTime(), start.getTime() + len * DAY)) : s }
    }
    if (preset === 'año') return { start: new Date(range.start.getFullYear() - 1, 0, 1), end: new Date(range.start.getFullYear() - 1, new Date().getMonth(), new Date().getDate() + 1) }
    const len = range.end.getTime() - range.start.getTime()
    return { start: new Date(range.start.getTime() - len), end: range.start }
  }, [preset, range])
  const prevName = preset === 'mes' ? 'el mismo tramo del mes pasado' : preset === 'mesant' ? 'el mes anterior' : preset === 'año' ? 'el año pasado a esta altura' : 'el período anterior'

  useEffect(() => {
    const days = (range.end.getTime() - range.start.getTime()) / DAY
    setGroup(days <= 31 ? 'dia' : days <= 120 ? 'semana' : 'mes')
  }, [range])

  // real sales: not cancelled, not in the trash
  const sales = useMemo(() => (all ?? []).filter((o) => !o.deleted_at && !statusDef(statuses, o.status).cancel), [all, statuses])
  const mv = useMemo(() => moves ?? [], [moves])
  const s = useMemo(() => summarize(sales, mv, range), [sales, mv, range])
  const prev = useMemo(() => {
    if (!prevRange) return null
    const p = summarize(sales, mv, prevRange)
    return p.income || p.costs ? p : null // nothing to compare against yet
  }, [sales, mv, prevRange])
  const cats = useMemo(() => byCategory(s.moves), [s])
  const book = useMemo(() => ledger(sales, mv, range), [sales, mv, range])

  const series = useMemo(() => {
    const out: Bucket[] = []
    for (let d = bucketStart(range.start, group); d < range.end; d = bucketStart(nextBucket(d, group), group)) out.push({ key: d.getTime(), label: bucketLabel(d, group), long: bucketLabel(d, group, true), inc: 0, cost: 0, count: 0 })
    const find = (day: Date) => out.find((x) => x.key === bucketStart(day, group).getTime())
    for (const o of s.sales) {
      const b = find(new Date(o.created_at))
      if (b) (b.inc += o.total || 0), b.count++
    }
    for (const m of s.moves) {
      const b = find(new Date(`${m.date}T12:00:00`))
      if (b) m.kind === 'ingreso' ? (b.inc += m.amount) : (b.cost += m.amount)
    }
    return out
  }, [s, range, group])

  const top = useMemo(() => {
    const collars = new Map<string, number>()
    const pieces = new Map<string, number>()
    for (const o of s.sales) {
      if (o.design) {
        const k = `${styleName(o.design.style)} ${o.design.dije ? 'con dije' : 'sin dije'}`
        collars.set(k, (collars.get(k) ?? 0) + 1)
        for (const id of [...(o.design.pattern ?? []), ...(o.design.feature_ids ?? [])]) pieces.set(id, (pieces.get(id) ?? 0) + 1)
      }
    }
    const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])
    return { collars: sort(collars).slice(0, 6), pieces: sort(pieces).slice(0, 6) }
  }, [s])

  if (!all || !moves) return <Loader />

  const lastDay = new Date(range.end.getTime() - DAY)
  const rangeText = `${range.start.toLocaleDateString('es-AR')} al ${lastDay.toLocaleDateString('es-AR')}`
  const said = insights(s, prev, cats, fmt, prevName)
  const ctx: ExportCtx = { s, prev, l: book, cats, start: range.start, rangeText, fileTag: `${iso(range.start)}-a-${iso(lastDay)}`, statusLabel: (k) => statusDef(statuses, k).label }
  const run = (fn: () => Promise<unknown>) => async () => {
    setExportOpen(false)
    try {
      await fn()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  const listed = s.moves.filter((m) => (!catFilter || m.category === catFilter) && (!q || `${m.supplier} ${m.description} ${m.invoice_number} ${m.category}`.toLowerCase().includes(q.toLowerCase())))
  const maxCollar = Math.max(1, ...top.collars.map(([, n]) => n))
  const maxPiece = Math.max(1, ...top.pieces.map(([, n]) => n))

  async function openReceipt(path: string) {
    const w = window.open('', '_blank')
    try {
      const url = await mvApi.receiptUrl(path)
      if (w) w.location.href = url
      else window.location.href = url
    } catch (e) {
      w?.close()
      toast((e as Error).message, 'error')
    }
  }
  async function remove(m: Movement) {
    if (!confirm(`¿Borrar ${m.kind === 'egreso' ? 'la factura' : 'el ingreso'} de ${fmt(m.amount)}${m.supplier ? ` (${m.supplier})` : ''}?`)) return
    try {
      await mvApi.remove(m)
      setMoves((l) => (l ?? []).filter((x) => x.id !== m.id))
      toast('Borrado')
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  const kpis = [
    { k: 'Entró', sub: `${s.count} venta${s.count === 1 ? '' : 's'}${s.otherIncome ? ` + ${fmt(s.otherIncome)} otros` : ''}`, v: s.income, p: prev?.income, good: true, dot: INC },
    { k: 'Salió', sub: `${s.moves.filter((m) => m.kind === 'egreso').length} comprobantes`, v: s.costs, p: prev?.costs, good: false, dot: COST },
    { k: 'Ganancia neta', sub: s.margin == null ? 'sin ingresos' : `margen ${pctText(s.margin)}`, v: s.net, p: prev?.net, good: true },
    { k: 'Ticket promedio', sub: s.count ? `por venta` : 'sin ventas', v: s.count ? s.salesTotal / s.count : 0, p: prev ? (prev.count ? prev.salesTotal / prev.count : 0) : null, good: true },
  ]

  return (
    <div className="space-y-6">
      {/* period + export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.v} className="chip" data-on={preset === p.v} onClick={() => setPreset(p.v)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="relative">
          <button onClick={() => setExportOpen((o) => !o)} className="btn btn-ghost btn-sm" aria-expanded={exportOpen}>
            ⬇️ Exportar
          </button>
          {exportOpen && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setExportOpen(false)} />
              <div className="card absolute right-0 z-30 mt-2 w-72 p-2">
                {[
                  { t: '📒 Excel completo', d: 'Resumen, libro con debe, haber y saldo, ventas y costos', fn: () => exportFull(ctx) },
                  { t: '📈 Excel solo ventas', d: `${s.count} ventas del período`, fn: () => exportSales(ctx) },
                  { t: '🧾 Excel solo costos', d: `${s.moves.length} comprobantes del período`, fn: () => exportCosts(ctx) },
                  { t: '📄 PDF para imprimir', d: 'Resultado, costos por categoría y libro', fn: () => exportPdf(ctx, fmt, said) },
                ].map((o) => (
                  <button key={o.t} onClick={run(o.fn)} className="block w-full rounded-2xl px-3 py-2.5 text-left hover:bg-cream">
                    <b className="block text-sm">{o.t}</b>
                    <span className="text-xs text-ink/55">{o.d}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {preset === 'rango' && (
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" className="input w-auto text-base" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="Desde" />
          <span className="text-ink/50">al</span>
          <input type="date" className="input w-auto text-base" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="Hasta" />
        </div>
      )}

      {moveErr && (
        <div className="card bg-yellow/30 p-4 text-sm">
          <b>Los costos todavía no están activados.</b> {moveErr} Mientras tanto ves solo las ventas.
        </div>
      )}

      {/* the answer, in words */}
      <section className={`rounded-3xl p-6 text-white md:p-8 ${s.net >= 0 ? 'bg-blue' : 'bg-orange'}`}>
        <p className="text-sm font-bold text-white/80">
          {rangeText} · {s.net >= 0 ? 'Te quedaron' : 'Faltaron'}
        </p>
        <p className="mt-1 text-4xl font-extrabold tracking-tight md:text-5xl">{fmt(Math.abs(s.net))}</p>
        <ul className="mt-4 space-y-1.5 text-[15px] font-semibold text-white/95">
          {said.map((t) => (
            <li key={t}>• {t}</li>
          ))}
        </ul>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((t) => (
          <div key={t.k} className="card p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-ink/55">
              {t.dot && <i className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: t.dot }} />}
              {t.k}
            </p>
            <p className={`mt-1 text-2xl font-extrabold tracking-tight md:text-3xl ${t.v < 0 ? 'text-red-700' : ''}`}>{fmt(t.v)}</p>
            <p className="text-xs text-ink/55">{t.sub}</p>
            <div className="mt-1">
              <Delta cur={t.v} prev={t.p} upIsGood={t.good} />
            </div>
          </div>
        ))}
      </div>

      {/* sub-views */}
      <div className="flex gap-1 rounded-full bg-cream p-1">
        {(
          [
            ['resumen', '📊 Resumen'],
            ['costos', `🧾 Facturas y gastos`],
            ['libro', '📒 Libro'],
          ] as const
        ).map(([v, l]) => (
          <button key={v} onClick={() => setView(v)} className={`flex-1 rounded-full px-3 py-2 text-sm font-bold ${view === v ? 'bg-white shadow-sm' : 'text-ink/50'}`}>
            {l}
          </button>
        ))}
      </div>

      {view === 'resumen' && (
        <>
          <section className="card p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-4 text-sm font-semibold">
                <span className="flex items-center gap-1.5">
                  <i className="inline-block h-3 w-3 rounded-sm" style={{ background: INC }} /> Entró
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="inline-block h-3 w-3 rounded-sm" style={{ background: COST }} /> Salió
                </span>
              </div>
              <span className="flex gap-1 rounded-full bg-cream p-1">
                {(['dia', 'semana', 'mes'] as const).map((g) => (
                  <button key={g} onClick={() => setGroup(g)} className={`rounded-full px-3 py-1 text-sm font-bold ${group === g ? 'bg-white shadow-sm' : 'text-ink/50'}`}>
                    {g === 'dia' ? 'Día' : g === 'semana' ? 'Semana' : 'Mes'}
                  </button>
                ))}
              </span>
            </div>
            {s.income || s.costs ? <Bars data={series} fmt={fmt} /> : <p className="py-12 text-center text-ink/50">No hay movimientos en este período.</p>}
            <p className="mt-2 text-xs text-ink/45">No cuenta pedidos anulados ni los de la papelera.</p>
          </section>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="card p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-lg font-extrabold">¿En qué se va la plata?</h3>
                <span className="text-sm font-bold">{fmt(s.costs)}</span>
              </div>
              <div className="mt-3 space-y-2.5">
                {cats.length === 0 && (
                  <p className="text-sm text-ink/50">
                    Sin gastos cargados.{' '}
                    <button className="font-bold text-blue underline" onClick={() => setEditing({ m: null, kind: 'egreso' })}>
                      Cargá la primera factura
                    </button>
                  </p>
                )}
                {cats.map((c) => (
                  <button key={c.k} className="block w-full text-left" onClick={() => (setCatFilter(c.k), setView('costos'))}>
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="font-semibold">
                        {catEmoji(c.k)} {c.k}
                      </span>
                      <span>
                        <b>{fmt(c.v)}</b> <span className="text-ink/50">· {pctText(c.pct)}</span>
                      </span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-cream">
                      <div className="h-2 rounded-full" style={{ width: `${Math.max(2, c.pct * 100)}%`, background: COST }} />
                    </div>
                  </button>
                ))}
              </div>
            </section>
            <section className="card p-5">
              <h3 className="text-lg font-extrabold">Caja del período</h3>
              <dl className="mt-3 space-y-2 text-sm">
                {[
                  ['Saldo al empezar', book.opening],
                  ['Entró', book.debe],
                  ['Salió', -book.haber],
                ].map(([k, v]) => (
                  <div key={k as string} className="flex justify-between">
                    <dt className="text-ink/60">{k}</dt>
                    <dd className="font-semibold">{(v as number) < 0 ? `− ${fmt(-(v as number))}` : fmt(v as number)}</dd>
                  </div>
                ))}
                <div className="flex justify-between border-t border-ink/10 pt-2 text-base">
                  <dt className="font-bold">Saldo al terminar</dt>
                  <dd className={`font-extrabold ${book.closing < 0 ? 'text-red-700' : ''}`}>{fmt(book.closing)}</dd>
                </div>
              </dl>
              <button className="mt-4 text-sm font-bold text-blue underline" onClick={() => setView('libro')}>
                Ver el libro con cada movimiento →
              </button>
            </section>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="card p-5">
              <h3 className="text-lg font-extrabold">Collares más vendidos</h3>
              <div className="mt-3 space-y-2">
                {top.collars.length === 0 && <p className="text-sm text-ink/50">Sin datos todavía.</p>}
                {top.collars.map(([k, n]) => (
                  <div key={k}>
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">{k}</span>
                      <span className="font-bold">{n}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-cream">
                      <div className="h-2 rounded-full bg-blue" style={{ width: `${(n / maxCollar) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="card p-5">
              <h3 className="text-lg font-extrabold">Piezas más elegidas</h3>
              <div className="mt-3 space-y-2">
                {top.pieces.length === 0 && <p className="text-sm text-ink/50">Sin datos todavía.</p>}
                {top.pieces.map(([id, n]) => (
                  <div key={id}>
                    <div className="flex justify-between text-sm">
                      <span className="font-semibold">{catalogById[id]?.name ?? 'Pieza borrada'}</span>
                      <span className="font-bold">{n}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-cream">
                      <div className="h-2 rounded-full bg-blue" style={{ width: `${(n / maxPiece) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

      {view === 'costos' && (
        <section className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary btn-sm" onClick={() => setEditing({ m: null, kind: 'egreso' })} disabled={!!moveErr}>
                ＋ Cargar factura o gasto
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing({ m: null, kind: 'ingreso' })} disabled={!!moveErr}>
                ＋ Otro ingreso
              </button>
            </div>
            <input className="input w-full text-base sm:w-60" placeholder="Buscar proveedor o detalle" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {cats.length > 1 && (
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="chip" data-on={!catFilter} onClick={() => setCatFilter('')}>
                Todas
              </button>
              {[...new Set(s.moves.map((m) => m.category))].map((c) => (
                <button key={c} className="chip" data-on={catFilter === c} onClick={() => setCatFilter(catFilter === c ? '' : c)}>
                  {catEmoji(c)} {c}
                </button>
              ))}
            </div>
          )}
          <ul className="mt-4 divide-y divide-ink/5">
            {listed.length === 0 && <li className="py-10 text-center text-ink/50">{s.moves.length ? 'Nada coincide con el filtro.' : 'No hay facturas ni gastos cargados en este período.'}</li>}
            {listed.map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-cream text-lg">{catEmoji(m.category)}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{m.supplier || m.category}</p>
                  <p className="truncate text-sm text-ink/55">
                    {dmy(m.date)} · {m.category}
                    {m.description ? ` · ${m.description}` : ''}
                    {m.invoice_number ? ` · N° ${m.invoice_number}` : ''}
                    {m.payment_method ? ` · ${m.payment_method}` : ''}
                  </p>
                </div>
                <span className={`shrink-0 text-right font-extrabold ${m.kind === 'ingreso' ? 'text-emerald-700' : ''}`}>
                  {m.kind === 'ingreso' ? '+ ' : '− '}
                  {fmt(m.amount)}
                </span>
                <span className="flex shrink-0 gap-1">
                  {m.receipt_path && (
                    <button className="rounded-full p-2 hover:bg-cream" title="Ver comprobante" aria-label="Ver comprobante" onClick={() => openReceipt(m.receipt_path!)}>
                      📎
                    </button>
                  )}
                  <button className="rounded-full p-2 hover:bg-cream" title="Editar" aria-label="Editar" onClick={() => setEditing({ m, kind: m.kind })}>
                    ✏️
                  </button>
                  <button className="rounded-full p-2 hover:bg-cream" title="Borrar" aria-label="Borrar" onClick={() => remove(m)}>
                    🗑️
                  </button>
                </span>
              </li>
            ))}
          </ul>
          {listed.length > 0 && (
            <p className="mt-2 border-t border-ink/10 pt-3 text-right text-sm">
              {listed.length} movimiento{listed.length === 1 ? '' : 's'} · gastos <b>{fmt(listed.filter((m) => m.kind === 'egreso').reduce((a, m) => a + m.amount, 0))}</b>
            </p>
          )}
        </section>
      )}

      {view === 'libro' && (
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-baseline justify-between gap-2 p-5 pb-3">
            <h3 className="text-lg font-extrabold">Libro de caja</h3>
            <p className="text-xs text-ink/55">Debe = plata que entra · Haber = plata que sale · Saldo = lo que va quedando</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-cream text-left text-xs font-bold text-ink/60">
                <tr>
                  <th className="px-4 py-2">Fecha</th>
                  <th className="px-2 py-2">Concepto</th>
                  <th className="px-2 py-2 text-right">Debe</th>
                  <th className="px-2 py-2 text-right">Haber</th>
                  <th className="px-4 py-2 text-right">Saldo</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/5">
                <tr className="bg-cream/50">
                  <td className="px-4 py-2 text-ink/55">{range.start.toLocaleDateString('es-AR')}</td>
                  <td className="px-2 py-2 font-bold">Saldo anterior</td>
                  <td />
                  <td />
                  <td className="px-4 py-2 text-right font-bold">{fmt(book.opening)}</td>
                </tr>
                {book.rows.map((r, i) => (
                  <tr key={`${r.ref}-${i}`}>
                    <td className="px-4 py-2 whitespace-nowrap text-ink/55">{dmy(r.date)}</td>
                    <td className="max-w-[18rem] px-2 py-2">
                      <span className="block truncate font-semibold">{r.concept}</span>
                      <span className="text-xs text-ink/45">{r.category}</span>
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap" style={{ color: r.debe ? INC : undefined }}>
                      {r.debe ? fmt(r.debe) : ''}
                    </td>
                    <td className="px-2 py-2 text-right whitespace-nowrap" style={{ color: r.haber ? '#C2401F' : undefined }}>
                      {r.haber ? fmt(r.haber) : ''}
                    </td>
                    <td className={`px-4 py-2 text-right font-semibold whitespace-nowrap ${r.saldo < 0 ? 'text-red-700' : ''}`}>{fmt(r.saldo)}</td>
                  </tr>
                ))}
                {book.rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-ink/50">
                      No hay movimientos en este período.
                    </td>
                  </tr>
                )}
              </tbody>
              <tfoot className="bg-cream font-extrabold">
                <tr>
                  <td className="px-4 py-3" colSpan={2}>
                    Totales
                  </td>
                  <td className="px-2 py-3 text-right whitespace-nowrap">{fmt(book.debe)}</td>
                  <td className="px-2 py-3 text-right whitespace-nowrap">{fmt(book.haber)}</td>
                  <td className={`px-4 py-3 text-right whitespace-nowrap ${book.closing < 0 ? 'text-red-700' : ''}`}>{fmt(book.closing)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.m ? 'Editar movimiento' : editing?.kind === 'ingreso' ? 'Cargar otro ingreso' : 'Cargar factura de compra'}>
        {editing && (
          <MovementForm
            key={editing.m?.id ?? editing.kind}
            initial={editing.m}
            kind={editing.kind}
            history={mv}
            onDone={(saved) => {
              setMoves((l) => [saved, ...(l ?? []).filter((x) => x.id !== saved.id)].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)))
              setEditing(null)
              if (saved.date < iso(range.start) || saved.date >= iso(range.end)) toast(`Quedó guardado el ${dmy(saved.date)}, fuera del período que estás mirando`)
            }}
          />
        )}
      </Modal>
    </div>
  )
}
