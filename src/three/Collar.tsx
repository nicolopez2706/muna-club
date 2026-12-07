import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as THREE from 'three'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { beadMaterial, cordMaterial, metalCore, moraGeo, motifGeo, paseGeo, sphereGeo } from './materials'

export const RING_R = 1.6
const CLASP_MM = 16
const GAP_MM = 0.6
const FEATURE_MM = 15
const FEATURE_MM_BRAID = 22

/** cobra-weave band, in ring units: half width (along the neck), half thickness, cord radius */
export const BAND = { w: 0.21, t: 0.105, cord: 0.058 }

export interface Slot {
  key: string
  item: CatalogItem
  angle: number // 0 = bottom centre, positive = counter-clockwise
  mm: number
  order: number // distance from the front, used to stagger the build animation
}

function widthMm(item: CatalogItem) {
  if (item.category === 'pasante') return FEATURE_MM
  if (item.category === 'pase') return 7
  return item.size_mm ?? 12
}

/** Works out where every piece goes around the collar, mirrored from the front centre. */
export function layoutCollar(design: CollarDesign, byId: Record<string, CatalogItem>) {
  const C = Math.max(18, design.neck_cm + 3) * 10 // collar length in mm (neck + comfort)
  const toAngle = (mm: number) => (mm / C) * Math.PI * 2
  const slots: Slot[] = []

  const FMM = design.style === 'trenzado' ? FEATURE_MM_BRAID : FEATURE_MM
  const features = design.feature_ids.map((id) => byId[id]).filter(Boolean)
  const featW = features.length * FMM + Math.max(0, features.length - 1) * GAP_MM
  let cursor = -featW / 2
  features.forEach((item, i) => {
    slots.push({ key: `f${i}-${item.id}`, item, angle: toAngle(cursor + FMM / 2), mm: FMM, order: 0 })
    cursor += FMM + GAP_MM
  })

  if (design.style === 'cuentas') {
    const pattern = design.pattern.map((id) => byId[id]).filter(Boolean)
    if (pattern.length) {
      const half = (C - CLASP_MM - featW) / 2 - (features.length ? GAP_MM : 0)
      const side: CatalogItem[] = []
      let used = 0
      for (let i = 0; i < 400; i++) {
        const it = pattern[i % pattern.length]
        const w = widthMm(it) + GAP_MM
        if (used + w > half) break
        side.push(it)
        used += w
      }
      const extra = side.length ? (half - used) / side.length : 0
      ;[1, -1].forEach((dir) => {
        let pos = featW / 2 + (features.length ? GAP_MM : 0)
        side.forEach((it, i) => {
          const w = widthMm(it)
          const centre = pos + (GAP_MM + extra) / 2 + w / 2
          slots.push({ key: `${dir}-${i}-${it.id}`, item: it, angle: dir * toAngle(centre), mm: w, order: i + 1 })
          pos += w + GAP_MM + extra
        })
      })
    }
  }
  return { slots, scale: (Math.PI * 2 * RING_R) / C, lengthMm: C }
}

/** Pops a piece in with a little overshoot when it is added. */
function Pop({ delay, children, position, quaternion }: { delay: number; children: ReactNode; position: THREE.Vector3; quaternion?: THREE.Quaternion }) {
  const ref = useRef<THREE.Group>(null)
  const t0 = useRef<number | null>(null)
  useFrame(({ clock }) => {
    const g = ref.current
    if (!g) return
    if (t0.current === null) t0.current = clock.elapsedTime
    const t = Math.max(0, clock.elapsedTime - t0.current - delay)
    const k = Math.min(1, t / 0.45)
    // easeOutBack
    const c1 = 1.9
    const s = k === 0 ? 0.0001 : 1 + (c1 + 1) * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2)
    g.scale.setScalar(s)
    g.position.set(position.x, position.y, position.z + (1 - Math.min(1, k * 1.4)) * 0.8)
  })
  return (
    <group ref={ref} position={position} quaternion={quaternion} scale={0.0001}>
      {children}
    </group>
  )
}

function Bead({ item, size }: { item: CatalogItem; size: number }) {
  if (item.finish === 'mora') {
    return <mesh geometry={moraGeo()} material={beadMaterial('mora', item.color)} scale={size * 1.05} castShadow />
  }
  if (item.finish === 'metalizada') {
    return (
      <group scale={size}>
        <mesh geometry={sphereGeo()} material={metalCore(item.color)} scale={0.62} />
        <mesh geometry={sphereGeo()} material={beadMaterial('metalizada', item.color)} />
      </group>
    )
  }
  const two = !!item.color2
  return <mesh geometry={sphereGeo(item.color2, item.color)} material={beadMaterial(item.finish ?? 'plastica', item.color, two)} scale={size} castShadow />
}

function Pase({ item, size }: { item: CatalogItem; size: number }) {
  const two = !!item.color2
  return <mesh geometry={paseGeo(item.color2, item.color)} material={beadMaterial(item.finish ?? 'plastica', item.color, two)} scale={size} castShadow />
}

/**
 * Slider charm: a chunky glossy acrylic figure facing outwards.
 * On a braid it rides on a hidden tunnel that wraps the band; on a thread the cord goes through it.
 */
function Pasante({ item, size, braid }: { item: CatalogItem; size: number; braid: boolean }) {
  const motif = beadMaterial('acrilico', item.color)
  const accent = item.color2 ? beadMaterial('acrilico', item.color2) : null
  const depth = 0.24 // local units, motif thickness
  // local frame: x along the collar, y across the band (towards the head), z outwards
  const motifZ = braid ? BAND.t / size + depth / 2 + 0.02 : 0
  return (
    <group scale={size}>
      {braid && (
        <RoundedBox args={[0.34, (BAND.w * 2 + 0.03) / size, (BAND.t * 2 + 0.03) / size]} radius={0.06} smoothness={3} material={motif} />
      )}
      <mesh geometry={motifGeo(item.shape)} material={motif} position={[0, 0, motifZ]} scale={braid ? 1.2 : 1.15} castShadow />
      {accent && item.shape === 'flor' && (
        <mesh material={accent} position={[0, 0, motifZ + depth * 0.62]} scale={[1, 1, 0.55]}>
          <sphereGeometry args={[0.13, 24, 16]} />
        </mesh>
      )}
      {accent && item.shape === 'variado' && (
        <mesh geometry={motifGeo('estrella')} material={accent} position={[0.26, 0.2, motifZ + depth * 0.45]} scale={0.42} />
      )}
    </group>
  )
}

function Thread({ color = '#f3e9ef' }: { color?: string }) {
  const geo = useMemo(() => {
    const pts = Array.from({ length: 128 }, (_, i) => {
      const a = (i / 128) * Math.PI * 2
      return new THREE.Vector3(RING_R * Math.sin(a), -RING_R * Math.cos(a), 0)
    })
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 256, 0.022, 8, true)
  }, [])
  return <mesh geometry={geo} material={beadMaterial('mate', color)} />
}

/** Paracord cobra weave like the real collar: a flat band of alternating knots over a core. */
function Braid({ colors }: { colors: string[] }) {
  const parts = useMemo(() => {
    const cs = colors.length ? colors : ['#FF87EB']
    const { w, t, cord } = BAND
    const spacing = cord * 2.3
    const N = Math.floor((Math.PI * 2 * RING_R) / spacing)
    const byColor = new Map<string, THREE.BufferGeometry[]>()
    const rad = new THREE.Vector3()
    const tan = new THREE.Vector3()
    const Z = new THREE.Vector3(0, 0, 1)
    // one half-knot: from the centre of the front face, out to the edge, around it and back along the back face.
    // Left and right half-knots are staggered by half a row, so they interlock in the middle like the real cobra weave.
    const profile: [number, number][] = [
      [0.55, 0.06],
      [1.0, 0.42],
      [0.85, 0.9],
      [0.0, 1.18],
      [-0.85, 0.9],
      [-1.0, 0.42],
      [-0.55, 0.06],
    ]
    for (let k = 0; k < N; k++) {
      for (const side of [-1, 1]) {
        const a = ((k + (side > 0 ? 0.5 : 0)) / N) * Math.PI * 2
        rad.set(Math.sin(a), -Math.cos(a), 0)
        tan.set(Math.cos(a), Math.sin(a), 0)
        const pts = profile.map(([r, zf], idx) => {
          const zz = side * zf * (w - cord * 0.55)
          // chevron: each half bar leans towards the edge; the back face leans the other way
          const lean = (idx < 3 ? 1 : idx > 3 ? -1 : 0) * Math.min(1, zf) * spacing * 0.5
          return new THREE.Vector3().addScaledVector(rad, RING_R + r * (t - cord * 0.4)).addScaledVector(Z, zz).addScaledVector(tan, lean)
        })
        const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), 26, cord, 9, false)
        const col = cs.length === 2 ? cs[side > 0 ? 1 : 0] : cs[k % cs.length]
        if (!byColor.has(col)) byColor.set(col, [])
        byColor.get(col)!.push(geo)
      }
    }
    const merged = [...byColor.entries()].map(([color, gs]) => ({ color, geo: mergeGeometries(gs)! }))
    gs_dispose(byColor)
    // core under the knots, so no gaps show through
    const prof: THREE.Vector2[] = []
    const ci = RING_R - t * 0.7
    const co = RING_R + t * 0.7
    const zw = w - cord * 1.2
    for (let i = 0; i <= 16; i++) {
      const th = (i / 16) * Math.PI * 2
      prof.push(new THREE.Vector2((ci + co) / 2 + Math.cos(th) * (co - ci) / 2, Math.sin(th) * zw))
    }
    const core = new THREE.LatheGeometry(prof, 180)
    core.rotateX(Math.PI / 2)
    return { merged, core, coreColor: cs[0] }
  }, [colors])
  useEffect(() => () => {
    parts.merged.forEach((m) => m.geo.dispose())
    parts.core.dispose()
  }, [parts])
  return (
    <group>
      <mesh geometry={parts.core} material={cordMaterial(parts.coreColor, true)} />
      {parts.merged.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={cordMaterial(s.color)} castShadow receiveShadow />
      ))}
    </group>
  )
}

function gs_dispose(m: Map<string, THREE.BufferGeometry[]>) {
  m.forEach((gs) => gs.forEach((g) => g.dispose()))
}

function Clasp() {
  const gold = beadMaterial('metal', '#E8B84A')
  return (
    <group position={[0, RING_R, 0]}>
      <mesh material={gold} rotation={[0, Math.PI / 2, 0]} position={[-0.13, 0, 0]}>
        <torusGeometry args={[0.07, 0.022, 12, 28]} />
      </mesh>
      <mesh material={gold} rotation={[0, 0, Math.PI / 2]} position={[0.07, 0, 0]}>
        <capsuleGeometry args={[0.055, 0.16, 8, 16]} />
      </mesh>
    </group>
  )
}

export function Collar({ design, byId, animate = true }: { design: CollarDesign; byId: Record<string, CatalogItem>; animate?: boolean }) {
  const { slots, scale } = useMemo(() => layoutCollar(design, byId), [design, byId])
  return (
    <group>
      {design.style === 'trenzado' ? <Braid colors={design.braid_colors.slice(0, 2)} /> : <Thread />}
      <Clasp />
      {slots.map((s) => {
        const pos = new THREE.Vector3(RING_R * Math.sin(s.angle), -RING_R * Math.cos(s.angle), 0)
        const tangent = new THREE.Vector3(Math.cos(s.angle), Math.sin(s.angle), 0)
        const size = s.mm * scale
        let node: ReactNode
        let q: THREE.Quaternion | undefined
        if (s.item.category === 'pase') {
          node = <Pase item={s.item} size={size * 0.95} />
          q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent)
        } else if (s.item.category === 'pasante') {
          node = <Pasante item={s.item} size={size} braid={design.style === 'trenzado'} />
          // faces outwards, upright across the band
          const out = new THREE.Vector3(Math.sin(s.angle), -Math.cos(s.angle), 0)
          const up = new THREE.Vector3(0, 0, 1)
          const x = new THREE.Vector3().crossVectors(up, out)
          q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, out))
        } else {
          node = <Bead item={s.item} size={size} />
        }
        return (
          <Pop key={s.key} delay={animate ? s.order * 0.035 : 0} position={pos} quaternion={q}>
            {node}
          </Pop>
        )
      })}
    </group>
  )
}
