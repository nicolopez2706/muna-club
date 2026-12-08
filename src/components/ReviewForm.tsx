import { useState } from 'react'
import { reviews } from '../lib/api'
import { styleName } from '../lib/order'
import type { Order } from '../lib/types'
import { useApp } from '../store/app'
import { toast } from './Toast'

export function Stars({ value, onChange, size = 'text-3xl' }: { value: number; onChange?: (n: number) => void; size?: string }) {
  return (
    <span className={`inline-flex gap-1 ${size}`} role={onChange ? 'radiogroup' : undefined} aria-label={`${value} de 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        onChange ? (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} estrellas`} onClick={() => onChange(n)} className={`transition hover:scale-110 ${n <= value ? 'text-yellow' : 'text-ink/15'}`}>
            ★
          </button>
        ) : (
          <span key={n} className={n <= value ? 'text-yellow' : 'text-ink/15'}>
            ★
          </span>
        ),
      )}
    </span>
  )
}

/** only customers with an order can leave one (checked again by the database) */
export default function ReviewForm({ order, onDone }: { order: Order; onDone: () => void }) {
  const user = useApp((s) => s.user)
  const [rating, setRating] = useState(5)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const product = order.design ? `${styleName(order.design.style)} ${order.design.dije ? 'con dije' : 'sin dije'}` : 'Collar'
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await reviews.add({ order_id: order.id, rating, text: text.trim(), author_name: (user?.full_name || '').split(' ')[0] || null, pet_name: order.pet_snapshot?.name ?? null, product })
          toast('¡Gracias! La publicamos apenas la revisemos 💛')
          onDone()
        } catch (err) {
          toast((err as Error).message, 'error')
        } finally {
          setBusy(false)
        }
      }}
    >
      <p className="text-ink/65">
        {product}
        {order.pet_snapshot?.name ? ` para ${order.pet_snapshot.name}` : ''}
      </p>
      <Stars value={rating} onChange={setRating} size="text-4xl" />
      <div>
        <label className="label" htmlFor="rv">Contanos qué te pareció</label>
        <textarea id="rv" className="input text-base" rows={4} maxLength={600} value={text} onChange={(e) => setText(e.target.value)} placeholder="Le queda hermoso, la calidad, la atención…" />
      </div>
      <button className="btn btn-primary w-full" disabled={busy}>
        {busy ? 'Enviando…' : 'Enviar opinión'}
      </button>
    </form>
  )
}
