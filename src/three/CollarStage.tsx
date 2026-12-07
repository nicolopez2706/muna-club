import { ContactShadows, Environment, Float, Lightformer, PresentationControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { BRAND } from '../lib/defaults'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { Collar, RING_R } from './Collar'
import { beadMaterial, sphereGeo } from './materials'

export type Focus = 'hero' | 'all' | 'front' | 'side' | 'top' | 'dije'

const TARGETS: Record<Focus, { pos: [number, number, number]; rot: [number, number, number]; scale: number }> = {
  hero: { pos: [0, 0.1, 0], rot: [-0.85, 0, 0], scale: 1.05 },
  all: { pos: [0, 0.15, 0], rot: [-0.8, 0, 0], scale: 1.05 },
  front: { pos: [0, 1.05, -2.0], rot: [-1.2, 0, 0], scale: 1.75 },
  side: { pos: [0.2, 0.1, 0], rot: [-0.55, 0.75, 0.1], scale: 1.12 },
  top: { pos: [0, -0.2, 0], rot: [-1.05, 0, 0], scale: 1.05 },
  dije: { pos: [0, 1.15, 0], rot: [-0.55, 0, 0], scale: 0.92 },
}

function Rig({ focus, spin, offset = [0, 0], children }: { focus: Focus; spin: boolean; offset?: [number, number]; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const spinRef = useRef(0)
  const viewport = useThree((s) => s.viewport)
  // keep the whole collar inside narrow canvases (phones, side panels)
  const fit = Math.min(1, (viewport.width * (1 - Math.abs(offset[0]) * 1.6)) / 4.3, (viewport.height * (1 - Math.abs(offset[1]) * 1.6)) / 4.3)
  const ox = offset[0] * viewport.width
  const oy = offset[1] * viewport.height
  useFrame(({ clock, pointer }, dt) => {
    const g = ref.current
    if (!g) return
    const t = TARGETS[focus]
    const k = 1 - Math.pow(0.02, dt) // frame-rate independent smoothing
    g.position.lerp(new THREE.Vector3(t.pos[0] * fit + ox, t.pos[1] * fit + oy, t.pos[2]), k)
    const sc = t.scale * fit
    g.scale.lerp(new THREE.Vector3(sc, sc, sc), k)
    // show it off by turning gently back and forth, so the front (beads and dije) always stays towards you
    if (spin) spinRef.current = Math.sin(clock.elapsedTime * 0.45) * 0.95
    else spinRef.current = THREE.MathUtils.lerp(spinRef.current, Math.round(spinRef.current / (Math.PI * 2)) * Math.PI * 2, k)
    const sway = focus === 'front' ? Math.sin(clock.elapsedTime * 0.8) * 0.18 : Math.sin(clock.elapsedTime * 0.5) * 0.22
    g.rotation.x = THREE.MathUtils.lerp(g.rotation.x, t.rot[0] + pointer.y * 0.12, k)
    g.rotation.y = THREE.MathUtils.lerp(g.rotation.y, t.rot[1] + (spin ? 0 : sway) + pointer.x * 0.25, k)
    // spin like a turntable around the collar's own axis, so it never turns edge-on
    g.rotation.z = THREE.MathUtils.lerp(g.rotation.z, t.rot[2] + spinRef.current, k)
  })
  return <group ref={ref}>{children}</group>
}

function Confetti({ count = 18, offset = [0, 0] }: { count?: number; offset?: [number, number] }) {
  const viewport = useThree((s) => s.viewport)
  // keep the beads around the collar, away from text sitting beside it
  const spread = Math.min(1.25, Math.max(0.6, (viewport.width * (1 - Math.abs(offset[0]) * 1.6)) / 4.6))
  const items = useMemo(() => {
    const colors = Object.values(BRAND)
    const finishes = ['nacarada', 'tornasolada', 'plastica', 'perla'] as const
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

export default function CollarStage({ design, byId, focus = 'all', spin = false, confetti = false, interactive = true, className, offset, shadow = true, phone }: CollarStageProps & { phone?: string | null }) {
  return (
    <div className={className}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [0, 0.2, 6.2], fov: 38 }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}>
        <ambientLight intensity={0.55} />
        <directionalLight position={[3, 5, 4]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
        <directionalLight position={[-4, -2, 2]} intensity={0.5} color={BRAND.pink} />
        <Suspense fallback={null}>
          <Environment resolution={256}>
            {/* a soft light room, so polished metal reflects something instead of black */}
            <color attach="background" args={['#b9adb3']} />
            <Lightformer intensity={2.5} position={[0, 4, 3]} scale={[8, 2, 1]} color="#ffffff" />
            <Lightformer intensity={1.6} position={[-5, 0, 2]} scale={[2, 6, 1]} color={BRAND.pink} />
            <Lightformer intensity={1.4} position={[5, 1, 1]} scale={[2, 6, 1]} color={BRAND.teal} />
            <Lightformer intensity={1.2} position={[0, -4, 2]} scale={[8, 2, 1]} color={BRAND.yellow} />
            <Lightformer form="ring" intensity={2} position={[2, 3, 5]} scale={2} color="#ffffff" />
          </Environment>
        </Suspense>
        {confetti && <Confetti offset={offset} />}
        <PresentationControls enabled={interactive} global={false} cursor snap={false} speed={1.6} polar={[-0.6, 0.6]} azimuth={[-Infinity, Infinity]}>
          <Rig focus={focus} spin={spin} offset={offset}>
            <Float speed={1.6} rotationIntensity={0.15} floatIntensity={0.5}>
              <Collar design={design} byId={byId} phone={phone} />
              {/* invisible grab area: drag anywhere on the collar, not only on a bead */}
              {interactive && (
                <mesh>
                  <circleGeometry args={[RING_R + 0.45, 48]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
                </mesh>
              )}
            </Float>
          </Rig>
        </PresentationControls>
        {shadow && <ContactShadows position={[0, -2.35, 0]} opacity={0.28} scale={9} blur={2.6} far={4} color="#7a2f6b" />}
      </Canvas>
    </div>
  )
}
