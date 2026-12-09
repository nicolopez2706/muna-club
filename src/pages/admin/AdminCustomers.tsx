import { useEffect, useMemo, useState } from 'react'
import Loader from '../../components/Loader'
import { StatusBadge, statusDef, useStatuses } from '../../components/Status'
import { toast } from '../../components/Toast'
import Modal from '../../components/Modal'
import PetAvatar from '../../components/PetAvatar'
import { content, customers, orders as ordersApi, pets as petsApi } from '../../lib/api'
import { money } from '../../lib/order'
import type { Order, Pet, Profile } from '../../lib/types'
import { useApp } from '../../store/app'
import AdminTeam from './AdminTeam'

interface Row {
  key: string
  name: string
  email: string
  phone: string
  registered: boolean
  orders: Order[]
  pets: Partial<Pet>[]
  spent: number
  last: string | null
}

export default function AdminCustomers() {
  const statuses = useStatuses()
  const admins = useApp((s) => s.liveSite.admins)
  const [data, setData] = useState<{ people: Profile[]; orders: Order[]; pets: Pet[] } | null>(null)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [view, setView] = useState<'clientes' | 'mascotas'>('clientes')
  const [zoom, setZoom] = useState<{ pet: Partial<Pet>; owner: string } | null>(null)

  useEffect(() => {
    Promise.all([customers.all(), ordersApi.all(), petsApi.all().catch(() => [] as Pet[])])
      .then(([people, orders, pets]) => setData({ people, orders: orders.filter((o) => !o.deleted_at), pets }))
      .catch((e) => (setData({ people: [], orders: [], pets: [] }), toast(e.message, 'error')))
  }, [])

  // registered customers plus the ones that only bought by hand / WhatsApp
  const rows = useMemo<Row[]>(() => {
    if (!data) return []
    const map = new Map<string, Row>()
    for (const p of data.people) map.set(p.id, { key: p.id, name: p.full_name || '', email: p.email, phone: p.phone || '', registered: true, orders: [], pets: [], spent: 0, last: null })
    for (const pet of data.pets) map.get(pet.owner_id)?.pets.push(pet)
    for (const o of data.orders) {
      const c = o.customer_snapshot ?? {}
      const key = o.user_id && map.has(o.user_id) ? o.user_id : `x:${(c.email || c.phone || c.full_name || o.id).toLowerCase()}`
      if (!map.has(key)) map.set(key, { key, name: c.full_name || '', email: c.email || '', phone: c.phone || '', registered: false, orders: [], pets: [], spent: 0, last: null })
      const r = map.get(key)!
      r.orders.push(o)
      if (!statusDef(statuses, o.status).cancel) r.spent += o.total || 0
      if (!r.last || o.created_at > r.last) r.last = o.created_at
      // pets that only exist inside an order (bought without saving the pet)
      const ps = o.pet_snapshot
      if (ps?.name && !r.pets.some((p) => p.name?.trim().toLowerCase() === ps.name!.trim().toLowerCase())) r.pets.push(ps)
      else if (ps?.photo_url) {
        const same = r.pets.find((p) => p.name?.trim().toLowerCase() === ps.name?.trim().toLowerCase())
        if (same && !same.photo_url) same.photo_url = ps.photo_url
      }
    }
    return [...map.values()].sort((a, b) => (b.last ?? '').localeCompare(a.last ?? '') || a.name.localeCompare(b.name))
  }, [data, statuses])

  if (!data) return <Loader />
  const needle = q.trim().toLowerCase()
  const shown = rows.filter((r) => !needle || [r.name, r.email, r.phone, ...r.pets.map((p) => p.name ?? '')].some((v) => v.toLowerCase().includes(needle)))
  const allPets = shown.flatMap((r) => r.pets.map((pet) => ({ pet, owner: r.name || r.email || r.phone || 'Sin nombre' }))).sort((a, b) => Number(!!b.pet.photo_url) - Number(!!a.pet.photo_url))
  const petCount = rows.reduce((n, r) => n + r.pets.length, 0)
  const withPhoto = rows.reduce((n, r) => n + r.pets.filter((p) => p.photo_url).length, 0)

  return (
    <div className="space-y-8">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-extrabold">Clientes ({rows.length})</h2>
            <p className="text-sm text-ink/60">{rows.filter((r) => r.registered).length} con cuenta en la web · el resto compró por WhatsApp o a mano</p>
          </div>
        </div>
        <div className="mt-4 flex gap-1 rounded-full bg-cream p-1">
          {(
            [
              ['clientes', `👥 Clientes`],
              ['mascotas', `🐾 Mascotas (${petCount})`],
            ] as const
          ).map(([v, l]) => (
            <button key={v} onClick={() => setView(v)} className={`flex-1 rounded-full px-3 py-2 text-sm font-bold ${view === v ? 'bg-white shadow-sm' : 'text-ink/50'}`}>
              {l}
            </button>
          ))}
        </div>
        <input className="input mt-4 text-base" placeholder="Buscar por nombre, email, teléfono o mascota" value={q} onChange={(e) => setQ(e.target.value)} />
        {view === 'mascotas' && (
          <>
            <p className="mt-3 text-sm text-ink/55">{withPhoto} con foto · tocá una para verla grande</p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {allPets.length === 0 && <p className="col-span-full py-10 text-center text-ink/50">Todavía no hay mascotas cargadas.</p>}
              {allPets.map(({ pet, owner }, i) => (
                <button key={`${pet.id ?? pet.name}-${i}`} onClick={() => setZoom({ pet, owner })} className="card overflow-hidden text-left">
                  <PetAvatar pet={pet} className="aspect-square w-full" />
                  <span className="block p-3">
                    <b className="block truncate">{pet.name || 'Sin nombre'}</b>
                    <span className="block truncate text-xs text-ink/55">{[pet.breed, owner].filter(Boolean).join(' · ')}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
        <div className={`mt-4 space-y-3 ${view === 'mascotas' ? 'hidden' : ''}`}>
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
                  <span className="ml-auto flex -space-x-2">
                    {r.pets.slice(0, 3).map((p, i) => (
                      <PetAvatar key={i} pet={p} className="size-9 rounded-full ring-2 ring-white" />
                    ))}
                  </span>
                  <span className="text-right text-sm">
                    <b>{r.orders.length}</b> pedido{r.orders.length === 1 ? '' : 's'}
                    {r.spent > 0 && <span className="block text-xs text-ink/55">{money(r.spent)}</span>}
                  </span>
                </button>
                {open === r.key && (
                  <div className="space-y-2 border-t border-ink/5 p-4">
                    {r.pets.length > 0 && (
                      <div className="mb-3 flex flex-wrap gap-3">
                        {r.pets.map((p, i) => (
                          <button key={i} onClick={() => setZoom({ pet: p, owner: r.name || r.email })} className="w-24 text-center">
                            <PetAvatar pet={p} className="size-24 rounded-2xl" />
                            <span className="mt-1 block truncate text-sm font-bold">{p.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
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
      <Modal open={!!zoom} onClose={() => setZoom(null)} title={zoom?.pet.name || 'Mascota'}>
        {zoom && (
          <div className="space-y-4">
            <PetAvatar pet={zoom.pet} className="max-h-[60vh] w-full rounded-3xl object-contain" />
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {(
                [
                  ['Dueño/a', zoom.owner],
                  ['Especie', zoom.pet.species],
                  ['Raza', zoom.pet.breed],
                  ['Tamaño', zoom.pet.size],
                  ['Cuello', zoom.pet.neck_cm ? `${zoom.pet.neck_cm} cm` : ''],
                  ['Peso', zoom.pet.weight_kg ? `${zoom.pet.weight_kg} kg` : ''],
                  ['Cumple', zoom.pet.birthday ? new Date(`${zoom.pet.birthday}T12:00:00`).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' }) : ''],
                  ['Personalidad', zoom.pet.personality?.join(', ')],
                  ['Notas', zoom.pet.notes],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k} className={k === 'Notas' || k === 'Personalidad' ? 'col-span-2' : ''}>
                    <dt className="text-ink/55">{k}</dt>
                    <dd className="font-semibold">{v}</dd>
                  </div>
                ))}
            </dl>
            {zoom.pet.photo_url && (
              <a href={zoom.pet.photo_url} target="_blank" rel="noreferrer" download className="btn btn-ghost btn-sm">
                ⬇️ Abrir la foto original
              </a>
            )}
          </div>
        )}
      </Modal>
      <section>
        <h2 className="mb-4 text-2xl font-extrabold">Admins</h2>
        <AdminTeam />
      </section>
    </div>
  )
}
