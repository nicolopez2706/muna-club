import { useEffect, useRef } from 'react'
import { GLITTER_COLORS } from '../lib/glitter'
import { tagSdf } from '../lib/tagShape'
import type { DijeGlitter, DijeShape } from '../lib/types'

/**
 * Close-up drawing of the resin dije with the glitter the customer picked, so they can see roughly how
 * fine powder, confetti flakes, 4-point stars, little shapes or sakura petals look in their colours.
 * Not the 3D model: a quick, flat "lupa" that twinkles a little.
 */
type Flake = { x: number; y: number; r: number; rot: number; col: string; hue: number; deep: boolean; tw: number; form: number }

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const mix = (h: string, t: string, k: number) => {
  const a = hexRgb(h)
  const b = hexRgb(t)
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`
}

// per kind: flake radius range (in tag px at 260 wide) and count at "medio" per 10.000 px² of resin
const KIND = {
  fino: { r: [0.7, 1.5], density: 240 },
  escamas: { r: [2.6, 5.6], density: 26 },
  estrellas: { r: [4.5, 7.5], density: 7 },
  corazones: { r: [4.5, 7], density: 6.5 },
  petalos: { r: [4.5, 7], density: 6.5 },
} as const

function star4(g: CanvasRenderingContext2D, r: number) {
  g.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2
    const rr = i % 2 ? r * 0.3 : r
    g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  g.closePath()
}
function heart(g: CanvasRenderingContext2D, r: number) {
  g.beginPath()
  for (let i = 0; i <= 30; i++) {
    const t = (i / 30) * Math.PI * 2
    g.lineTo(((16 * Math.sin(t) ** 3) / 17) * r, (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17) * r)
  }
  g.closePath()
}
function moon(g: CanvasRenderingContext2D, r: number) {
  g.beginPath()
  g.arc(0, 0, r, Math.PI * 0.25, Math.PI * 1.75)
  g.arc(r * 0.45, 0, r * 0.78, Math.PI * 1.62, Math.PI * 0.38, true)
  g.closePath()
}
function butterfly(g: CanvasRenderingContext2D, r: number) {
  g.beginPath()
  for (const s of [-1, 1]) {
    g.ellipse(s * r * 0.45, -r * 0.3, r * 0.5, r * 0.42, s * 0.5, 0, Math.PI * 2)
    g.ellipse(s * r * 0.35, r * 0.35, r * 0.35, r * 0.3, -s * 0.5, 0, Math.PI * 2)
  }
}
function sakura(g: CanvasRenderingContext2D, r: number) {
  g.beginPath()
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    g.save()
    g.rotate(a)
    g.moveTo(0, 0)
    g.bezierCurveTo(r * 0.55, -r * 0.25, r * 0.5, -r * 0.95, r * 0.12, -r)
    g.lineTo(0, -r * 0.85)
    g.lineTo(-r * 0.12, -r)
    g.bezierCurveTo(-r * 0.5, -r * 0.95, -r * 0.55, -r * 0.25, 0, 0)
    g.restore()
  }
}
function hexagon(g: CanvasRenderingContext2D, r: number) {
  g.beginPath()
  for (let i = 0; i < 6; i++) g.lineTo(Math.cos((i / 6) * Math.PI * 2) * r, Math.sin((i / 6) * Math.PI * 2) * r)
  g.closePath()
}

export default function DijeCloseup({ shape, color, name, glitter, className = '' }: { shape: DijeShape; color: string; name: string; glitter: DijeGlitter | null | undefined; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current
    if (!cv) return
    const W = 300
    const H = 190
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    cv.width = W * dpr
    cv.height = H * dpr
    const g = cv.getContext('2d')!
    const letters = name.trim().toUpperCase().replace(/[^A-ZÑ0-9]/g, '').slice(0, 8)
    // tag size, like the real one: the bone grows with the name
    const th = shape === 'hueso' ? 96 : 160
    const tl = shape === 'hueso' ? Math.min(280, Math.max(190, letters.length * 27 + 70)) : th
    const d = tagSdf(shape, tl, th)
    const cx = W / 2
    const cy = H / 2 + (shape === 'hueso' ? 6 : 8)
    const outline = new Path2D()
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2
      let t = 0
      while (t < Math.max(tl, th) && d(Math.cos(a) * t, Math.sin(a) * t) < 0) t += 0.5
      const x = cx + Math.cos(a) * t
      const y = cy + Math.sin(a) * t
      if (i) outline.lineTo(x, y)
      else outline.moveTo(x, y)
    }
    outline.closePath()

    // flakes
    const flakes: Flake[] = []
    if (glitter) {
      const k = KIND[glitter.kind] ?? KIND.fino
      const area = Math.PI * (tl / 2) * (th / 2) * (shape === 'hueso' ? 1.1 : 0.85)
      const n = Math.max(glitter.kind === 'fino' ? 40 : 7, Math.round((area / 1e4) * k.density * [0.45, 1, 2.3][glitter.amount - 1]))
      const r = rng(n * 13 + glitter.kind.length * 101 + glitter.colors.join().length)
      const cols = glitter.colors.length ? glitter.colors : ['holo']
      for (let i = 0; i < n; i++) {
        let x = 0
        let y = 0
        for (let t = 0; t < 25; t++) {
          x = (r() - 0.5) * tl
          y = (r() - 0.5) * th
          if (d(x, y) < -4) break
        }
        const key = cols[Math.floor(r() * cols.length)]
        flakes.push({
          x: cx + x,
          y: cy + y,
          r: k.r[0] + r() * (k.r[1] - k.r[0]),
          rot: r() * Math.PI * 2,
          col: key === 'holo' ? 'holo' : GLITTER_COLORS.find((c) => c.k === key)?.hex ?? '#ffffff',
          hue: r() * 360,
          deep: r() < 0.4,
          tw: r() * Math.PI * 2,
          form: Math.floor(r() * 4),
        })
      }
    }

    const resin = /^#[0-9a-f]{6}$/i.test(color) ? color : '#ffffff'
    const drawFlake = (f: Flake, time: number) => {
      const glint = Math.max(0, Math.sin(time * 2.2 + f.tw)) ** 6 // now and then a flake catches the light
      g.save()
      g.translate(f.x, f.y)
      g.rotate(f.rot)
      const kind = glitter!.kind
      const r = f.r
      if (kind === 'fino') {
        g.beginPath()
        g.arc(0, 0, r, 0, Math.PI * 2)
      } else if (kind === 'escamas') {
        if (f.form % 2) hexagon(g, r)
        else {
          g.beginPath()
          g.arc(0, 0, r, 0, Math.PI * 2)
        }
      } else if (kind === 'estrellas') star4(g, r)
      else if (kind === 'petalos') sakura(g, r)
      else [heart, moon, butterfly, star4][f.form](g, r)
      let fill: string | CanvasGradient
      if (f.col === 'holo') {
        const h = (f.hue + time * 40) % 360
        const lg = g.createLinearGradient(-r, -r, r, r)
        lg.addColorStop(0, `hsl(${h},95%,62%)`)
        lg.addColorStop(0.5, `hsl(${(h + 70) % 360},90%,75%)`)
        lg.addColorStop(1, `hsl(${(h + 150) % 360},95%,60%)`)
        fill = lg
      } else {
        const lg = g.createLinearGradient(-r, -r, r, r)
        const metal = f.col === '#e2b84a' || f.col === '#d9dde3'
        lg.addColorStop(0, mix(f.col, '#ffffff', metal ? 0.55 : 0.3))
        lg.addColorStop(0.55, f.col)
        lg.addColorStop(1, mix(f.col, '#000000', metal ? 0.35 : 0.15))
        fill = lg
      }
      g.fillStyle = fill
      g.globalAlpha = f.deep ? 0.55 : 1
      g.fill()
      if (kind !== 'fino') {
        g.globalAlpha = f.deep ? 0.25 : 0.45
        g.lineWidth = 0.6
        g.strokeStyle = 'rgba(43,24,56,.35)'
        g.stroke()
      }
      if (glint > 0.05 && !f.deep) {
        g.globalAlpha = glint
        g.fillStyle = '#ffffff'
        g.fill()
        if (kind !== 'fino') {
          g.globalAlpha = glint * 0.8
          star4(g, r * 1.6)
          g.fill()
        }
      }
      g.restore()
    }

    let raf = 0
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const frame = (ms: number) => {
      const time = still ? 0 : ms / 1000
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, W, H)
      // soft shadow under the tag
      g.save()
      g.shadowColor = 'rgba(43,24,56,.25)'
      g.shadowBlur = 18
      g.shadowOffsetY = 8
      g.fillStyle = resin
      g.fill(outline)
      g.restore()
      g.save()
      g.clip(outline)
      // resin body: a touch lighter in the middle, darker to the edges
      const rg = g.createRadialGradient(cx - tl * 0.15, cy - th * 0.2, 4, cx, cy, Math.max(tl, th) * 0.7)
      rg.addColorStop(0, mix(resin, '#ffffff', 0.25))
      rg.addColorStop(1, mix(resin, '#000000', 0.12))
      g.fillStyle = rg
      g.fillRect(0, 0, W, H)
      // flakes deep in the resin, then a veil of resin colour, then the ones near the surface
      for (const f of flakes) if (f.deep) drawFlake(f, time)
      g.globalAlpha = 0.18
      g.fillStyle = resin
      g.fillRect(0, 0, W, H)
      g.globalAlpha = 1
      for (const f of flakes) if (!f.deep) drawFlake(f, time)
      // letter beads
      const lb = shape === 'hueso' ? 24 : Math.min(26, (tl * 0.8) / Math.max(1, letters.length))
      ;[...letters].forEach((ch, i) => {
        const x = cx + (i - (letters.length - 1) / 2) * lb * 1.08
        g.beginPath()
        g.arc(x, cy, lb / 2, 0, Math.PI * 2)
        const bg = g.createRadialGradient(x - lb * 0.15, cy - lb * 0.2, 1, x, cy, lb / 2)
        bg.addColorStop(0, '#ffffff')
        bg.addColorStop(1, '#e9e6ef')
        g.fillStyle = bg
        g.fill()
        g.fillStyle = '#2b1838'
        g.font = `800 ${lb * 0.55}px Manrope, system-ui, sans-serif`
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillText(ch, x, cy + 1)
      })
      // glossy dome highlight
      const hl = g.createLinearGradient(0, cy - th / 2, 0, cy)
      hl.addColorStop(0, 'rgba(255,255,255,.55)')
      hl.addColorStop(1, 'rgba(255,255,255,0)')
      g.fillStyle = hl
      g.beginPath()
      g.ellipse(cx - tl * 0.08, cy - th * 0.28, tl * 0.36, th * 0.16, -0.08, 0, Math.PI * 2)
      g.fill()
      g.restore()
      g.lineWidth = 1
      g.strokeStyle = 'rgba(43,24,56,.12)'
      g.stroke(outline)
      if (!still) raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [shape, color, name, glitter])
  return <canvas ref={ref} className={className} style={{ width: 300, maxWidth: '100%', aspectRatio: '300 / 190', height: 'auto' }} aria-label="Cómo se vería el dije de cerca" role="img" />
}
