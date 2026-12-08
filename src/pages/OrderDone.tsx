import { motion } from 'framer-motion'
import { lazyFresh } from '../lib/lazy'
import { Suspense, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Loader from '../components/Loader'
import { orders } from '../lib/api'
import { mailtoLink, whatsappLink } from '../lib/order'
import type { Order } from '../lib/types'
import { useApp } from '../store/app'
import { useDesign } from '../store/design'
import { StatusBadge, statusDef, useStatuses } from '../components/Status'

const CollarStage = lazyFresh(() => import('../three/CollarStage'))

export default function OrderDone() {
  const { id } = useParams()
  const { site, catalogById } = useApp()
  const reset = useDesign((s) => s.reset)
  const [order, setOrder] = useState<Order | null | undefined>(undefined)
  const statuses = useStatuses()
  useEffect(() => {
    orders.mine().then((all) => setOrder(all.find((o) => o.id === id) ?? null))
  }, [id])

  if (order === undefined) return <Loader />
  if (!order) return <div className="py-32 text-center font-extrabold text-3xl">No encontramos ese pedido</div>

  const wa = whatsappLink(site.contact.whatsapp, order.summary)
  const mail = mailtoLink(site.contact.email, `Pedido Muna Club · ${order.pet_snapshot?.name ?? ''}`, order.summary)
  const fresh = Date.now() - new Date(order.created_at).getTime() < 10 * 60_000

  return (
    <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-10 md:grid-cols-2 md:px-8">
      <div className="relative h-[40vh] md:h-[560px]">
        <div className="absolute inset-[10%] rounded-full bg-pink/50 blur-3xl" />
        <Suspense fallback={null}>
          <CollarStage className="relative size-full" design={order.design} byId={catalogById} focus="hero" spin confetti={fresh} />
        </Suspense>
      </div>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge def={statusDef(statuses, order.status)} />
          {order.code && <span className="rounded-full bg-white px-3 py-1 text-sm font-bold shadow-sm">{order.code}</span>}
        </div>
        <h1 className="h-display mt-4 text-5xl font-bold md:text-6xl">{fresh ? '¡Pedido creado! 🎉' : `Collar para ${order.pet_snapshot?.name ?? 'tu mascota'}`}</h1>
        {fresh && <p className="mt-4 text-lg text-ink/70">Último paso: mandanos el detalle por WhatsApp para confirmarlo con vos. Ya está todo escrito, solo tocás enviar.</p>}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <a href={wa} target="_blank" rel="noreferrer" className="btn flex-1 bg-[#25D366] text-lg text-ink">
            Enviar por WhatsApp
          </a>
          <a href={mail} className="btn btn-ghost flex-1">
            Enviar por email
          </a>
        </div>
        <details className="card mt-6 p-5">
          <summary className="cursor-pointer font-bold">Ver el detalle del pedido</summary>
          <pre className="mt-3 font-sans text-sm whitespace-pre-wrap text-ink/80">{order.summary.replace(/\*/g, '')}</pre>
        </details>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/cuenta" className="btn btn-yellow btn-sm">
            Ir a mi cuenta
          </Link>
          <Link to="/disenar" onClick={() => reset()} className="btn btn-ghost btn-sm">
            Diseñar otro
          </Link>
        </div>
      </motion.div>
    </div>
  )
}
