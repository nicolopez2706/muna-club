import { useEffect, useState } from 'react'
import Loader from '../../components/Loader'
import { toast } from '../../components/Toast'
import { orders as api } from '../../lib/api'
import { money, whatsappLink } from '../../lib/order'
import type { Order, OrderStatus } from '../../lib/types'
import { useApp } from '../../store/app'
import { STATUS } from '../Account'

export default function AdminOrders() {
  const site = useApp((s) => s.site)
  const [list, setList] = useState<Order[] | null>(null)
  const [filter, setFilter] = useState<OrderStatus | 'todos'>('todos')
  const [open, setOpen] = useState<string | null>(null)

  const load = () => api.all().then(setList).catch((e) => toast(e.message, 'error'))
  useEffect(() => {
    load()
  }, [])

  async function setStatus(o: Order, s: OrderStatus) {
    await api.setStatus(o.id, s)
    toast(`Pedido marcado como ${STATUS[s].label.toLowerCase()}`)
    load()
  }

  if (!list) return <Loader />
  const shown = list.filter((o) => filter === 'todos' || o.status === filter)
  const counts = list.reduce<Record<string, number>>((acc, o) => ((acc[o.status] = (acc[o.status] ?? 0) + 1), acc), {})

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button className="chip" data-on={filter === 'todos'} onClick={() => setFilter('todos')}>
          Todos ({list.length})
        </button>
        {(Object.keys(STATUS) as OrderStatus[]).map((s) => (
          <button key={s} className="chip" data-on={filter === s} onClick={() => setFilter(s)}>
            {STATUS[s].label} ({counts[s] ?? 0})
          </button>
        ))}
      </div>
      {shown.length === 0 && <p className="card mt-6 p-8 text-center text-ink/60">No hay pedidos acá todavía.</p>}
      <div className="mt-6 space-y-4">
        {shown.map((o) => {
          const c = o.customer_snapshot ?? {}
          return (
            <div key={o.id} className="card overflow-hidden">
              <button onClick={() => setOpen(open === o.id ? null : o.id)} className="flex w-full flex-wrap items-center justify-between gap-3 p-5 text-left">
                <div>
                  <p className="font-extrabold text-xl">
                    {c.full_name || c.email} · {o.pet_snapshot?.name ?? 'sin mascota'}
                  </p>
                  <p className="text-sm text-ink/60">
                    {new Date(o.created_at).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })} · {o.design.style} · {o.design.neck_cm} cm
                    {o.total > 0 && ` · ${money(o.total, site.pricing.currency)}`}
                  </p>
                </div>
                <span className={`rounded-full px-3 py-1 text-sm font-bold ring-2 ring-white ${STATUS[o.status].cls}`}>{STATUS[o.status].label}</span>
              </button>
              {open === o.id && (
                <div className="grid gap-6 border-t-2 border-ink/10 p-5 md:grid-cols-[1.4fr_1fr]">
                  <pre className="rounded-2xl bg-cream p-4 font-sans text-sm whitespace-pre-wrap">{o.summary.replace(/\*/g, '')}</pre>
                  <div className="space-y-4">
                    <div>
                      <label className="label" htmlFor={`st-${o.id}`}>Estado</label>
                      <select id={`st-${o.id}`} className="input" value={o.status} onChange={(e) => setStatus(o, e.target.value as OrderStatus)}>
                        {(Object.keys(STATUS) as OrderStatus[]).map((s) => (
                          <option key={s} value={s}>
                            {STATUS[s].label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {c.phone && (
                      <a className="btn btn-ghost btn-sm w-full" target="_blank" rel="noreferrer" href={whatsappLink(c.phone.startsWith('54') ? c.phone : `549${c.phone}`, `¡Hola ${c.full_name ?? ''}! Te escribo de Muna Club por el collar de ${o.pet_snapshot?.name ?? 'tu mascota'} 🐾`)}>
                        Escribirle por WhatsApp
                      </a>
                    )}
                    {c.email && (
                      <a className="btn btn-ghost btn-sm w-full" href={`mailto:${c.email}`}>
                        Escribirle por email
                      </a>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
