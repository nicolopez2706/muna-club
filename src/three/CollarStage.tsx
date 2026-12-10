import { ContactShadows, Environment, Float, Lightformer } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { BRAND } from '../lib/defaults'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { Collar } from './Collar'
import { beadMaterial, sphereGeo } from './materials'

export type Focus = 'hero' | 'all' | 'front' | 'show' | 'side' | 'top' | 'dije'

const TARGETS: Record<Focus, { pos: [number, number, number]; rot: [number, number, number]; scale: number }> = {
  hero: { pos: [0, 0.1, 0], rot: [-0.85, 0, 0], scale: 1.05 },
  all: { pos: [0, 0.15, 0], rot: [-0.8, 0, 0], scale: 1.05 },
  front: { pos: [0, 1.75, -1.4], rot: [-0.5, 0, 0], scale: 1.6 },
  show: { pos: [0, 0.55, -0.6], rot: [-0.55, 0, 0], scale: 1.15 },
  side: { pos: [0.2, 0.1, 0], rot: [-0.55, 0.75, 0.1], scale: 1.12 },
  top: { pos: [0, -0.2, 0], rot: [-1.05, 0, 0], scale: 1.05 },
  dije: { pos: [0, 1.15, 0], rot: [-0.55, 0, 0], scale: 0.92 },
}

function Rig({ focus, spin, offset = [0, 0], orbit, children }: { focus: Focus; spin: boolean; offset?: [number, number]; orbit: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const rot = useRef<THREE.Group>(null)
  const spinRef = useRef(0)
  const viewport = useThree((s) => s.viewport)
  // keep the whole collar inside narrow canvases (phones, side panels)
  const fit = Math.min(1, (viewport.width * (1 - Math.abs(offset[0]) * 1.6)) / 4.3, (viewport.height * (1 - Math.abs(offset[1]) * 1.6)) / 4.3)
  const ox = offset[0] * viewport.width
  const oy = offset[1] * viewport.height
  useFrame(({ clock, pointer }, dt) => {
    const g = ref.current
    const r = rot.current
    if (!g || !r) return
    const t = TARGETS[focus]
    const k = 1 - Math.pow(0.02, dt) // frame-rate independent smoothing
    g.position.lerp(new THREE.Vector3(t.pos[0] * fit + ox, t.pos[1] * fit + oy, t.pos[2]), k)
    const sc = t.scale * fit
    g.scale.lerp(new THREE.Vector3(sc, sc, sc), k)
    // show it off by turning gently back and forth, so the front (beads and dije) always stays towards you
    if (spin) spinRef.current = Math.sin(clock.elapsedTime * 0.45) * 0.95
    else spinRef.current = THREE.MathUtils.lerp(spinRef.current, Math.round(spinRef.current / (Math.PI * 2)) * Math.PI * 2, k)
    const sway = focus === 'front' ? Math.sin(clock.elapsedTime * 0.8) * 0.18 : Math.sin(clock.elapsedTime * 0.5) * 0.22
    r.rotation.x = THREE.MathUtils.lerp(r.rotation.x, t.rot[0] + pointer.y * 0.12, k)
    r.rotation.y = THREE.MathUtils.lerp(r.rotation.y, t.rot[1] + (spin ? 0 : sway) + pointer.x * 0.25, k)
    // spin like a turntable around the collar's own axis, so it never turns edge-on
    r.rotation.z = THREE.MathUtils.lerp(r.rotation.z, t.rot[2] + spinRef.current, k)
  })
  // position and size here; the hand turns it around its own centre (screen axes); then its pose
  return (
    <group ref={ref}>
      <Orbit enabled={orbit}>
        <group ref={rot}>{children}</group>
      </Orbit>
    </group>
  )
}

/**
 * Turn the collar with a finger or the mouse, all the way round, from anywhere on the stage.
 * Plain pointer events (works on iPad / iPhone Safari): a sideways swipe turns it, and once you
 * hold it you can also tip it up and down; a vertical swipe on a phone still scrolls the page.
 */
/**
 * Turn the collar by hand.
 * - Mouse / pen: drag with the button held.
 * - Touch: one finger sideways turns it (up/down scrolls the page); two fingers turn it any way,
 *   slower, for fine control. With two we follow the middle point between them, so adding or
 *   lifting a finger never makes it jump.
 * Speed is measured in rad/s and smoothed, so letting go leaves a soft, predictable glide.
 */
function Orbit({ enabled, children }: { enabled: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const gl = useThree((s) => s.gl)
  const st = useRef({ yaw: 0, pitch: 0, vy: 0, vp: 0, down: false, x: 0, y: 0, t: 0 })
  useEffect(() => {
    if (!enabled) return
    const el = gl.domElement
    // the browser may only scroll up/down over the collar; sideways and two-finger moves are ours
    el.style.touchAction = 'pan-y'
    el.style.cursor = 'grab'
    const s = st.current
    const start = (x: number, y: number) => {
      s.down = true
      s.x = x
      s.y = y
      s.t = performance.now()
      s.vy = s.vp = 0
    }
    const drag = (x: number, y: number, k: number) => {
      const now = performance.now()
      const dt = Math.max(8, now - s.t) / 1000
      const dx = ((x - s.x) / el.clientWidth) * 4.2 * k
      const dy = ((y - s.y) / el.clientHeight) * 3.2 * k
      s.x = x
      s.y = y
      s.t = now
      s.yaw += dx
      s.pitch = THREE.MathUtils.clamp(s.pitch + dy, -1.3, 1.3)
      // smoothed speed for the glide after letting go
      s.vy = THREE.MathUtils.lerp(s.vy, dx / dt, 0.35)
      s.vp = THREE.MathUtils.lerp(s.vp, dy / dt, 0.35)
    }
    const stop = () => {
      if (!s.down) return
      s.down = false
      // a finger that rested before lifting means "stay here"
      if (performance.now() - s.t > 80) s.vy = 0
      s.vy = THREE.MathUtils.clamp(s.vy, -6, 6)
      el.style.cursor = 'grab'
    }

    // mouse and pen
    const pdown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      start(e.clientX, e.clientY)
      el.style.cursor = 'grabbing'
    }
    const pmove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || !s.down) return
      drag(e.clientX, e.clientY, 1)
    }
    const pup = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') stop()
    }

    // touch: one finger sideways turns it (up/down still scrolls the page);
    // two fingers turn it any way, a bit slower, for fine control
    const t1 = { x: 0, y: 0, mode: '' as '' | 'turn' | 'scroll' }
    const mid = (t: TouchList) => [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2] as const
    const tstart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        t1.x = e.touches[0].clientX
        t1.y = e.touches[0].clientY
        t1.mode = ''
      } else if (e.touches.length === 2) {
        e.preventDefault()
        start(...mid(e.touches))
      } else stop()
    }
    const tmove = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        if (!s.down) start(...mid(e.touches))
        if (e.cancelable) e.preventDefault()
        drag(...mid(e.touches), 0.7)
        return
      }
      if (e.touches.length !== 1) return
      const t = e.touches[0]
      if (!t1.mode) {
        const dx = t.clientX - t1.x
        const dy = t.clientY - t1.y
        if (Math.hypot(dx, dy) < 8) return
        // decide once per gesture, so a turn never turns into a scroll halfway (or the other way)
        t1.mode = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'turn' : 'scroll'
        if (t1.mode === 'turn') start(t1.x, t.clientY)
      }
      if (t1.mode !== 'turn') return
      if (e.cancelable) e.preventDefault()
      // sideways only: keep the tilt steady so it doesn't wobble with the finger
      drag(t.clientX, s.y, 1)
    }
    const tend = (e: TouchEvent) => {
      if (e.touches.length === 2) start(...mid(e.touches))
      else if (e.touches.length === 1) {
        // lifted one of two fingers: carry on with the other one, from where it is
        stop()
        t1.x = e.touches[0].clientX
        t1.y = e.touches[0].clientY
        t1.mode = ''
      } else stop()
    }

    el.addEventListener('pointerdown', pdown)
    window.addEventListener('pointermove', pmove)
    window.addEventListener('pointerup', pup)
    window.addEventListener('pointercancel', pup)
    el.addEventListener('touchstart', tstart, { passive: false })
    el.addEventListener('touchmove', tmove, { passive: false })
    el.addEventListener('touchend', tend)
    el.addEventListener('touchcancel', tend)
    return () => {
      el.removeEventListener('pointerdown', pdown)
      window.removeEventListener('pointermove', pmove)
      window.removeEventListener('pointerup', pup)
      window.removeEventListener('pointercancel', pup)
      el.removeEventListener('touchstart', tstart)
      el.removeEventListener('touchmove', tmove)
      el.removeEventListener('touchend', tend)
      el.removeEventListener('touchcancel', tend)
    }
  }, [enabled, gl])
  useFrame((_, dt) => {
    const g = ref.current
    const s = st.current
    if (!g) return
    if (!s.down) {
      // a soft glide after letting go, then it eases back to its pose
      s.yaw += s.vy * dt
      s.vy *= Math.pow(0.05, dt)
      s.vp = 0
      s.pitch *= Math.pow(0.35, dt)
    }
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, s.yaw, 1 - Math.pow(0.002, dt))
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, s.pitch, 1 - Math.pow(0.002, dt))
  })
  return <group ref={ref}>{children}</group>
}

function Confetti({ count = 18, offset = [0, 0] }: { count?: number; offset?: [number, number] }) {
  const viewport = useThree((s) => s.viewport)
  // keep the beads around the collar, away from text sitting beside it
  const spread = Math.min(1.25, Math.max(0.6, (viewport.width * (1 - Math.abs(offset[0]) * 1.6)) / 4.6))
  const items = useMemo(() => {
    const colors = Object.values(BRAND)
    // no see-through finishes here: they make the GPU draw the whole scene twice every frame
    const finishes = ['nacarada', 'plastica', 'perla', 'nacarada'] as const
    return Array.from({ length: count }, (_, i) => {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4
      const r = 2.1 + Math.random() * 1.1
      return {
        pos: [Math.cos(a) * r * spread, Math.sin(a) * r * 0.75 * Math.max(0.8, viewport.height / 4.6), -1.2 - Math.random() * 1.8] as [number, number, number],
        size: 0.14 + Math.random() * 0.22,
        color: colors[i % colors.length],
        finish: finishes[i % finishes.length],
        speed: 1 + Math.random() * 2,
      }
    })
  }, [count, spread])
  return (
    <group position={[offset[0] * viewport.width, offset[1] * viewport.height, 0]}>
      {items.map((b, i) => (
        <Float key={i} speed={b.speed} rotationIntensity={2} floatIntensity={2.2} position={b.pos}>
          <mesh geometry={sphereGeo()} material={beadMaterial(b.finish, b.color)} scale={b.size * 2} />
        </Float>
      ))}
    </group>
  )
}

export interface CollarStageProps {
  design: CollarDesign
  byId: Record<string, CatalogItem>
  focus?: Focus
  spin?: boolean
  confetti?: boolean
  interactive?: boolean
  className?: string
  /** shifts the collar inside a full-bleed canvas, as a fraction of the canvas size */
  offset?: [number, number]
  shadow?: boolean
}

/** fades the canvas in once a few frames are drawn, so it appears smoothly instead of popping */
function Ready({ onReady }: { onReady: () => void }) {
  const n = useRef(0)
  useFrame(() => {
    if (++n.current === 3) onReady()
  })
  return null
}

export default function CollarStage({ design, byId, focus = 'all', spin = false, confetti = false, interactive = true, className, offset, shadow = true, phone }: CollarStageProps & { phone?: string | null }) {
  const box = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(true)
  const [ready, setReady] = useState(false)
  // stop drawing while it's scrolled out of view: keeps scrolling smooth and saves battery
  useEffect(() => {
    const el = box.current
    if (!el || !('IntersectionObserver' in window)) return
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: '120px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  const small = typeof window !== 'undefined' && window.innerWidth < 768
  return (
    <div ref={box} className={className} style={{ opacity: ready ? 1 : 0, transform: ready ? 'none' : 'scale(.96)', transition: 'opacity .7s ease, transform .9s cubic-bezier(.2,.8,.2,1)' }}>
      <Canvas frameloop={visible ? 'always' : 'never'} shadows={shadow} dpr={[1, small ? 1.5 : 2]} camera={{ position: [0, 0.2, 6.2], fov: 38 }} gl={{ antialias: !small, alpha: true, powerPreference: 'high-performance' }}>
        <Ready onReady={() => setReady(true)} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow={shadow} shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-4, -2, 2]} intensity={0.5} color={BRAND.pink} />
        <Suspense fallback={null}>
          <Environment resolution={small ? 128 : 256}>
            {/* a soft light room, so polished metal reflects something instead of black */}
            <color attach="background" args={['#b9adb3']} />
            <Lightformer intensity={2.5} position={[0, 4, 3]} scale={[8, 2, 1]} color="#ffffff" />
            <Lightformer intensity={1.6} position={[-5, 0, 2]} scale={[2, 6, 1]} color={BRAND.pink} />
            <Lightformer intensity={1.4} position={[5, 1, 1]} scale={[2, 6, 1]} color={BRAND.teal} />
            <Lightformer intensity={1.2} position={[0, -4, 2]} scale={[8, 2, 1]} color={BRAND.yellow} />
            <Lightformer form="ring" intensity={2} position={[2, 3, 5]} scale={2} color="#ffffff" />
          </Environment>
        </Suspense>
        {confetti && <Confetti count={small ? 12 : 18} offset={offset} />}
        <Rig focus={focus} spin={spin} offset={offset} orbit={interactive}>
          <Float speed={1.6} rotationIntensity={0.15} floatIntensity={0.5}>
            <Collar design={design} byId={byId} phone={phone} />
          </Float>
        </Rig>
        {shadow && <ContactShadows position={[0, -2.35, 0]} opacity={0.28} scale={9} blur={2.6} far={4} color="#7a2f6b" />}
      </Canvas>
    </div>
  )
}
