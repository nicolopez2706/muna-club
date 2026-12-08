import { useEffect, useState } from 'react'
import { importFresh } from '../lib/lazy'
import type { CatalogItem } from '../lib/types'

type Thumbs = typeof import('../three/thumbs')
let thumbs: Thumbs | null = null
let loading: Promise<Thumbs> | null = null
const queue: (() => void)[] = []
let draining = false
function drain() {
  if (draining) return
  draining = true
  const step = () => {
    const job = queue.shift()
    if (!job) {
      draining = false
      return
    }
    job()
    setTimeout(step, 0)
  }
  step()
}

/** A rendered picture of the real 3D piece; null while it is being made. */
function usePieceImage(item: CatalogItem) {
  const [url, setUrl] = useState<string | null>(() => thumbs?.cachedPieceImage(item) ?? null)
  useEffect(() => {
    if (item.image_url) return
    let alive = true
    loading ??= importFresh(() => import('../three/thumbs')).then((m) => (thumbs = m))
    loading.then((m) => {
      const hit = m.cachedPieceImage(item)
      if (hit) return alive && setUrl(hit)
      queue.push(() => {
        if (!alive) return
        try {
          setUrl(m.pieceImage(item))
        } catch {
          /* no WebGL: keep the drawn swatch */
        }
      })
      drain()
    })
    return () => {
      alive = false
    }
  }, [item])
  return url
}

const finishLabel: Record<string, string> = {
  nacarada: 'Nacarada',
  mora: 'Mora',
  tornasolada: 'Tornasolada',
  metalizada: 'Interior metalizado',
  metal: 'Metal',
  perla: 'Perla',
  plastica: 'Plástica',
  translucida: 'Translúcida',
  mate: 'Engomada',
}
export const finishName = (f?: string | null) => (f ? finishLabel[f] ?? f : '')

/** CSS preview of a piece: uses the photo if there is one, otherwise a shaded ball in its colour. */
export default function Swatch({ item, size = 44 }: { item: CatalogItem; size?: number }) {
  const render = usePieceImage(item)
  if (render && !item.image_url) {
    return <img src={render} alt="" draggable={false} width={size} height={size} className={`shrink-0 ${item.category === 'cuenta' ? 'rounded-full' : 'rounded-xl'}`} style={{ width: size, height: size }} />
  }
  if (item.image_url) {
    return <img src={item.image_url} alt="" draggable={false} width={size} height={size} loading="lazy" className="shrink-0 rounded-full object-cover ring-2 ring-ink/10" style={{ width: size, height: size }} />
  }
  const c2 = item.color2 ?? item.color
  const shine = item.finish === 'metal' || item.finish === 'tornasolada' ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.75)'
  const bg =
    item.category === 'pasante'
      ? `radial-gradient(circle at 50% 50%, ${item.color} 0 32%, #fff 34%)`
      : `radial-gradient(circle at 32% 28%, ${shine} 0 10%, transparent 26%), ${
          item.color2 ? `conic-gradient(${item.color} 0 25%, ${c2} 0 50%, ${item.color} 0 75%, ${c2} 0)` : `radial-gradient(circle at 40% 35%, ${item.color}, color-mix(in srgb, ${item.color} 70%, #2b1838))`
        }`
  const iri = item.finish === 'tornasolada' ? ', linear-gradient(130deg, rgba(110,200,190,.35), rgba(255,135,235,.35), rgba(255,215,25,.3))' : ''
  return (
    <span
      className={`inline-block shrink-0 ring-2 ring-ink/15 ${item.category === 'pasante' ? 'rounded-xl' : item.category === 'pase' ? 'rounded-[40%]' : 'rounded-full'}`}
      style={{ width: size, height: item.category === 'pase' ? size * 0.7 : size, background: bg + iri, opacity: item.finish === 'translucida' ? 0.75 : 1 }}
    />
  )
}
