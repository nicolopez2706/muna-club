/**
 * "Puesto en tu mascota": the pet's real photo, gently enhanced, with the 3D collar wrapped around its neck.
 * An invisible neck hides the back of the collar, a soft shadow falls on the fur and the light is matched to the photo,
 * so it reads as one picture instead of a sticker. The customer drags, resizes and turns it to fit.
 */
import { Environment, Lightformer } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { Collar, RING_R } from './Collar'

export interface Fit {
  x: number // centre, fraction of the frame width (0..1)
  y: number // centre, fraction of the frame height
  size: number // collar width as a fraction of the frame width
  turn: number // roll, radians
  tilt: number // how much we look down on the collar, radians
}
const DEFAULT_FIT: Fit = { x: 0.5, y: 0.62, size: 0.42, turn: 0, tilt: 1.15 }

/** average colour and brightness of the photo, used to light the collar like the scene it sits in */
function useLook(src: string | null) {
  const [look, setLook] = useState({ color: '#ffffff', light: 1 })
  useEffect(() => {
    if (!src) return
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = c.height = 24
        const g = c.getContext('2d')!
        g.drawImage(img, 0, 0, 24, 24)
        const d = g.getImageData(0, 0, 24, 24).data
        let r = 0
        let gg = 0
        let b = 0
        for (let i = 0; i < d.length; i += 4) {
          r += d[i]
          gg += d[i + 1]
          b += d[i + 2]
        }
        const n = d.length / 4
        const col = new THREE.Color(r / n / 255, gg / n / 255, b / n / 255)
        const hsl = { h: 0, s: 0, l: 0 }
        col.getHSL(hsl)
        // keep the hue of the room light but never let it get muddy
        setLook({ color: new THREE.Color().setHSL(hsl.h, Math.min(0.45, hsl.s), 0.82).getStyle(), light: THREE.MathUtils.clamp(0.55 + hsl.l, 0.75, 1.35) })
      } catch {
        /* cross-origin photo: keep neutral light */
      }
    }
    img.src = src
  }, [src])
  return look
}

function Fitted({ fit, aspect, design, byId, phone }: { fit: Fit; aspect: number; design: CollarDesign; byId: Record<string, CatalogItem>; phone?: string | null }) {
  // orthographic camera: frame is 2*aspect wide and 2 tall
  const scale = (fit.size * 2 * aspect) / (RING_R * 2.15)
  const neck = useMemo(() => {
    const g = new THREE.CylinderGeometry(RING_R * 0.9, RING_R * 0.9, 9, 48, 1, true)
    g.rotateX(Math.PI / 2)
    return g
  }, [])
  return (
    <group position={[(fit.x - 0.5) * 2 * aspect, (0.5 - fit.y) * 2, 0]} rotation={[0, 0, fit.turn]} scale={scale}>
      <group rotation={[-fit.tilt, 0, 0]}>
        {/* the neck: invisible, but it hides the back of the collar */}
        <mesh geometry={neck} renderOrder={-1}>
          <meshBasicMaterial colorWrite={false} side={THREE.DoubleSide} />
        </mesh>
        <Collar design={design} byId={byId} animate={false} dijeSwing={fit.tilt} phone={phone} />
      </group>
    </group>
  )
}

export async function shrinkPhoto(file: File, max = 1400): Promise<File> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.round(bmp.width * k)
  c.height = Math.round(bmp.height * k)
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height)
  const blob: Blob = await new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.86))
  return new File([blob], 'mascota.jpg', { type: 'image/jpeg' })
}

export default function TryOn({
  photo,
  design,
  byId,
  phone,
  storageKey,
  className,
}: {
  photo: string
  design: CollarDesign
  byId: Record<string, CatalogItem>
  phone?: string | null
  storageKey: string
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [natural, setNatural] = useState({ w: 4, h: 3 })
  const [fit, setFitState] = useState<Fit>(() => {
    try {
      return { ...DEFAULT_FIT, ...JSON.parse(localStorage.getItem(`muna-fit-${storageKey}`) ?? '{}') }
    } catch {
      return DEFAULT_FIT
    }
  })
  const setFit = (f: Fit) => {
    setFitState(f)
    try {
      localStorage.setItem(`muna-fit-${storageKey}`, JSON.stringify(f))
    } catch {
      /* private mode */
    }
  }
  const look = useLook(photo)
  const [tune, setTune] = useState(false) // on phones the sliders fold away so they don't cover the photo

  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // the photo is shown whole ("contain"); work out its rectangle inside the stage
  const k = Math.min(size.w / natural.w, size.h / natural.h)
  const pw = natural.w * k
  const ph = natural.h * k
  const left = (size.w - pw) / 2
  const top = (size.h - ph) / 2

  // dragging moves the collar; wheel / pinch resizes
  const drag = useRef<{ id: number; x: number; y: number; fit: Fit } | null>(null)
  const pinch = useRef<{ d: number; size: number } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const onDown = (e: React.PointerEvent) => {
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), size: fit.size }
      drag.current = null
    } else drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, fit }
  }
  const onMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      setFit({ ...fit, size: THREE.MathUtils.clamp((pinch.current.size * d) / pinch.current.d, 0.12, 1.2) })
    } else if (drag.current && drag.current.id === e.pointerId) {
      const f = drag.current.fit
      setFit({ ...f, x: THREE.MathUtils.clamp(f.x + (e.clientX - drag.current.x) / pw, 0, 1), y: THREE.MathUtils.clamp(f.y + (e.clientY - drag.current.y) / ph, 0, 1) })
    }
  }
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
    drag.current = null
  }
  const onWheel = (e: React.WheelEvent) => setFit({ ...fit, size: THREE.MathUtils.clamp(fit.size * (e.deltaY > 0 ? 0.95 : 1.05), 0.12, 1.2) })

  const aspect = pw / Math.max(ph, 1)
  return (
    <div ref={box} className={className}>
      <div className="absolute overflow-hidden rounded-[28px] shadow-[0_20px_60px_-20px_rgba(43,24,56,.45)]" style={{ left, top, width: pw, height: ph }}>
        {/* the photo, gently enhanced: a touch more light, contrast and colour, and a soft vignette */}
        <img
          src={photo}
          alt=""
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="absolute inset-0 size-full select-none object-cover"
          style={{ filter: 'brightness(1.04) contrast(1.07) saturate(1.14)' }}
        />
        <div className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_55%,rgba(43,24,56,.28))]" />
        <div
          className="absolute inset-0 cursor-grab touch-none active:cursor-grabbing"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={onWheel}
        >
          {pw > 10 && (
            <Canvas
              orthographic
              dpr={[1, 2]}
              gl={{ alpha: true, antialias: true }}
              camera={{ left: -aspect, right: aspect, top: 1, bottom: -1, near: -20, far: 20, position: [0, 0, 5], zoom: 1 }}
              // the collar casts a soft shadow on the fur
              style={{ filter: 'drop-shadow(0 5px 5px rgba(30,15,20,.45)) drop-shadow(0 1px 1px rgba(30,15,20,.35))', pointerEvents: 'none' }}
            >
              <ambientLight intensity={0.55 * look.light} color={look.color} />
              <directionalLight position={[-2, 4, 5]} intensity={1.6 * look.light} />
              <Suspense fallback={null}>
                <Environment resolution={128} environmentIntensity={look.light}>
            {/* a soft light room, so polished metal reflects something instead of black */}
            <color attach="background" args={['#b9adb3']} />
                  <Lightformer intensity={2} position={[0, 4, 3]} scale={[8, 2, 1]} color={look.color} />
                  <Lightformer intensity={1} position={[-5, 0, 2]} scale={[2, 6, 1]} />
                  <Lightformer intensity={1} position={[5, 1, 1]} scale={[2, 6, 1]} color={look.color} />
                </Environment>
              </Suspense>
              <Fitted fit={fit} aspect={aspect} design={design} byId={byId} phone={phone} />
            </Canvas>
          )}
        </div>
      </div>
      {/* fine tuning: size, turn and how much the neck tilts */}
      <button onClick={() => setTune((v) => !v)} className="absolute right-3 bottom-3 rounded-full bg-white/90 px-3 py-1 text-xs font-bold backdrop-blur md:hidden">
        {tune ? 'Listo' : 'Ajustar'}
      </button>
      <div className={`absolute inset-x-3 bottom-12 ${tune ? 'flex' : 'hidden'} flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-2xl bg-white/85 px-3 py-2 text-xs font-bold backdrop-blur md:inset-x-auto md:right-5 md:bottom-5 md:left-5 md:flex`}>
        <label className="flex items-center gap-2">
          Tamaño
          <input type="range" min={0.12} max={1.2} step={0.005} value={fit.size} onChange={(e) => setFit({ ...fit, size: Number(e.target.value) })} className="w-24 accent-pink" />
        </label>
        <label className="flex items-center gap-2">
          Giro
          <input type="range" min={-0.8} max={0.8} step={0.01} value={fit.turn} onChange={(e) => setFit({ ...fit, turn: Number(e.target.value) })} className="w-20 accent-pink" />
        </label>
        <label className="flex items-center gap-2">
          Inclinación
          <input type="range" min={0.5} max={1.45} step={0.01} value={fit.tilt} onChange={(e) => setFit({ ...fit, tilt: Number(e.target.value) })} className="w-20 accent-pink" />
        </label>
        <button onClick={() => setFit(DEFAULT_FIT)} className="text-blue">Centrar</button>
      </div>
    </div>
  )
}
