/**
 * The customer's row of mostacillas: drag one to change the order, tap it to take it out.
 * Plain pointer events on the window (no HTML5 drag, no pointer capture), so it works the same
 * with a mouse, a finger on iPad/iPhone Safari, or a pen.
 */
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { CatalogItem } from '../lib/types'
import Swatch from './Swatch'

export default function PatternTray({ pattern, byId, onChange }: { pattern: string[]; byId: Record<string, CatalogItem>; onChange: (p: string[]) => void }) {
  const box = useRef<HTMLDivElement>(null)
  // the piece in your hand follows the finger 1:1 (written straight to the DOM, no re-render per move);
  // the others slide out of the way with a spring when it passes over them
  const drag = useRef<{ idx: number; el: HTMLElement; x: number; y: number; gx: number; gy: number; px: number; py: number; tx: number; ty: number; moved: boolean } | null>(null)
  const [held, setHeld] = useState<number | null>(null)
  const live = useRef({ pattern, onChange })
  live.current = { pattern, onChange }

  // stable keys: the n-th copy of a piece keeps its key when the order changes
  const seen: Record<string, number> = {}
  const keys = pattern.map((id) => `${id}#${(seen[id] = (seen[id] ?? 0) + 1)}`)

  /** keep the held piece under the finger, measured from where it sits in the row right now */
  const follow = () => {
    const d = drag.current
    if (!d?.moved) return
    const r = d.el.getBoundingClientRect()
    const cx = r.left + r.width / 2 - d.tx
    const cy = r.top + r.height / 2 - d.ty
    d.tx = d.px - d.gx - cx
    d.ty = d.py - d.gy - cy
    d.el.style.transform = `translate3d(${d.tx}px, ${d.ty}px, 0) scale(1.15)`
  }

  // after the row re-orders, the held piece has a new home: re-aim it before the paint
  useLayoutEffect(follow, [pattern])

  useEffect(() => {
    let raf = 0
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      d.px = e.clientX
      d.py = e.clientY
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return
      e.preventDefault()
      if (!d.moved) {
        d.moved = true
        setHeld(d.idx)
      }
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        follow()
        // swap when the finger is closer to another piece's centre than to the held one's own place
        const els = [...(box.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? [])]
        let best = d.idx
        let bd = Infinity
        els.forEach((el) => {
          const r = el.getBoundingClientRect()
          const self = el === d.el
          const cx = r.left + r.width / 2 - (self ? d.tx : 0)
          const cy = r.top + r.height / 2 - (self ? d.ty : 0)
          const dist = Math.hypot(cx - d.px, cy - d.py)
          if (dist < bd) {
            bd = dist
            best = Number(el.dataset.slot)
          }
        })
        if (best >= 0 && best !== d.idx) {
          const next = [...live.current.pattern]
          const [m] = next.splice(d.idx, 1)
          next.splice(best, 0, m)
          d.idx = best
          setHeld(best)
          live.current.onChange(next)
        }
      })
    }
    const end = (tap: boolean) => {
      const d = drag.current
      drag.current = null
      cancelAnimationFrame(raf)
      if (d?.moved) {
        // glide back into its slot
        d.el.style.transition = 'transform 220ms cubic-bezier(.2,.8,.2,1)'
        d.el.style.transform = ''
        setTimeout(() => (d.el.style.transition = ''), 240)
      }
      setHeld(null)
      // a tap (no movement) takes the piece out
      if (tap && d && !d.moved) live.current.onChange(live.current.pattern.filter((_, j) => j !== d.idx))
    }
    const up = () => end(true)
    const cancel = () => end(false)
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [])

  return (
    <div ref={box} className="mt-3 flex min-h-16 flex-wrap items-center gap-2">
      <AnimatePresence>
        {pattern.map((id, i) => {
          const it = byId[id]
          if (!it) return null
          const mine = held === i
          return (
            <motion.div
              layout={!mine}
              key={keys[i]}
              data-slot={i}
              role="button"
              tabIndex={0}
              aria-label={`${it.name}: arrastrá para mover, tocá para quitar`}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 520, damping: 38, mass: 0.7 }}
              onPointerDown={(e) => {
                e.preventDefault()
                const r = e.currentTarget.getBoundingClientRect()
                drag.current = { idx: i, el: e.currentTarget, x: e.clientX, y: e.clientY, gx: e.clientX - (r.left + r.width / 2), gy: e.clientY - (r.top + r.height / 2), px: e.clientX, py: e.clientY, tx: 0, ty: 0, moved: false }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'Enter') onChange(pattern.filter((_, j) => j !== i))
                if (e.key === 'ArrowLeft' && i > 0) onChange(pattern.map((x, j) => (j === i - 1 ? pattern[i] : j === i ? pattern[i - 1] : x)))
                if (e.key === 'ArrowRight' && i < pattern.length - 1) onChange(pattern.map((x, j) => (j === i + 1 ? pattern[i] : j === i ? pattern[i + 1] : x)))
              }}
              onDragStart={(e) => e.preventDefault()}
              title={`${it.name}: arrastrá para mover, tocá para quitar`}
              style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'none' }}
              className={`group relative select-none [&_*]:pointer-events-none ${mine ? 'z-20 cursor-grabbing drop-shadow-[0_10px_12px_rgba(43,24,56,.35)]' : 'cursor-grab'}`}
            >
              <Swatch item={it} size={60} />
              <span className="absolute -top-1 -right-1 hidden size-5 place-items-center rounded-full bg-orange text-xs font-bold text-white group-hover:grid">×</span>
            </motion.div>
          )
        })}
      </AnimatePresence>
      {pattern.length === 0 && <span className="text-sm text-ink/40">Todavía vacía: elegí piezas abajo 👇</span>}
    </div>
  )
}
