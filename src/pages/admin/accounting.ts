/** Muna's books: turns orders + loaded invoices into results, a ledger and Excel/PDF files. */
import { styleName } from '../../lib/order'
import type { Movement, Order } from '../../lib/types'

export const DAY = 864e5
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const fromIso = (s: string) => new Date(`${s}T12:00:00`)
export const dmy = (s: string) => fromIso(s).toLocaleDateString('es-AR')

/** purchase categories, in the order they show up in the form */
export const COST_CATEGORIES = [
  { k: 'Insumos', emoji: '📿', hint: 'cuentas, mostacillas, pasantes' },
  { k: 'Hilo y paracord', emoji: '🧵', hint: '' },
  { k: 'Dijes y resina', emoji: '🦴', hint: 'resina, moldes, letras' },
  { k: 'Herrajes', emoji: '🔗', hint: 'hebillas, argollas' },
  { k: 'Packaging', emoji: '🎁', hint: 'bolsitas, tarjetas, stickers' },
  { k: 'Envíos', emoji: '🚚', hint: '' },
  { k: 'Publicidad', emoji: '📣', hint: 'Instagram, Meta' },
  { k: 'Herramientas', emoji: '🛠️', hint: '' },
  { k: 'Web y apps', emoji: '💻', hint: 'dominio, suscripciones' },
  { k: 'Comisiones', emoji: '💳', hint: 'Mercado Pago, banco' },
  { k: 'Impuestos', emoji: '🧾', hint: 'monotributo, IIBB' },
  { k: 'Otros', emoji: '📦', hint: '' },
] as const
export const INCOME_CATEGORIES = [
  { k: 'Venta por fuera de la web', emoji: '🛍️', hint: 'feria, en mano' },
  { k: 'Aporte', emoji: '💰', hint: 'plata que pusieron las dueñas' },
  { k: 'Otros ingresos', emoji: '✨', hint: '' },
] as const
export const PAY_METHODS = ['Efectivo', 'Transferencia', 'Mercado Pago', 'Tarjeta']
export const catEmoji = (k: string) => [...COST_CATEGORIES, ...INCOME_CATEGORIES].find((c) => c.k === k)?.emoji ?? '📦'

export const SOURCE_LABEL: Record<string, string> = { web: 'Venta web', manual: 'Venta manual', whatsapp: 'Venta por WhatsApp' }

/** one line of the ledger: debe = money in, haber = money out */
export interface Entry {
  date: string
  concept: string
  category: string
  debe: number
  haber: number
  saldo: number
  ref?: string
}

export interface Period {
  start: Date
  end: Date // exclusive
}
const inPeriod = (day: string, p: Period) => day >= iso(p.start) && day < iso(p.end)
export const saleDay = (o: Order) => iso(new Date(o.created_at))

export function summarize(sales: Order[], moves: Movement[], p: Period) {
  const s = sales.filter((o) => inPeriod(saleDay(o), p))
  const m = moves.filter((x) => inPeriod(x.date, p))
  const salesTotal = s.reduce((a, o) => a + (o.total || 0), 0)
  const otherIncome = m.filter((x) => x.kind === 'ingreso').reduce((a, x) => a + x.amount, 0)
  const costs = m.filter((x) => x.kind === 'egreso').reduce((a, x) => a + x.amount, 0)
  const income = salesTotal + otherIncome
  const net = income - costs
  return { sales: s, moves: m, count: s.length, salesTotal, otherIncome, income, costs, net, margin: income > 0 ? net / income : null }
}
export type Summary = ReturnType<typeof summarize>

export function byCategory(moves: Movement[]) {
  const map = new Map<string, number>()
  for (const x of moves) if (x.kind === 'egreso') map.set(x.category, (map.get(x.category) ?? 0) + x.amount)
  const total = [...map.values()].reduce((a, b) => a + b, 0)
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v, pct: total ? v / total : 0 }))
}

/** every sale and movement in date order, with a running balance that starts from everything before the period */
export function ledger(sales: Order[], moves: Movement[], p: Period) {
  const all: Omit<Entry, 'saldo'>[] = [
    ...sales.map((o) => ({
      date: saleDay(o),
      concept: `${o.code ?? 'Venta'} · ${o.customer_snapshot?.full_name || o.customer_snapshot?.email || 'Cliente'}${o.pet_snapshot?.name ? ` (${o.pet_snapshot.name})` : ''}`,
      category: SOURCE_LABEL[o.source ?? 'web'] ?? 'Venta',
      debe: o.total || 0,
      haber: 0,
      ref: o.id,
    })),
    ...moves.map((x) => ({
      date: x.date,
      concept: [x.supplier, x.description].filter(Boolean).join(' · ') || x.category,
      category: x.category,
      debe: x.kind === 'ingreso' ? x.amount : 0,
      haber: x.kind === 'egreso' ? x.amount : 0,
      ref: x.id,
    })),
  ].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.debe - a.debe))
  const from = iso(p.start)
  const to = iso(p.end)
  let opening = 0
  const rows: Entry[] = []
  let saldo = 0
  for (const e of all) {
    if (e.date < from) opening += e.debe - e.haber
    else if (e.date < to) {
      if (!rows.length) saldo = opening
      saldo += e.debe - e.haber
      rows.push({ ...e, saldo })
    }
  }
  const debe = rows.reduce((a, r) => a + r.debe, 0)
  const haber = rows.reduce((a, r) => a + r.haber, 0)
  return { opening, rows, debe, haber, closing: opening + debe - haber }
}

/* ---------------- files ---------------- */
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}

type Cell = { value?: string | number | Date | null; type?: unknown; format?: string; fontWeight?: 'bold'; backgroundColor?: string; textColor?: string; align?: 'left' | 'center' | 'right'; span?: number; fontSize?: number; height?: number } | null
const MONEY = '"$"#,##0.00;[Red]-"$"#,##0.00'
const head = (cols: string[], bg = '#465AE1'): Cell[] => cols.map((value) => ({ value, fontWeight: 'bold', backgroundColor: bg, textColor: '#FFFFFF' }))
const money = (n: number, extra: Partial<NonNullable<Cell>> = {}): Cell => ({ value: Math.round(n * 100) / 100, type: Number, format: MONEY, ...extra })
const date = (s: string): Cell => ({ value: fromIso(s), type: Date, format: 'dd/mm/yyyy' })
const text = (value: string, extra: Partial<NonNullable<Cell>> = {}): Cell => ({ value, ...extra })
const total = (label: string, span: number, ...vals: number[]): Cell[] => [text(label, { fontWeight: 'bold', backgroundColor: '#FFF7F2' }), ...Array(span - 1).fill({ value: '', backgroundColor: '#FFF7F2' }), ...vals.map((v) => money(v, { fontWeight: 'bold', backgroundColor: '#FFF7F2' }))]

interface Sheet {
  sheet: string
  data: Cell[][]
  columns: { width: number }[]
  stickyRowsCount?: number
}

function salesSheet(s: Summary, statusLabel: (k: string) => string): Sheet {
  const rows = [...s.sales].sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
  return {
    sheet: 'Ventas',
    stickyRowsCount: 1,
    columns: [12, 12, 26, 28, 16, 14, 24, 18, 18, 14].map((width) => ({ width })),
    data: [
      head(['Código', 'Fecha', 'Cliente', 'Email', 'Teléfono', 'Mascota', 'Collar', 'Estado', 'Origen', 'Total']),
      ...rows.map((o) => {
        const c = o.customer_snapshot ?? {}
        return [
          text(o.code ?? ''),
          date(saleDay(o)),
          text(c.full_name ?? ''),
          text(c.email ?? ''),
          text(c.phone ?? ''),
          text(o.pet_snapshot?.name ?? ''),
          text(o.design ? `${styleName(o.design.style)} ${o.design.dije ? 'con dije' : 'sin dije'}` : ''),
          text(statusLabel(o.status)),
          text(SOURCE_LABEL[o.source ?? 'web'] ?? ''),
          money(o.total || 0),
        ]
      }),
      total(`${rows.length} ventas`, 9, s.salesTotal),
    ],
  }
}

function costsSheet(s: Summary): Sheet {
  const rows = [...s.moves].sort((a, b) => (a.date < b.date ? -1 : 1))
  const out = rows.filter((x) => x.kind === 'egreso')
  const inc = rows.filter((x) => x.kind === 'ingreso')
  const line = (x: Movement) => [date(x.date), text(x.supplier ?? ''), text(x.category), text(x.description ?? ''), text(x.invoice_number ?? ''), text(x.payment_method ?? ''), money(x.amount)]
  const data: Cell[][] = [head(['Fecha', 'Proveedor', 'Categoría', 'Detalle', 'N° factura', 'Medio de pago', 'Importe'], '#F55A32'), ...out.map(line), total(`${out.length} comprobantes`, 6, s.costs)]
  if (inc.length) data.push([], head(['Fecha', 'De quién', 'Categoría', 'Detalle', 'N° comprobante', 'Medio de pago', 'Importe'], '#6EC8BE'), ...inc.map(line), total('Otros ingresos', 6, s.otherIncome))
  return { sheet: 'Costos', stickyRowsCount: 1, columns: [12, 24, 20, 34, 14, 16, 14].map((width) => ({ width })), data }
}

function ledgerSheet(l: ReturnType<typeof ledger>, start: Date): Sheet {
  return {
    sheet: 'Libro',
    stickyRowsCount: 1,
    columns: [12, 44, 22, 16, 16, 16].map((width) => ({ width })),
    data: [
      head(['Fecha', 'Concepto', 'Categoría', 'Debe (entra)', 'Haber (sale)', 'Saldo']),
      [date(iso(start)), text('Saldo anterior', { fontWeight: 'bold' }), null, null, null, money(l.opening, { fontWeight: 'bold' })],
      ...l.rows.map((r) => [date(r.date), text(r.concept), text(r.category), r.debe ? money(r.debe) : null, r.haber ? money(r.haber) : null, money(r.saldo)]),
      total('Totales del período', 3, l.debe, l.haber, l.closing),
    ],
  }
}

function summarySheet(s: Summary, prev: Summary | null, cats: ReturnType<typeof byCategory>, rangeText: string, l: ReturnType<typeof ledger>): Sheet {
  const row = (k: string, v: number, p?: number | null, bold = false): Cell[] => [text(k, bold ? { fontWeight: 'bold' } : {}), money(v, bold ? { fontWeight: 'bold' } : {}), p == null ? null : money(p), p == null || !p ? null : { value: (v - p) / Math.abs(p), type: Number, format: '+0%;-0%' }]
  return {
    sheet: 'Resumen',
    columns: [30, 18, 18, 12].map((width) => ({ width })),
    data: [
      [text('Muna Club · Ventas y costos', { fontWeight: 'bold', fontSize: 16, height: 26 })],
      [text(rangeText)],
      [],
      head(['Resultado', 'Este período', prev ? 'Período anterior' : '', prev ? 'Cambio' : '']),
      row(`Ventas (${s.count})`, s.salesTotal, prev?.salesTotal),
      row('Otros ingresos', s.otherIncome, prev?.otherIncome),
      row('Total ingresos', s.income, prev?.income, true),
      row('Costos y gastos', s.costs, prev?.costs, true),
      row('Ganancia neta', s.net, prev?.net, true),
      [text('Margen'), s.margin == null ? null : { value: s.margin, type: Number, format: '0%' }, prev?.margin == null ? null : { value: prev.margin, type: Number, format: '0%' }],
      [text('Ticket promedio'), money(s.count ? s.salesTotal / s.count : 0), prev ? money(prev.count ? prev.salesTotal / prev.count : 0) : null],
      [],
      head(['Caja', 'Importe', '', '']),
      [text('Saldo al empezar'), money(l.opening)],
      [text('Entró (debe)'), money(l.debe)],
      [text('Salió (haber)'), money(l.haber)],
      [text('Saldo al terminar', { fontWeight: 'bold' }), money(l.closing, { fontWeight: 'bold' })],
      [],
      head(['Costos por categoría', 'Importe', '% del total', ''], '#F55A32'),
      ...cats.map((c) => [text(c.k), money(c.v), { value: c.pct, type: Number, format: '0%' }, null] as Cell[]),
    ],
  }
}

async function writeBook(sheets: Sheet[], name: string) {
  const { default: writeXlsxFile } = await import('write-excel-file/universal')
  const blob = await (writeXlsxFile as unknown as (s: Sheet[]) => { toBlob(): Promise<Blob> })(sheets).toBlob()
  download(blob, name)
}

export interface ExportCtx {
  s: Summary
  prev: Summary | null
  l: ReturnType<typeof ledger>
  cats: ReturnType<typeof byCategory>
  start: Date
  rangeText: string
  fileTag: string
  statusLabel: (k: string) => string
}
export const exportFull = (c: ExportCtx) => writeBook([summarySheet(c.s, c.prev, c.cats, c.rangeText, c.l), ledgerSheet(c.l, c.start), salesSheet(c.s, c.statusLabel), costsSheet(c.s)], `muna-contabilidad-${c.fileTag}.xlsx`)
export const exportSales = (c: ExportCtx) => writeBook([salesSheet(c.s, c.statusLabel)], `muna-ventas-${c.fileTag}.xlsx`)
export const exportCosts = (c: ExportCtx) => writeBook([costsSheet(c.s)], `muna-costos-${c.fileTag}.xlsx`)

export async function exportPdf(c: ExportCtx, fmt: (n: number) => string, insights: string[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const doc = new jsPDF()
  const lastY = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY
  doc.setFontSize(18)
  doc.text('Muna Club · Ventas y costos', 14, 18)
  doc.setFontSize(10)
  doc.setTextColor(110)
  doc.text(c.rangeText, 14, 25)
  doc.setTextColor(20)
  doc.setFontSize(11)
  const lines = doc.splitTextToSize(insights.join('  '), 182)
  doc.text(lines, 14, 33)
  const y0 = 33 + lines.length * 5 + 2
  const d = (v: number, p?: number) => (p ? `${v >= p ? '+' : ''}${Math.round(((v - p) / Math.abs(p)) * 100)}%` : '')
  autoTable(doc, {
    startY: y0,
    head: [['Resultado', 'Este período', c.prev ? 'Anterior' : '', c.prev ? 'Cambio' : '']],
    body: [
      [`Ventas (${c.s.count})`, fmt(c.s.salesTotal), c.prev ? fmt(c.prev.salesTotal) : '', d(c.s.salesTotal, c.prev?.salesTotal)],
      ['Otros ingresos', fmt(c.s.otherIncome), c.prev ? fmt(c.prev.otherIncome) : '', ''],
      ['Costos y gastos', fmt(c.s.costs), c.prev ? fmt(c.prev.costs) : '', d(c.s.costs, c.prev?.costs)],
      ['Ganancia neta', fmt(c.s.net), c.prev ? fmt(c.prev.net) : '', d(c.s.net, c.prev?.net)],
      ['Margen', c.s.margin == null ? '—' : `${Math.round(c.s.margin * 100)}%`, c.prev?.margin == null ? '' : `${Math.round(c.prev.margin * 100)}%`, ''],
    ],
    styles: { fontSize: 10 },
    headStyles: { fillColor: [70, 90, 225] },
    columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
  })
  if (c.cats.length)
    autoTable(doc, {
      startY: lastY() + 6,
      head: [['Costos por categoría', 'Importe', '%']],
      body: c.cats.map((x) => [x.k, fmt(x.v), `${Math.round(x.pct * 100)}%`]),
      styles: { fontSize: 10 },
      headStyles: { fillColor: [245, 90, 50] },
      columnStyles: { 1: { halign: 'right' }, 2: { halign: 'right' } },
    })
  autoTable(doc, {
    startY: lastY() + 6,
    head: [['Fecha', 'Concepto', 'Debe', 'Haber', 'Saldo']],
    body: [['', 'Saldo anterior', '', '', fmt(c.l.opening)], ...c.l.rows.map((r) => [dmy(r.date), r.concept, r.debe ? fmt(r.debe) : '', r.haber ? fmt(r.haber) : '', fmt(r.saldo)]), ['', 'Totales', fmt(c.l.debe), fmt(c.l.haber), fmt(c.l.closing)]],
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [70, 90, 225] },
    columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } },
  })
  doc.save(`muna-contabilidad-${c.fileTag}.pdf`)
}
