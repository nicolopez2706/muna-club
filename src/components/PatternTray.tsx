/** The customer's row of mostacillas: drag one to change the order, tap it to take it out. Works with mouse and touch. */
import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import type { CatalogItem } from '../lib/types'
import Swatch from './Swatch'

export default function PatternTray({ pattern, byId, onChange }: { pattern: string[]; byId: Record<string, CatalogItem>; onChange: (p: string[]) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const drag = useRef<{ idx: number; x: number; y: number; moved: boolean } | null>(null)
  const [held, setHeld] = useState<number | null>(null)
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

  return (
    <div ref={box} className="mt-3 flex min-h-16 flex-wrap items-center gap-2">
      <AnimatePresence>
        {pattern.map((id, i) => {
          const it = byId[id]
          if (!it) return null
          return (
            <motion.button
              layout
              key={keys[i]}
              data-slot={i}
              initial={{ scale: 0 }}
              animate={{ scale: held === i ? 1.15 : 1 }}
              exit={{ scale: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId)
                drag.current = { idx: i, x: e.clientX, y: e.clientY, moved: false }
              }}
              onPointerMove={(e) => {
                const d = drag.current
                if (!d) return
                if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) return
                d.moved = true
                setHeld(d.idx)
                const to = nearest(e.clientX, e.clientY)
                if (to >= 0 && to !== d.idx) {
                  const next = [...pattern]
                  const [m] = next.splice(d.idx, 1)
                  next.splice(to, 0, m)
                  d.idx = to
                  setHeld(to)
                  onChange(next)
                }
              }}
              onPointerUp={() => {
                const d = drag.current
                drag.current = null
                setHeld(null)
                if (d && !d.moved) onChange(pattern.filter((_, j) => j !== i))
              }}
              onPointerCancel={() => {
                drag.current = null
                setHeld(null)
              }}
              className={`group relative touch-none select-none ${held === i ? 'z-10 cursor-grabbing drop-shadow-[0_10px_12px_rgba(43,24,56,.35)]' : 'cursor-grab'}`}
              title={`${it.name}: arrastrá para mover, tocá para quitar`}
            >
              <Swatch item={it} size={60} />
              <span className="absolute -top-1 -right-1 hidden size-5 place-items-center rounded-full bg-orange text-xs font-bold text-white group-hover:grid">×</span>
            </motion.button>
          )
        })}
      </AnimatePresence>
      {pattern.length === 0 && <span className="text-sm text-ink/40">Todavía vacía: elegí piezas abajo 👇</span>}
    </div>
  )
}
