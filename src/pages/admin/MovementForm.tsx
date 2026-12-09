import { useMemo, useState } from 'react'
import { toast } from '../../components/Toast'
import { movements, type MovementInput } from '../../lib/api'
import { shrinkPhoto } from '../../lib/photo'
import type { Movement } from '../../lib/types'
import { COST_CATEGORIES, INCOME_CATEGORIES, iso, PAY_METHODS } from './accounting'

/** load or edit a purchase invoice / expense, or another income */
export default function MovementForm({ initial, kind: kind0, history, onDone }: { initial?: Movement | null; kind: Movement['kind']; history: Movement[]; onDone: (m: Movement) => void }) {
  const [f, setF] = useState({
    kind: initial?.kind ?? kind0,
    date: initial?.date ?? iso(new Date()),
    supplier: initial?.supplier ?? '',
    category: initial?.category ?? (kind0 === 'egreso' ? 'Insumos' : 'Venta por fuera de la web'),
    description: initial?.description ?? '',
    amount: initial ? String(initial.amount) : '',
    payment_method: initial?.payment_method ?? '',
    invoice_number: initial?.invoice_number ?? '',
    receipt_path: initial?.receipt_path ?? '',
  })
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }))
  const cats = f.kind === 'egreso' ? COST_CATEGORIES : INCOME_CATEGORIES

  // suppliers already used, most frequent first, with the category they usually go in
  const suppliers = useMemo(() => {
    const m = new Map<string, { n: number; cat: string; pay: string }>()
    for (const x of history) if (x.supplier && x.kind === f.kind) {
      const k = x.supplier.trim()
      const o = m.get(k)
      m.set(k, { n: (o?.n ?? 0) + 1, cat: o?.cat ?? x.category, pay: o?.pay ?? x.payment_method ?? '' })
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n)
  }, [history, f.kind])

  // Argentine style: 12.500,50 · also accepts 12500.50
  const amount = Number(f.amount.includes(',') ? f.amount.replace(/\./g, '').replace(',', '.') : /\.\d{1,2}$/.test(f.amount) ? f.amount : f.amount.replace(/\./g, ''))

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!(amount > 0)) return toast('Poné el importe', 'error')
    setBusy(true)
    try {
      let receipt_path = f.receipt_path || null
      if (file) receipt_path = await movements.uploadReceipt(file.type.startsWith('image/') && !/hei[cf]/i.test(file.type) ? await shrinkPhoto(file, 1800).catch(() => file) : file)
      const row: MovementInput = {
        kind: f.kind,
        date: f.date,
        supplier: f.supplier.trim() || null,
        category: f.category,
        description: f.description.trim() || null,
        amount: Math.round(amount * 100) / 100,
        payment_method: f.payment_method || null,
        invoice_number: f.invoice_number.trim() || null,
        receipt_path,
      }
      const saved = await movements.save(row, initial?.id)
      toast(initial ? 'Cambios guardados' : f.kind === 'egreso' ? 'Factura cargada 🧾' : 'Ingreso cargado 💰')
      onDone(saved)
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      {!initial && (
        <div className="flex gap-1 rounded-full bg-cream p-1 sm:col-span-2">
          {(['egreso', 'ingreso'] as const).map((k) => (
            <button
              type="button"
              key={k}
              onClick={() => set({ kind: k, category: k === 'egreso' ? 'Insumos' : 'Venta por fuera de la web' })}
              className={`flex-1 rounded-full px-3 py-2 text-sm font-bold ${f.kind === k ? 'bg-white shadow-sm' : 'text-ink/50'}`}
            >
              {k === 'egreso' ? '🧾 Compra o gasto' : '💰 Otro ingreso'}
            </button>
          ))}
        </div>
      )}
      <div>
        <label className="label" htmlFor="mv-amount">
          Importe total
        </label>
        <div className="relative">
          <span className="absolute top-1/2 left-4 -translate-y-1/2 font-bold text-ink/40">$</span>
          <input id="mv-amount" className="input pl-8 text-lg font-bold" inputMode="decimal" autoFocus={!initial} placeholder="0" value={f.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^\d.,]/g, '') })} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="mv-date">
          Fecha
        </label>
        <input id="mv-date" type="date" className="input text-base" value={f.date} onChange={(e) => set({ date: e.target.value })} required />
      </div>
      <div className="sm:col-span-2">
        <span className="label">Categoría</span>
        <div className="flex flex-wrap gap-2">
          {cats.map((c) => (
            <button type="button" key={c.k} className="chip" data-on={f.category === c.k} onClick={() => set({ category: c.k })} title={c.hint}>
              {c.emoji} {c.k}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor="mv-sup">
          {f.kind === 'egreso' ? 'Proveedor' : 'De quién'}
        </label>
        <input
          id="mv-sup"
          list="mv-sups"
          className="input text-base"
          value={f.supplier}
          placeholder={f.kind === 'egreso' ? 'Ej: Mercería El Botón' : 'Ej: Feria de diciembre'}
          onChange={(e) => {
            const v = e.target.value
            const known = suppliers.find(([k]) => k.toLowerCase() === v.trim().toLowerCase())
            set({ supplier: v, ...(known && !initial ? { category: known[1].cat, payment_method: f.payment_method || known[1].pay } : {}) })
          }}
        />
        <datalist id="mv-sups">
          {suppliers.map(([k]) => (
            <option key={k} value={k} />
          ))}
        </datalist>
      </div>
      <div>
        <label className="label" htmlFor="mv-inv">
          N° de factura o ticket <span className="font-normal text-ink/45">(opcional)</span>
        </label>
        <input id="mv-inv" className="input text-base" value={f.invoice_number} onChange={(e) => set({ invoice_number: e.target.value })} placeholder="Ej: 0003-00012345" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="mv-desc">
          Detalle <span className="font-normal text-ink/45">(qué compraste)</span>
        </label>
        <input id="mv-desc" className="input text-base" value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder="Ej: 500 mostacillas nacaradas + 20 m de paracord rojo" />
      </div>
      <div className="sm:col-span-2">
        <span className="label">Cómo se pagó</span>
        <div className="flex flex-wrap gap-2">
          {PAY_METHODS.map((p) => (
            <button type="button" key={p} className="chip" data-on={f.payment_method === p} onClick={() => set({ payment_method: f.payment_method === p ? '' : p })}>
              {p}
            </button>
          ))}
        </div>
      </div>
      <div className="sm:col-span-2">
        <span className="label">Comprobante (foto o PDF)</span>
        <label className="flex cursor-pointer items-center gap-3 rounded-2xl border-2 border-dashed border-ink/15 p-4 transition hover:border-blue">
          <span className="text-2xl">{file || f.receipt_path ? '📎' : '📷'}</span>
          <span className="min-w-0 flex-1 text-sm">
            <b className="block truncate">{file ? file.name : f.receipt_path ? 'Ya tiene comprobante' : 'Sacale una foto a la factura'}</b>
            <span className="text-ink/55">{file || f.receipt_path ? 'Tocá para cambiarlo' : 'O subí el PDF. Queda guardado en privado.'}</span>
          </span>
          <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        {(file || f.receipt_path) && (
          <button type="button" className="mt-1 text-sm font-semibold text-ink/50 underline" onClick={() => (setFile(null), set({ receipt_path: '' }))}>
            Quitar comprobante
          </button>
        )}
      </div>
      <button className={`btn sm:col-span-2 ${f.kind === 'egreso' ? 'btn-primary' : 'btn-blue'}`} disabled={busy}>
        {busy ? 'Guardando…' : initial ? 'Guardar cambios' : f.kind === 'egreso' ? 'Cargar factura' : 'Cargar ingreso'}
      </button>
    </form>
  )
}
