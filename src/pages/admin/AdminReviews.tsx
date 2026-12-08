import { useEffect, useState } from 'react'
import Loader from '../../components/Loader'
import { Stars } from '../../components/ReviewForm'
import { toast } from '../../components/Toast'
import { reviews as api } from '../../lib/api'
import type { Review } from '../../lib/types'

export default function AdminReviews() {
  const [list, setList] = useState<Review[] | null>(null)
  const [tab, setTab] = useState<'pending' | 'live'>('pending')
  const load = () => api.all().then(setList).catch((e) => (setList([]), toast(e.message, 'error')))
  useEffect(() => {
    load()
  }, [])
  if (!list) return <Loader />
  const pending = list.filter((r) => !r.approved)
  const live = list.filter((r) => r.approved)
  const shown = tab === 'pending' ? pending : live
  const avg = live.length ? live.reduce((s, r) => s + r.rating, 0) / live.length : 0

  const act = async (fn: () => Promise<void>, ok: string) => {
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
        <div className="flex gap-2">
          <button className="chip" data-on={tab === 'pending'} onClick={() => setTab('pending')}>
            Para revisar ({pending.length})
          </button>
          <button className="chip" data-on={tab === 'live'} onClick={() => setTab('live')}>
            Publicadas ({live.length})
          </button>
        </div>
        {live.length > 0 && (
          <span className="flex items-center gap-2 text-sm font-bold">
            <Stars value={Math.round(avg)} size="text-lg" /> {avg.toFixed(1)} promedio
          </span>
        )}
      </div>
      <p className="mt-3 text-sm text-ink/60">Solo pueden opinar clientes con un pedido. Las nuevas esperan tu OK antes de aparecer en la web.</p>
      {shown.length === 0 && <p className="card mt-6 p-8 text-center text-ink/60">{tab === 'pending' ? 'No hay opiniones para revisar.' : 'Todavía no publicaste opiniones.'}</p>}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {shown.map((r) => (
          <div key={r.id} className="card flex flex-col gap-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <Stars value={r.rating} size="text-xl" />
              <span className="text-xs text-ink/50">{new Date(r.created_at).toLocaleDateString('es-AR')}</span>
            </div>
            <p className="flex-1 text-ink/80">{r.text || <i className="text-ink/40">Sin comentario</i>}</p>
            <p className="text-sm font-bold">
              {r.author_name || 'Cliente'}
              {r.pet_name && ` y ${r.pet_name}`} <span className="font-normal text-ink/50">· {r.product}</span>
            </p>
            <div className="flex gap-2">
              {r.approved ? (
                <button className="btn btn-ghost btn-sm flex-1" onClick={() => act(() => api.setApproved(r.id, false), 'Opinión oculta')}>
                  Ocultar
                </button>
              ) : (
                <button className="btn btn-blue btn-sm flex-1" onClick={() => act(() => api.setApproved(r.id, true), 'Opinión publicada ✨')}>
                  Publicar
                </button>
              )}
              <button className="btn btn-ghost btn-sm" onClick={() => confirm('¿Borrar esta opinión?') && act(() => api.remove(r.id), 'Opinión borrada')}>
                🗑️
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
