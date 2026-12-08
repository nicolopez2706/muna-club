import { useEffect, useState } from 'react'
import Swatch from '../../components/Swatch'
import { toast } from '../../components/Toast'
import { stockAlerts } from '../../lib/api'
import type { StockAlert } from '../../lib/types'
import { useApp } from '../../store/app'
import AdminCatalog from './AdminCatalog'
import { PricingSection } from './AdminSettings'

/** customers waiting for a piece to come back */
function AlertsSection() {
  const byId = useApp((s) => s.catalogById)
  const [list, setList] = useState<StockAlert[] | null>(null)
  const [old, setOld] = useState(false)
  const load = () => stockAlerts.all().then(setList).catch(() => setList([]))
  useEffect(() => {
    load()
  }, [])
  if (!list) return null
  const pending = list.filter((a) => !a.notified_at)
  const groups = Object.entries(
    (old ? list.filter((a) => a.notified_at) : pending).reduce<Record<string, StockAlert[]>>((acc, a) => ((acc[a.item_id] ??= []).push(a), acc), {}),
  )
  return (
    <section className="card p-5 md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold">Avisos de stock</h2>
          <p className="text-sm text-ink/60">Clientes que pidieron que les avises cuando vuelve una pieza.</p>
        </div>
        <div className="flex gap-2">
          <button className="chip" data-on={!old} onClick={() => setOld(false)}>
            Esperando ({pending.length})
          </button>
          <button className="chip" data-on={old} onClick={() => setOld(true)}>
            Ya avisados
          </button>
        </div>
      </div>
      {groups.length === 0 && <p className="mt-4 text-ink/50">{old ? 'Todavía no avisaste a nadie.' : 'Nadie está esperando una pieza ahora.'}</p>}
      <div className="mt-4 space-y-3">
        {groups.map(([itemId, alerts]) => {
          const it = byId[itemId]
          const back = it && it.stock !== 0
          const emails = alerts.map((a) => a.email)
          return (
            <div key={itemId} className="rounded-2xl bg-cream/70 p-4">
              <div className="flex flex-wrap items-center gap-3">
                {it && <Swatch item={it} size={40} />}
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{it?.name ?? 'Pieza borrada'}</p>
                  <p className={`text-xs font-bold ${back ? 'text-teal' : 'text-orange'}`}>{back ? '✅ Ya hay stock: ¡avisales!' : 'Sigue sin stock'}</p>
                </div>
                {!old && (
                  <div className="flex flex-wrap gap-2">
                    <a className="btn btn-ghost btn-sm" href={`mailto:?bcc=${emails.join(',')}&subject=${encodeURIComponent(`¡Volvió ${it?.name ?? 'la pieza'} a Muna Club!`)}&body=${encodeURIComponent(`¡Hola! Te escribimos porque nos pediste que te avisemos: ya volvió ${it?.name ?? 'la pieza'}. Podés armar tu collar en ${location.origin}/disenar 🐾`)}`}>
                      ✉️ Escribirles
                    </a>
                    <button
                      className="btn btn-blue btn-sm"
                      onClick={async () => {
                        await stockAlerts.markNotified(alerts.map((a) => a.id))
                        toast('Marcados como avisados')
                        load()
                      }}
                    >
                      Marcar avisados
                    </button>
                  </div>
                )}
              </div>
              <p className="mt-2 text-sm break-words text-ink/60">{emails.join(' · ')}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default function AdminProducts() {
  return (
    <div className="space-y-6">
      <PricingSection />
      <AlertsSection />
      <section>
        <h2 className="mb-1 text-2xl font-extrabold">Piezas</h2>
        <p className="mb-4 text-sm text-ink/60">Cada pieza es una variante. El stock se guarda al instante; el resto de los cambios queda en borrador hasta que publiques.</p>
        <AdminCatalog />
      </section>
    </div>
  )
}
