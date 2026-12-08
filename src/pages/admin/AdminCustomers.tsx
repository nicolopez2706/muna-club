import { useEffect, useMemo, useState } from 'react'
import Loader from '../../components/Loader'
import { StatusBadge, statusDef, useStatuses } from '../../components/Status'
import { toast } from '../../components/Toast'
import { content, customers, orders as ordersApi } from '../../lib/api'
import { money } from '../../lib/order'
import type { Order, Profile } from '../../lib/types'
import { useApp } from '../../store/app'
import AdminTeam from './AdminTeam'

interface Row {
  key: string
  name: string
  email: string
  phone: string
  registered: boolean
  orders: Order[]
  spent: number
  last: string | null
}

export default function AdminCustomers() {
  const statuses = useStatuses()
  const admins = useApp((s) => s.liveSite.admins)
  const [data, setData] = useState<{ people: Profile[]; orders: Order[] } | null>(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    Promise.all([customers.all(), ordersApi.all()])
      .then(([people, orders]) => setData({ people, orders: orders.filter((o) => !o.deleted_at) }))
      .catch((e) => (setData({ people: [], orders: [] }), toast(e.message, 'error')))
  }, [])

  // registered customers plus the ones that only bought by hand / WhatsApp
  const rows = useMemo<Row[]>(() => {
    if (!data) return []
    const map = new Map<string, Row>()
    for (const p of data.people) map.set(p.id, { key: p.id, name: p.full_name || '', email: p.email, phone: p.phone || '', registered: true, orders: [], spent: 0, last: null })
    for (const o of data.orders) {
      const c = o.customer_snapshot ?? {}
      const key = o.user_id && map.has(o.user_id) ? o.user_id : `x:${(c.email || c.phone || c.full_name || o.id).toLowerCase()}`
      if (!map.has(key)) map.set(key, { key, name: c.full_name || '', email: c.email || '', phone: c.phone || '', registered: false, orders: [], spent: 0, last: null })
      const r = map.get(key)!
      r.orders.push(o)
      if (!statusDef(statuses, o.status).cancel) r.spent += o.total || 0
      if (!r.last || o.created_at > r.last) r.last = o.created_at
    }
    return [...map.values()].sort((a, b) => (b.last ?? '').localeCompare(a.last ?? '') || a.name.localeCompare(b.name))
  }, [data, statuses])

  if (!data) return <Loader />
  const shown = rows.filter((r) => !q.trim() || [r.name, r.email, r.phone].some((v) => v.toLowerCase().includes(q.trim().toLowerCase())))

  return (
    <div className="space-y-8">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold">Clientes ({rows.length})</h2>
            <p className="text-sm text-ink/60">{rows.filter((r) => r.registered).length} con cuenta en la web · el resto compró por WhatsApp o a mano</p>
          </div>
        </div>
        <input className="input mt-4 text-base" placeholder="Buscar por nombre, email o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="mt-4 space-y-3">
          {shown.map((r) => {
            const isAdmin = !!r.email && admins.includes(r.email.toLowerCase())
            return (
              <div key={r.key} className="card overflow-hidden">
                <button onClick={() => setOpen(open === r.key ? null : r.key)} className="flex w-full flex-wrap items-center justify-between gap-3 p-4 text-left">
                  <span className="flex min-w-0 items-center gap-3">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-full text-lg font-extrabold text-white uppercase ${r.registered ? 'bg-pink' : 'bg-teal'}`}>{(r.name || r.email || '?')[0]}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-bold">
                        {r.name || r.email || r.phone || 'Sin nombre'} {isAdmin && <span className="ml-1 rounded-full bg-yellow px-2 py-0.5 text-xs">admin</span>}
                      </span>
                      <span className="block truncate text-xs text-ink/55">{[r.email, r.phone].filter(Boolean).join(' · ') || 'sin datos de contacto'}</span>
                    </span>
                  </span>
                  <span className="text-right text-sm">
                    <b>{r.orders.length}</b> pedido{r.orders.length === 1 ? '' : 's'}
                    {r.spent > 0 && <span className="block text-xs text-ink/55">{money(r.spent)}</span>}
                  </span>
                </button>
                {open === r.key && (
                  <div className="space-y-2 border-t border-ink/5 p-4">
                    {r.orders.length === 0 && <p className="text-sm text-ink/50">Todavía no hizo pedidos.</p>}
                    {r.orders.map((o) => (
                      <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-cream/70 px-3 py-2 text-sm">
                        <span>
                          <b>{o.code ?? '—'}</b> · {new Date(o.created_at).toLocaleDateString('es-AR')} {o.pet_snapshot?.name && `· ${o.pet_snapshot.name}`} {o.total > 0 && `· ${money(o.total)}`}
                        </span>
                        <StatusBadge def={statusDef(statuses, o.status)} className="!px-2 !py-0.5 !text-xs" />
                      </div>
                    ))}
                    {r.registered && r.email && !isAdmin && (
                      <button
                        className="text-sm font-bold text-blue"
                        onClick={async () => {
                          if (!confirm(`¿Darle acceso al panel a ${r.email}?`)) return
                          await content.save('admins', [...admins, r.email.toLowerCase()])
                          await useApp.getState().refreshSite()
                          toast(`${r.email} ahora es admin`)
                        }}
                      >
                        Hacer admin
                      </button>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>
      <section>
        <h2 className="mb-4 text-2xl font-extrabold">Admins</h2>
        <AdminTeam />
      </section>
    </div>
  )
}
