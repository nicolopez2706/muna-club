import { motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Modal from '../components/Modal'
import PetForm, { speciesEmoji } from '../components/PetForm'
import { toast } from '../components/Toast'
import { auth, orders as ordersApi, pets as petsApi } from '../lib/api'
import type { Order, OrderStatus, Pet } from '../lib/types'
import { useApp } from '../store/app'
import { useDesign } from '../store/design'

export const STATUS: Record<OrderStatus, { label: string; cls: string }> = {
  nuevo: { label: 'Recibido', cls: 'bg-yellow' },
  confirmado: { label: 'Confirmado', cls: 'bg-teal' },
  en_produccion: { label: 'En producción', cls: 'bg-pink' },
  listo: { label: 'Listo', cls: 'bg-lime' },
  entregado: { label: 'Entregado', cls: 'bg-blue text-white' },
  cancelado: { label: 'Cancelado', cls: 'bg-ink/10' },
}

function age(b?: string | null) {
  if (!b) return null
  const months = Math.floor((Date.now() - new Date(b).getTime()) / (30.44 * 864e5))
  if (months < 12) return `${months} meses`
  return `${Math.floor(months / 12)} años`
}

export default function Account() {
  const user = useApp((s) => s.user)!
  const [pets, setPets] = useState<Pet[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [editing, setEditing] = useState<Partial<Pet> | null>(null)
  const [profile, setProfile] = useState({ full_name: user.full_name ?? '', phone: user.phone ?? '', city: user.city ?? '' })
  const setPet = useDesign((s) => s.setPet)
  const setDesign = useDesign((s) => s.set)
  const setStep = useDesign((s) => s.setStep)
  const nav = useNavigate()

  const load = useCallback(async () => {
    const [p, o] = await Promise.all([petsApi.mine(), ordersApi.mine()])
    setPets(p)
    setOrders(o)
  }, [])
  useEffect(() => {
    load().catch((e) => toast(e.message, 'error'))
  }, [load])

  async function removePet(p: Pet) {
    if (!confirm(`¿Borrar a ${p.name}?`)) return
    await petsApi.remove(p.id)
    load()
  }

  function designFor(p: Pet) {
    setPet(p.id)
    if (p.neck_cm) setDesign({ neck_cm: p.neck_cm })
    setStep(1)
    nav('/disenar')
  }

  async function saveProfile() {
    try {
      await auth.updateProfile(profile)
      toast('Datos guardados')
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-semibold text-ink/60">Mi cuenta</p>
          <h1 className="h-display text-5xl font-bold md:text-6xl">
            Hola, <span className="text-pink [-webkit-text-stroke:1.5px_var(--color-ink)]">{(user.full_name || user.email).split(' ')[0]}</span> 👋
          </h1>
        </div>
        <button onClick={() => auth.signOut()} className="btn btn-ghost btn-sm">
          Cerrar sesión
        </button>
      </div>

      <section className="mt-12">
        <div className="flex items-center justify-between gap-4">
          <h2 className="h-display text-3xl md:text-4xl">Mis mascotas</h2>
          <button onClick={() => setEditing({})} className="btn btn-primary btn-sm">
            + Agregar
          </button>
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pets.map((p, i) => (
            <motion.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="card flex flex-col p-5" style={{ background: `color-mix(in srgb, ${p.favorite_color ?? '#FFAAC3'} 22%, white)` }}>
              <div className="flex items-center gap-4">
                <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink bg-white text-4xl">{p.photo_url ? <img src={p.photo_url} alt="" className="size-full object-cover" /> : speciesEmoji(p.species)}</div>
                <div className="min-w-0">
                  <h3 className="truncate font-display text-3xl">{p.name}</h3>
                  <p className="text-sm text-ink/65">{[p.breed, p.size, age(p.birthday)].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {p.neck_cm && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold ring-2 ring-ink">📏 {p.neck_cm} cm</span>}
                {p.weight_kg && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold ring-2 ring-ink/20">{p.weight_kg} kg</span>}
                {p.personality?.map((t) => (
                  <span key={t} className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold ring-2 ring-ink/10">
                    {t}
                  </span>
                ))}
              </div>
              <div className="mt-auto flex flex-wrap gap-2 pt-5">
                <button onClick={() => designFor(p)} className="btn btn-yellow btn-sm flex-1">
                  Diseñar su collar
                </button>
                <button onClick={() => setEditing(p)} className="btn btn-ghost btn-sm" aria-label={`Editar a ${p.name}`}>
                  ✏️
                </button>
                <button onClick={() => removePet(p)} className="btn btn-ghost btn-sm" aria-label={`Borrar a ${p.name}`}>
                  🗑️
                </button>
              </div>
            </motion.div>
          ))}
          <button onClick={() => setEditing({})} className="grid min-h-56 place-items-center rounded-3xl border-2 border-dashed border-ink/30 p-6 text-center transition hover:border-ink hover:bg-white">
            <span>
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-pink text-4xl ring-2 ring-ink">+</span>
              <span className="mt-3 block font-display text-xl">{pets.length ? 'Sumar otra mascota' : 'Sumá a tu primera mascota'}</span>
            </span>
          </button>
        </div>
      </section>

      <section className="mt-16 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <h2 className="h-display text-3xl md:text-4xl">Mis pedidos</h2>
          {orders.length === 0 ? (
            <div className="card mt-6 p-8 text-center">
              <p className="text-ink/65">Todavía no hiciste ningún pedido.</p>
              <Link to="/disenar" className="btn btn-primary mt-4">
                Diseñar mi primer collar
              </Link>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              {orders.map((o) => (
                <Link key={o.id} to={`/pedido/${o.id}`} className="card flex items-center justify-between gap-4 p-5 transition hover:-translate-y-1">
                  <div>
                    <p className="font-display text-xl">Collar para {o.pet_snapshot?.name ?? 'tu mascota'}</p>
                    <p className="text-sm text-ink/60">
                      {new Date(o.created_at).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })} · {o.design.style === 'trenzado' ? 'Trenzado' : 'Cuentas'} · {o.design.neck_cm} cm
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ring-2 ring-ink ${STATUS[o.status].cls}`}>{STATUS[o.status].label}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
        <div>
          <h2 className="h-display text-3xl md:text-4xl">Mis datos</h2>
          <div className="card mt-6 space-y-4 p-6">
            <div>
              <label className="label" htmlFor="pn">Nombre</label>
              <input id="pn" className="input" value={profile.full_name} onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="pp">WhatsApp</label>
              <input id="pp" className="input" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="pc">Ciudad</label>
              <input id="pc" className="input" value={profile.city} onChange={(e) => setProfile({ ...profile, city: e.target.value })} />
            </div>
            <p className="text-sm text-ink/55">{user.email}</p>
            <button onClick={saveProfile} className="btn btn-blue btn-sm">
              Guardar
            </button>
          </div>
        </div>
      </section>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? `Editar a ${editing.name}` : 'Nueva mascota'}>
        {editing && (
          <PetForm
            initial={editing}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              setEditing(null)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
