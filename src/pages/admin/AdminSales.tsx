import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import Loader from '../../components/Loader'
import { statusDef, useStatuses } from '../../components/Status'
import { toast } from '../../components/Toast'
import { orders as api } from '../../lib/api'
import { money, styleName } from '../../lib/order'
import type { Order } from '../../lib/types'
import { useApp } from '../../store/app'

type Preset = 'hoy' | '7' | '30' | '90' | 'año' | 'todo' | 'rango'
type Group = 'dia' | 'semana' | 'mes'
const PRESETS: { v: Preset; label: string }[] = [
  { v: 'hoy', label: 'Hoy' },
  { v: '7', label: '7 días' },
  { v: '30', label: '30 días' },
  { v: '90', label: '3 meses' },
  { v: 'año', label: 'Año' },
  { v: 'todo', label: 'Todo' },
  { v: 'rango', label: 'Elegir fechas' },
]
const DAY = 864e5
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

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

/** single-series bar chart: one measure, one axis, hover for the exact value */
function Bars({ data, measure, fmt }: { data: { label: string; long: string; value: number; count: number }[]; measure: 'total' | 'count'; fmt: (n: number) => string }) {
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
  const H = 220
  const padL = 56
  const padB = 26
  const vals = data.map((d) => (measure === 'total' ? d.value : d.count))
  const max = Math.max(1, ...vals)
  // nice round top for the axis
  const mag = Math.pow(10, Math.floor(Math.log10(max)))
  const top = Math.ceil(max / mag / (max / mag > 5 ? 2 : 1)) * mag * (max / mag > 5 ? 2 : 1)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * top)
  const plotW = Math.max(10, w - padL - 8)
  const slot = plotW / Math.max(1, data.length)
  const barW = Math.max(2, Math.min(36, slot - 2))
  const y = (v: number) => 8 + (H - padB - 8) * (1 - v / top)
  const every = Math.ceil(data.length / Math.max(1, Math.floor(plotW / 56)))
  const short = (n: number) => (measure === 'count' ? String(Math.round(n)) : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${Math.round(n / 1e3)}k` : `$${n}`)
  return (
    <div ref={box} className="relative" onPointerLeave={() => setHover(null)}>
      <svg width={w} height={H} role="img" aria-label="Ventas por período">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={w - 4} y1={y(t)} y2={y(t)} stroke="rgba(43,24,56,.08)" />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="rgba(43,24,56,.55)">
              {short(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const v = vals[i]
          const x = padL + i * slot + (slot - barW) / 2
          const h = Math.max(0, y(0) - y(v))
          const r = Math.min(4, barW / 2, h)
          return (
            <g key={i} onPointerEnter={() => setHover(i)} onClick={() => setHover(i)}>
              {/* hit target: the whole column, bigger than the bar */}
              <rect x={padL + i * slot} y={8} width={slot} height={H - padB - 8} fill="transparent" />
              {v > 0 && <path d={`M${x},${y(0)} V${y(v) + r} Q${x},${y(v)} ${x + r},${y(v)} H${x + barW - r} Q${x + barW},${y(v)} ${x + barW},${y(v) + r} V${y(0)} Z`} fill={hover === i ? '#2F3FB8' : '#465AE1'} />}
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
      {hover !== null && data[hover] && (
        <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-xl bg-ink px-3 py-2 text-xs whitespace-nowrap text-white shadow-lg" style={{ left: Math.min(w - 70, Math.max(70, padL + hover * slot + slot / 2)) }}>
          <b className="block capitalize">{data[hover].long}</b>
          {fmt(data[hover].value)} · {data[hover].count} venta{data[hover].count === 1 ? '' : 's'}
        </div>
      )}
    </div>
  )
}

function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

export default function AdminSales() {
  const statuses = useStatuses()
  const { liveSite: site, catalogById } = useApp()
  const [all, setAll] = useState<Order[] | null>(null)
  const [preset, setPreset] = useState<Preset>('30')
  const [from, setFrom] = useState(iso(new Date(Date.now() - 30 * DAY)))
  const [to, setTo] = useState(iso(new Date()))
  const [group, setGroup] = useState<Group>('dia')
  const [measure, setMeasure] = useState<'total' | 'count'>('total')
  const fmt = (n: number) => money(n, site.pricing.currency)

  useEffect(() => {
    api
      .all()
      .then(setAll)
      .catch((e) => (setAll([]), toast(e.message, 'error')))
  }, [])

  // the range in local days [start, end)
  const range = useMemo(() => {
    const today = startOfDay(new Date())
    const end = new Date(today.getTime() + DAY)
    if (preset === 'hoy') return { start: today, end }
    if (preset === 'año') return { start: new Date(today.getFullYear(), 0, 1), end }
    if (preset === 'todo') {
      const first = (all ?? []).reduce((m, o) => (o.created_at < m ? o.created_at : m), new Date().toISOString())
      return { start: startOfDay(new Date(first)), end }
    }
    if (preset === 'rango') return { start: startOfDay(new Date(`${from}T12:00:00`)), end: new Date(startOfDay(new Date(`${to}T12:00:00`)).getTime() + DAY) }
    return { start: new Date(today.getTime() - (Number(preset) - 1) * DAY), end }
  }, [preset, from, to, all])

  // sensible grouping for the range length
  useEffect(() => {
    const days = (range.end.getTime() - range.start.getTime()) / DAY
    setGroup(days <= 31 ? 'dia' : days <= 120 ? 'semana' : 'mes')
  }, [range])

  const sales = useMemo(
    () => (all ?? []).filter((o) => !o.deleted_at && !statusDef(statuses, o.status).cancel && new Date(o.created_at) >= range.start && new Date(o.created_at) < range.end),
    [all, statuses, range],
  )

  const series = useMemo(() => {
    const out: { key: number; label: string; long: string; value: number; count: number }[] = []
    for (let d = bucketStart(range.start, group); d < range.end; d = bucketStart(nextBucket(d, group), group)) out.push({ key: d.getTime(), label: bucketLabel(d, group), long: bucketLabel(d, group, true), value: 0, count: 0 })
    for (const o of sales) {
      const k = bucketStart(new Date(o.created_at), group).getTime()
      const b = out.find((x) => x.key === k)
      if (b) {
        b.value += o.total || 0
        b.count++
      }
    }
    return out
  }, [sales, range, group])

  const top = useMemo(() => {
    const collars = new Map<string, number>()
    const pieces = new Map<string, number>()
    for (const o of sales) {
      if (o.design) {
        const k = `${styleName(o.design.style)} ${o.design.dije ? 'con dije' : 'sin dije'}`
        collars.set(k, (collars.get(k) ?? 0) + 1)
        for (const id of [...(o.design.pattern ?? []), ...(o.design.feature_ids ?? [])]) pieces.set(id, (pieces.get(id) ?? 0) + 1)
      }
    }
    const sort = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])
    return { collars: sort(collars), pieces: sort(pieces).slice(0, 8) }
  }, [sales])

  if (!all) return <Loader />
  const total = sales.reduce((s, o) => s + (o.total || 0), 0)
  const rangeText = `${range.start.toLocaleDateString('es-AR')} al ${new Date(range.end.getTime() - DAY).toLocaleDateString('es-AR')}`
  const rows = sales.map((o) => {
    const c = o.customer_snapshot ?? {}
    return {
      code: o.code ?? '',
      date: new Date(o.created_at),
      name: c.full_name ?? '',
      email: c.email ?? '',
      phone: c.phone ?? '',
      pet: o.pet_snapshot?.name ?? '',
      collar: o.design ? `${styleName(o.design.style)} ${o.design.dije ? 'con dije' : 'sin dije'}` : '',
      status: statusDef(statuses, o.status).label,
      source: o.source ?? 'web',
      total: o.total || 0,
    }
  })

  async function exportExcel() {
    try {
      const { default: writeXlsxFile } = await import('write-excel-file/universal')
      const head = ['Código', 'Fecha', 'Cliente', 'Email', 'Teléfono', 'Mascota', 'Collar', 'Estado', 'Origen', 'Total'].map((value) => ({ value, fontWeight: 'bold' as const }))
      const data = [head, ...rows.map((r) => [{ value: r.code }, { value: r.date, format: 'dd/mm/yyyy hh:mm' }, { value: r.name }, { value: r.email }, { value: r.phone }, { value: r.pet }, { value: r.collar }, { value: r.status }, { value: r.source }, { value: r.total, format: '#,##0' }])]
      const blob = await writeXlsxFile(data as never, { columns: [12, 18, 24, 28, 16, 14, 22, 18, 10, 12].map((width) => ({ width })) }).toBlob()
      download(blob, `muna-ventas-${iso(range.start)}-a-${iso(new Date(range.end.getTime() - DAY))}.xlsx`)
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  async function exportPdf() {
    try {
      const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
      const doc = new jsPDF({ orientation: 'landscape' })
      doc.setFontSize(18)
      doc.text('Muna Club · Ventas', 14, 18)
      doc.setFontSize(11)
      doc.text(`${rangeText} · ${sales.length} ventas · ${fmt(total)} · ticket promedio ${fmt(sales.length ? total / sales.length : 0)}`, 14, 26)
      autoTable(doc, {
        startY: 32,
        head: [['Código', 'Fecha', 'Cliente', 'Teléfono', 'Mascota', 'Collar', 'Estado', 'Total']],
        body: rows.map((r) => [r.code, r.date.toLocaleDateString('es-AR'), r.name || r.email, r.phone, r.pet, r.collar, r.status, fmt(r.total)]),
        styles: { fontSize: 9 },
        headStyles: { fillColor: [70, 90, 225] },
      })
      if (top.collars.length) {
        autoTable(doc, { head: [['Más vendidos', 'Cantidad']], body: top.collars.map(([k, n]) => [k, String(n)]), styles: { fontSize: 9 }, headStyles: { fillColor: [255, 135, 235], textColor: 20 } })
      }
      doc.save(`muna-ventas-${iso(range.start)}.pdf`)
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  const maxCollar = Math.max(1, ...top.collars.map(([, n]) => n))
  const maxPiece = Math.max(1, ...top.pieces.map(([, n]) => n))

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.v} className="chip" data-on={preset === p.v} onClick={() => setPreset(p.v)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <button onClick={exportExcel} className="btn btn-ghost btn-sm" disabled={!sales.length}>
            ⬇️ Excel
          </button>
          <button onClick={exportPdf} className="btn btn-ghost btn-sm" disabled={!sales.length}>
            ⬇️ PDF
          </button>
        </div>
      </div>
      {preset === 'rango' && (
        <div className="flex flex-wrap items-center gap-2">
          <input type="date" className="input w-auto text-base" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="Desde" />
          <span className="text-ink/50">al</span>
          <input type="date" className="input w-auto text-base" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="Hasta" />
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { k: 'Facturación', v: fmt(total) },
          { k: 'Ventas', v: String(sales.length) },
          { k: 'Ticket promedio', v: fmt(sales.length ? total / sales.length : 0) },
          { k: 'Con dije', v: sales.length ? `${Math.round((sales.filter((o) => o.design?.dije).length / sales.length) * 100)}%` : '—' },
        ].map((t) => (
          <div key={t.k} className="card p-4">
            <p className="text-sm font-semibold text-ink/55">{t.k}</p>
            <p className="mt-1 text-2xl font-extrabold tracking-tight md:text-3xl">{t.v}</p>
          </div>
        ))}
      </div>

      <section className="card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink/55">{rangeText} · no cuenta anulados ni la papelera</p>
          <div className="flex flex-wrap gap-2">
            <span className="flex gap-1 rounded-full bg-cream p-1">
              {(['total', 'count'] as const).map((m) => (
                <button key={m} onClick={() => setMeasure(m)} className={`rounded-full px-3 py-1 text-sm font-bold ${measure === m ? 'bg-white shadow-sm' : 'text-ink/50'}`}>
                  {m === 'total' ? '$' : 'Cantidad'}
                </button>
              ))}
            </span>
            <span className="flex gap-1 rounded-full bg-cream p-1">
              {(['dia', 'semana', 'mes'] as const).map((g) => (
                <button key={g} onClick={() => setGroup(g)} className={`rounded-full px-3 py-1 text-sm font-bold ${group === g ? 'bg-white shadow-sm' : 'text-ink/50'}`}>
                  {g === 'dia' ? 'Día' : g === 'semana' ? 'Semana' : 'Mes'}
                </button>
              ))}
            </span>
          </div>
        </div>
        {sales.length ? <Bars data={series} measure={measure} fmt={fmt} /> : <p className="py-12 text-center text-ink/50">No hay ventas en este período.</p>}
      </section>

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
    </div>
  )
}
