import { motion } from 'framer-motion'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import Modal from '../components/Modal'
import PetAvatar from '../components/PetAvatar'
import PetForm from '../components/PetForm'
import { toast } from '../components/Toast'
import { auth, orders as ordersApi, pets as petsApi, reviews as reviewsApi } from '../lib/api'
import { StatusBadge, statusDef, useStatuses } from '../components/Status'
import ReviewForm from '../components/ReviewForm'
import type { Order, Pet, Review } from '../lib/types'
import { useApp } from '../store/app'
import { RECOVERY_KEY } from '../lib/supabase'
import { useDesign } from '../store/design'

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
  const [myReviews, setMyReviews] = useState<Review[]>([])
  const [reviewing, setReviewing] = useState<Order | null>(null)
  const statuses = useStatuses()
  const [editing, setEditing] = useState<Partial<Pet> | null>(null)
  const [profile, setProfile] = useState({ full_name: user.full_name ?? '', phone: user.phone ?? '', city: user.city ?? '' })
  const setPet = useDesign((s) => s.setPet)
  const setDesign = useDesign((s) => s.set)
  const setStep = useDesign((s) => s.setStep)
  const nav = useNavigate()
  const [pwOpen, setPwOpen] = useState(() => sessionStorage.getItem(RECOVERY_KEY) === '1')
  const [pw, setPw] = useState('')
  const [pwBusy, setPwBusy] = useState(false)

  const load = useCallback(async () => {
    const [p, o, r] = await Promise.all([petsApi.mine(), ordersApi.mine(), reviewsApi.mine().catch(() => [])])
    setPets(p)
    setOrders(o)
    setMyReviews(r)
  }, [])
  useEffect(() => {
    load().catch((e) => toast(e.message, 'error'))
  }, [load])

  // link from the "delivered" email: open the review form for that order
  const [params, setParams] = useSearchParams()
  const askFor = params.get('opinar')
  useEffect(() => {
    if (!askFor || !orders.length) return
    const o = orders.find((x) => x.id === askFor || x.code === askFor)
    setParams({}, { replace: true })
    if (!o) return
    if (myReviews.some((r) => r.order_id === o.id)) toast('¡Ya nos dejaste tu opinión de este pedido, gracias!')
    else if (statusDef(statuses, o.status).cancel) toast('Ese pedido está cancelado')
    else setReviewing(o)
  }, [askFor, orders, myReviews, statuses, setParams])

  async function removePet(p: Pet) {
    if (!confirm(`¿Borrar a ${p.name}?`)) return
    await petsApi.remove(p.id)
    load()
  }

  function designFor(p: Pet) {
    useDesign.getState().reset()
    setPet(p.id)
    if (p.neck_cm) setDesign({ neck_cm: p.neck_cm })
    setStep(1)
    nav('/disenar')
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault()
    if (pw.length < 6) return toast('Tiene que tener al menos 6 caracteres', 'error')
    setPwBusy(true)
    try {
      await auth.updatePassword(pw)
      sessionStorage.removeItem(RECOVERY_KEY)
      setPw('')
      setPwOpen(false)
      toast('Contraseña nueva guardada')
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setPwBusy(false)
    }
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
            {user.full_name ? (
              <>
                Hola, <span className="text-pink">{user.full_name.split(' ')[0]}</span> 👋
              </>
            ) : (
              <>Hola 👋</>
            )}
          </h1>
          {!user.full_name && <p className="mt-2 text-ink/65">Completá tu nombre en "Mis datos" así te saludamos bien.</p>}
        </div>
        <div className="flex gap-2">
          <button onClick={() => setPwOpen(true)} className="btn btn-ghost btn-sm">
            Cambiar contraseña
          </button>
          <button onClick={() => auth.signOut()} className="btn btn-ghost btn-sm">
            Cerrar sesión
          </button>
        </div>
      </div>

      <Modal
        open={pwOpen}
        onClose={() => {
          sessionStorage.removeItem(RECOVERY_KEY)
          setPwOpen(false)
        }}
        title="Elegí tu contraseña nueva"
      >
        <form onSubmit={savePassword} className="space-y-4">
          <div>
            <label className="label" htmlFor="newpw">Contraseña nueva</label>
            <input id="newpw" className="input" type="password" minLength={6} required autoFocus autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
          </div>
          <button disabled={pwBusy} className="btn btn-primary w-full">
            {pwBusy ? 'Guardando…' : 'Guardar contraseña'}
          </button>
        </form>
      </Modal>
      <div className="hidden">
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
                <PetAvatar pet={p} className="size-24 shrink-0 overflow-hidden rounded-full border-2 border-ink/10" />
                <div className="min-w-0">
                  <h3 className="truncate font-extrabold text-3xl">{p.name}</h3>
                  <p className="text-sm text-ink/65">{[p.breed, p.size, age(p.birthday)].filter(Boolean).join(' · ')}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {p.neck_cm && <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold ring-2 ring-white">📏 {p.neck_cm} cm</span>}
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
          <button onClick={() => setEditing({})} className="grid min-h-56 place-items-center rounded-3xl border-2 border-dashed border-ink/30 p-6 text-center transition hover:border-ink/10 hover:bg-white">
            <span>
              <span className="mx-auto grid size-16 place-items-center rounded-full bg-pink text-4xl ring-2 ring-white">+</span>
              <span className="mt-3 block font-extrabold text-xl">{pets.length ? 'Sumar otra mascota' : 'Sumá a tu primera mascota'}</span>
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
              {orders.map((o) => {
                const st = statusDef(statuses, o.status)
                const done = myReviews.some((r) => r.order_id === o.id)
                return (
                  <div key={o.id} className="card p-5">
                    <Link to={`/pedido/${o.id}`} className="flex items-center justify-between gap-4 transition hover:opacity-80">
                      <div>
                        <p className="text-xl font-extrabold">Collar para {o.pet_snapshot?.name ?? 'tu mascota'}</p>
                        <p className="text-sm text-ink/60">
                          {o.code && `${o.code} · `}
                          {new Date(o.created_at).toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })} · {o.design?.style === 'trenzado' ? 'Trenzado' : 'Regulable'} · {o.design?.neck_cm} cm
                        </p>
                      </div>
                      <StatusBadge def={st} />
                    </Link>
                    {!st.cancel && (
                      <div className="mt-3 border-t border-ink/5 pt-3">
                        {done ? (
                          <p className="text-sm font-semibold text-ink/50">⭐ Gracias por tu opinión</p>
                        ) : (
                          <button onClick={() => setReviewing(o)} className="text-sm font-bold text-blue">
                            ⭐ Dejar mi opinión
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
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
              <label className="label" htmlFor="pp">WhatsApp (va impreso atrás del dije)</label>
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
      <Modal open={!!reviewing} onClose={() => setReviewing(null)} title="Tu opinión">
        {reviewing && (
          <ReviewForm
            order={reviewing}
            onDone={() => {
              setReviewing(null)
              load()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
