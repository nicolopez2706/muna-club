/**
 * The customer's row of mostacillas: drag one to change the order, tap it to take it out.
 * Plain pointer events on the window (no HTML5 drag, no pointer capture), so it works the same
 * with a mouse, a finger on iPad/iPhone Safari, or a pen.
 */
import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import type { CatalogItem } from '../lib/types'
import Swatch from './Swatch'

export default function PatternTray({ pattern, byId, onChange }: { pattern: string[]; byId: Record<string, CatalogItem>; onChange: (p: string[]) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ idx: number; x: number; y: number; moved: boolean } | null>(null)
  const [held, setHeld] = useState<number | null>(null)
  // latest values for the window listeners
  const live = useRef({ pattern, onChange })
  live.current = { pattern, onChange }

  // stable keys: the n-th copy of a piece keeps its key when the order changes
  const seen: Record<string, number> = {}
  const keys = pattern.map((id) => `${id}#${(seen[id] = (seen[id] ?? 0) + 1)}`)

  const nearest = (x: number, y: number) => {
    const els = [...(box.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? [])]
    let best = -1
    let bd = Infinity
    els.forEach((el) => {
      const r = el.getBoundingClientRect()
      const d = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y)
      if (d < bd) {
        bd = d
        best = Number(el.dataset.slot)
      }
    })
    return best
  }

  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return
      e.preventDefault()
      d.moved = true
      setHeld(d.idx)
      const to = nearest(e.clientX, e.clientY)
      if (to >= 0 && to !== d.idx) {
        const next = [...live.current.pattern]
        const [m] = next.splice(d.idx, 1)
        next.splice(to, 0, m)
        d.idx = to
        setHeld(to)
        live.current.onChange(next)
      }
    }
    const up = () => {
      const d = drag.current
      drag.current = null
      setHeld(null)
      // a tap (no movement) takes the piece out
      if (d && !d.moved) live.current.onChange(live.current.pattern.filter((_, j) => j !== d.idx))
    }
    const cancel = () => {
      drag.current = null
      setHeld(null)
    }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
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
          return (
            <motion.div
              layout
              key={keys[i]}
              data-slot={i}
              role="button"
              tabIndex={0}
              aria-label={`${it.name}: arrastrá para mover, tocá para quitar`}
              initial={{ scale: 0 }}
              animate={{ scale: held === i ? 1.15 : 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              onPointerDown={(e) => {
                e.preventDefault()
                drag.current = { idx: i, x: e.clientX, y: e.clientY, moved: false }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Delete' || e.key === 'Backspace' || e.key === 'Enter') onChange(pattern.filter((_, j) => j !== i))
                if (e.key === 'ArrowLeft' && i > 0) onChange(pattern.map((x, j) => (j === i - 1 ? pattern[i] : j === i ? pattern[i - 1] : x)))
                if (e.key === 'ArrowRight' && i < pattern.length - 1) onChange(pattern.map((x, j) => (j === i + 1 ? pattern[i] : j === i ? pattern[i + 1] : x)))
              }}
              onDragStart={(e) => e.preventDefault()}
              title={`${it.name}: arrastrá para mover, tocá para quitar`}
              style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'none' }}
              className={`group relative select-none [&_*]:pointer-events-none ${held === i ? 'z-10 cursor-grabbing drop-shadow-[0_10px_12px_rgba(43,24,56,.35)]' : 'cursor-grab'}`}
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
