import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type ReactNode } from 'react'
import * as THREE from 'three'
import type { CatalogItem, CollarDesign } from '../lib/types'
import { beadMaterial, metalCore, moraGeo, motifGeo, paseGeo, sphereGeo } from './materials'

export const RING_R = 1.6
const CLASP_MM = 16
const GAP_MM = 0.6
const FEATURE_MM = 15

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

  const features = design.feature_ids.map((id) => byId[id]).filter(Boolean)
  const featW = features.length * FEATURE_MM + Math.max(0, features.length - 1) * GAP_MM
  let cursor = -featW / 2
  features.forEach((item, i) => {
    slots.push({ key: `f${i}-${item.id}`, item, angle: toAngle(cursor + FEATURE_MM / 2), mm: FEATURE_MM, order: 0 })
    cursor += FEATURE_MM + GAP_MM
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

function Pasante({ item, size }: { item: CatalogItem; size: number }) {
  const body = beadMaterial('plastica', item.shape === 'variado' ? '#ffffff' : '#ffffff')
  const motif = beadMaterial('plastica', item.color)
  const accent = item.color2 ? beadMaterial('plastica', item.color2) : null
  return (
    <group scale={size}>
      <RoundedBox args={[1, 0.86, 0.62]} radius={0.16} smoothness={4} material={body} castShadow />
      <mesh geometry={motifGeo(item.shape)} material={motif} position={[0, 0.02, 0.34]} scale={1.15} />
      {accent && item.shape === 'flor' && (
        <mesh material={accent} position={[0, 0.02, 0.42]}>
          <sphereGeometry args={[0.09, 20, 14]} />
        </mesh>
      )}
      {accent && item.shape === 'variado' && <mesh geometry={motifGeo('estrella')} material={accent} position={[0, 0.02, -0.34]} rotation={[0, Math.PI, 0]} scale={0.8} />}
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

function Braid({ colors }: { colors: string[] }) {
  const strands = useMemo(() => {
    const cs = colors.length ? colors : ['#FF87EB']
    const n = 3
    return Array.from({ length: n }, (_, s) => {
      const pts: THREE.Vector3[] = []
      const turns = 46
      for (let i = 0; i < 720; i++) {
        const a = (i / 720) * Math.PI * 2
        const phase = a * turns + (s * Math.PI * 2) / n
        const r = RING_R + Math.cos(phase) * 0.075
        const z = Math.sin(phase) * 0.075
        pts.push(new THREE.Vector3(r * Math.sin(a), -r * Math.cos(a), z))
      }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 1440, 0.068, 10, true)
      return { geo, color: cs[s % cs.length] }
    })
  }, [colors])
  return (
    <group>
      {strands.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={beadMaterial('mate', s.color)} castShadow />
      ))}
    </group>
  )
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
      {design.style === 'trenzado' ? <Braid colors={design.braid_colors} /> : <Thread />}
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
          node = <Pasante item={s.item} size={size} />
          q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), s.angle)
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
