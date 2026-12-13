import { useEffect, useState } from 'react'
import Swatch from '../../components/Swatch'
import { toast } from '../../components/Toast'
import { availKey, type AvailKind } from '../../lib/availability'
import { content, stockAlerts } from '../../lib/api'
import { BRAID_COLORS, DIJE_COLORS } from '../../lib/defaults'
import { GLITTER_COLORS, GLITTER_KINDS } from '../../lib/glitter'
import type { StockAlert } from '../../lib/types'
import { useApp } from '../../store/app'
import AdminCatalog from './AdminCatalog'
import { PricingSection } from './AdminSettings'

const GROUPS: { kind: AvailKind; title: string; items: { v: string; name: string; swatch?: string }[] }[] = [
  { kind: 'cord', title: '🧵 Colores de hilo', items: BRAID_COLORS.map((c) => ({ v: c.hex, name: c.name, swatch: c.hex })) },
  { kind: 'dije', title: '🦴 Colores de resina del dije', items: DIJE_COLORS.map((c) => ({ v: c.hex, name: c.name, swatch: c.hex })) },
  {
    kind: 'shape',
    title: '🦴 Formas del dije',
    items: [
      { v: 'hueso', name: 'Huesito' },
      { v: 'circulo', name: 'Chapita' },
      { v: 'flor', name: 'Flor' },
    ],
  },
  { kind: 'gkind', title: '✨ Tipos de glitter', items: GLITTER_KINDS.map((g) => ({ v: g.k, name: g.label })) },
  { kind: 'gcolor', title: '🌈 Colores de glitter', items: GLITTER_COLORS.map((c) => ({ v: c.k, name: c.name, swatch: c.hex === 'holo' ? 'conic-gradient(#ff7ad9, #fff27a, #b8ff8a, #7fd3ff, #c9a2ff, #ff7ad9)' : c.hex })) },
]

/** on/off stock for what isn't counted by units; saves right away, like the pieces' stock */
function AvailabilitySection() {
  const live = useApp((s) => s.liveSite)
  const off = live.availability?.off ?? []
  const [busy, setBusy] = useState(false)
  async function toggle(key: string, name: string) {
    const isOff = off.includes(key)
    const next = isOff ? off.filter((k) => k !== key) : [...off, key]
    setBusy(true)
    try {
      await content.save('availability', { off: next })
      await useApp.getState().refreshSite()
      toast(isOff ? `${name}: hay ✅` : `${name}: no hay, ya no se puede elegir`)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  // only count things that still exist (a colour that was removed can stay saved as "no hay")
  const known = new Set(GROUPS.flatMap((g) => g.items.map((it) => availKey(g.kind, it.v))))
  const outCount = off.filter((k) => known.has(k)).length
  return (
    <section>
      <h2 className="mb-1 text-2xl font-extrabold">Hay / no hay</h2>
      <p className="mb-4 text-sm text-ink/60">
        Hilos, resinas y glitter no se cuentan por unidad: tocá para marcar si hay o no hay. Lo que no hay aparece tachado en el diseñador y no se puede elegir. Se guarda al instante.
        {outCount > 0 && <b className="text-orange"> Ahora faltan {outCount}.</b>}
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {GROUPS.map((g) => (
          <div key={g.kind} className="card p-4">
            <h3 className="mb-3 font-extrabold">{g.title}</h3>
            <div className="flex flex-wrap gap-2">
              {g.items.map((it) => {
                const key = availKey(g.kind, it.v)
                const has = !off.includes(key)
                return (
                  <button
                    key={key}
                    disabled={busy}
                    onClick={() => toggle(key, it.name)}
                    aria-pressed={has}
                    className={`inline-flex items-center gap-2 rounded-full py-1.5 pr-3 pl-1.5 text-sm font-semibold transition ${has ? 'bg-white ring-2 ring-emerald-500/60' : 'bg-ink/5 text-ink/45 ring-1 ring-ink/10'}`}
                  >
                    {it.swatch ? (
                      <span className={`size-6 rounded-full ring-1 ring-ink/15 ${has ? '' : 'opacity-40'}`} style={{ background: it.swatch }} />
                    ) : (
                      <span className="grid size-6 place-items-center">{has ? '✅' : '⛔'}</span>
                    )}
                    <span className={has ? '' : 'line-through'}>{it.name}</span>
                    {it.swatch && <span className="text-xs">{has ? 'hay' : 'no hay'}</span>}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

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
      <AvailabilitySection />
      <section>
        <h2 className="mb-1 text-2xl font-extrabold">Piezas</h2>
        <p className="mb-4 text-sm text-ink/60">Cada pieza es una variante. El stock se guarda al instante; el resto de los cambios queda en borrador hasta que publiques.</p>
        <AdminCatalog />
      </section>
    </div>
  )
}
