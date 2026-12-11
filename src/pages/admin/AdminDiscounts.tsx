import { useEffect, useState } from 'react'
import Loader from '../../components/Loader'
import Modal from '../../components/Modal'
import { toast } from '../../components/Toast'
import { discounts as api, type DiscountInput } from '../../lib/api'
import { money } from '../../lib/order'
import type { DiscountCode } from '../../lib/types'

const today = () => new Date().toLocaleDateString('en-CA')
const shortDate = (d: string) => new Date(d + 'T12:00').toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })
// Argentine style: 12.500 or 12500
const num = (s: string) => Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/\./g, '')) || 0

/** what the customer gets, in plain words */
function discountText(d: Pick<DiscountCode, 'kind' | 'value' | 'min_total'>) {
  const what = d.kind === 'percent' ? `${d.value}% de descuento` : `${money(d.value)} de descuento`
  return d.min_total > 0 ? `${what} en compras desde ${money(d.min_total)}` : `${what} en todas las compras`
}

function stateOf(d: DiscountCode): { label: string; cls: string } {
  if (!d.active) return { label: 'Pausado', cls: 'bg-ink/10 text-ink/60' }
  if (d.ends_at && today() > d.ends_at) return { label: 'Vencido', cls: 'bg-ink/10 text-ink/60' }
  if (d.max_uses != null && (d.uses ?? 0) >= d.max_uses) return { label: 'Agotado', cls: 'bg-ink/10 text-ink/60' }
  if (d.starts_at && today() < d.starts_at) return { label: 'Programado', cls: 'bg-yellow text-ink' }
  return { label: 'Activo', cls: 'bg-teal text-white' }
}

export default function AdminDiscounts() {
  const [list, setList] = useState<DiscountCode[] | null>(null)
  const [editing, setEditing] = useState<DiscountCode | 'new' | null>(null)
  const load = () => api.all().then(setList).catch((e) => (setList([]), toast(e.message, 'error')))
  useEffect(() => {
    load()
  }, [])
  if (!list) return <Loader />

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      toast(ok)
      load()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-ink/60">Los clientes escriben el código en el resumen del pedido, antes de enviarlo. El descuento lo calcula la base de datos, así que nadie puede inventarse uno.</p>
        <button className="btn btn-primary" onClick={() => setEditing('new')}>
          + Nuevo código
        </button>
      </div>
      {list.length === 0 && <p className="card mt-6 p-8 text-center text-ink/60">Todavía no creaste códigos de descuento.</p>}
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {list.map((d) => {
          const st = stateOf(d)
          return (
            <div key={d.id} className="card flex flex-col gap-3 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-xl bg-cream px-3 py-1 font-mono text-lg font-extrabold tracking-wider">{d.code}</span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
              </div>
              <p className="font-bold">{discountText(d)}</p>
              <ul className="flex-1 space-y-0.5 text-sm text-ink/65">
                <li>
                  Usado {d.uses ?? 0} {d.uses === 1 ? 'vez' : 'veces'}
                  {d.max_uses != null && ` de ${d.max_uses}`}
                </li>
                {d.once_per_customer && <li>Una vez por cliente</li>}
                {(d.starts_at || d.ends_at) && (
                  <li>
                    {d.starts_at && `Desde el ${shortDate(d.starts_at)}`}
                    {d.starts_at && d.ends_at && ' · '}
                    {d.ends_at && `Hasta el ${shortDate(d.ends_at)}`}
                  </li>
                )}
                {d.note && <li className="italic">{d.note}</li>}
              </ul>
              <div className="flex gap-2">
                <button className="btn btn-ghost btn-sm flex-1" onClick={() => setEditing(d)}>
                  Editar
                </button>
                <button className="btn btn-ghost btn-sm flex-1" onClick={() => act(() => api.save(strip(d, { active: !d.active }), d.id), d.active ? 'Código pausado' : 'Código activado ✨')}>
                  {d.active ? 'Pausar' : 'Activar'}
                </button>
                <button className="btn btn-ghost btn-sm" title="Borrar" onClick={() => confirm(`¿Borrar el código ${d.code}? Los pedidos que lo usaron no cambian.`) && act(() => api.remove(d.id), 'Código borrado')}>
                  🗑️
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing === 'new' ? 'Nuevo código de descuento' : 'Editar código'}>
        {editing && (
          <DiscountForm
            initial={editing === 'new' ? null : editing}
            onDone={() => {
              setEditing(null)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}

const strip = (d: DiscountCode, patch: Partial<DiscountInput> = {}): DiscountInput => {
  const { id: _id, created_at: _c, uses: _u, ...rest } = d
  return { ...rest, ...patch }
}

function DiscountForm({ initial, onDone }: { initial: DiscountCode | null; onDone: () => void }) {
  const [f, setF] = useState({
    code: initial?.code ?? '',
    kind: initial?.kind ?? ('percent' as DiscountCode['kind']),
    value: initial ? String(initial.value) : '',
    useMin: (initial?.min_total ?? 0) > 0,
    min_total: initial?.min_total ? String(initial.min_total) : '',
    starts_at: initial?.starts_at ?? '',
    ends_at: initial?.ends_at ?? '',
    max_uses: initial?.max_uses ? String(initial.max_uses) : '',
    once_per_customer: initial?.once_per_customer ?? false,
    active: initial?.active ?? true,
    note: initial?.note ?? '',
  })
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof f>) => setF((o) => ({ ...o, ...p }))
  const value = num(f.value)
  const min = f.useMin ? num(f.min_total) : 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const code = f.code.trim().toUpperCase()
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return toast('El código va de 3 a 30 letras o números, sin espacios', 'error')
    if (!(value > 0)) return toast('Poné cuánto descuenta', 'error')
    if (f.kind === 'percent' && value > 100) return toast('El porcentaje no puede pasar de 100', 'error')
    if (f.useMin && !(min > 0)) return toast('Poné el monto mínimo de compra', 'error')
    if (f.starts_at && f.ends_at && f.ends_at < f.starts_at) return toast('La fecha de fin es antes que la de inicio', 'error')
    setBusy(true)
    try {
      await api.save(
        {
          code,
          kind: f.kind,
          value,
          min_total: min,
          starts_at: f.starts_at || null,
          ends_at: f.ends_at || null,
          max_uses: num(f.max_uses) > 0 ? Math.floor(num(f.max_uses)) : null,
          once_per_customer: f.once_per_customer,
          active: f.active,
          note: f.note.trim() || null,
        },
        initial?.id,
      )
      toast(initial ? 'Cambios guardados' : `Código ${code} creado 🏷️`)
      onDone()
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const toggle = (on: boolean, label: string, onClick: () => void) => (
    <button type="button" onClick={onClick} className={`flex-1 rounded-full px-3 py-2 text-sm font-bold ${on ? 'bg-white shadow-sm' : 'text-ink/50'}`}>
      {label}
    </button>
  )

  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
      <div className="sm:col-span-2">
        <label className="label">Código (lo que escribe el cliente)</label>
        <input className="input font-mono uppercase tracking-wider" value={f.code} onChange={(e) => set({ code: e.target.value.replace(/\s/g, '') })} placeholder="MUNA10" maxLength={30} autoFocus={!initial} />
      </div>

      <div className="sm:col-span-2">
        <label className="label">Tipo de descuento</label>
        <div className="flex gap-1 rounded-full bg-cream p-1">
          {toggle(f.kind === 'percent', '% Porcentaje', () => set({ kind: 'percent' }))}
          {toggle(f.kind === 'fixed', '$ Monto fijo', () => set({ kind: 'fixed' }))}
        </div>
      </div>
      <div className="sm:col-span-2">
        <label className="label">{f.kind === 'percent' ? 'Porcentaje' : 'Monto a descontar'}</label>
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-bold text-ink/40">{f.kind === 'percent' ? '%' : '$'}</span>
          <input className="input pl-9" value={f.value} onChange={(e) => set({ value: e.target.value })} inputMode="decimal" placeholder={f.kind === 'percent' ? '10' : '2000'} />
        </div>
      </div>

      <div className="sm:col-span-2">
        <label className="label">¿En qué compras aplica?</label>
        <div className="flex gap-1 rounded-full bg-cream p-1">
          {toggle(!f.useMin, 'Todas las compras', () => set({ useMin: false }))}
          {toggle(f.useMin, 'Desde un monto', () => set({ useMin: true }))}
        </div>
        {f.useMin && (
          <div className="relative mt-2">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 font-bold text-ink/40">$</span>
            <input className="input pl-9" value={f.min_total} onChange={(e) => set({ min_total: e.target.value })} inputMode="numeric" placeholder="Compra mínima, ej: 15000" />
          </div>
        )}
      </div>

      <div>
        <label className="label">Válido desde (opcional)</label>
        <input type="date" className="input" value={f.starts_at} onChange={(e) => set({ starts_at: e.target.value })} />
      </div>
      <div>
        <label className="label">Válido hasta (opcional)</label>
        <input type="date" className="input" value={f.ends_at} onChange={(e) => set({ ends_at: e.target.value })} />
      </div>
      <div>
        <label className="label">Usos totales (vacío = sin límite)</label>
        <input className="input" value={f.max_uses} onChange={(e) => set({ max_uses: e.target.value.replace(/\D/g, '') })} inputMode="numeric" placeholder="Sin límite" />
      </div>
      <label className="flex cursor-pointer items-center gap-2 self-end pb-3 text-sm font-bold">
        <input type="checkbox" className="size-5 accent-pink" checked={f.once_per_customer} onChange={(e) => set({ once_per_customer: e.target.checked })} />
        Una vez por cliente
      </label>
      <div className="sm:col-span-2">
        <label className="label">Nota interna (opcional)</label>
        <input className="input" value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Ej: para seguidores de Instagram" />
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-sm font-bold sm:col-span-2">
        <input type="checkbox" className="size-5 accent-pink" checked={f.active} onChange={(e) => set({ active: e.target.checked })} />
        Activo (los clientes ya pueden usarlo)
      </label>

      {value > 0 && <p className="rounded-2xl bg-yellow/40 p-3 text-sm sm:col-span-2">Así queda: <b>{discountText({ kind: f.kind, value, min_total: min })}</b></p>}
      <button className="btn btn-primary sm:col-span-2" disabled={busy}>
        {busy ? 'Guardando…' : initial ? 'Guardar cambios' : 'Crear código'}
      </button>
    </form>
  )
}
