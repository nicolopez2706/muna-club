import { RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import * as THREE from 'three'
import type { CatalogItem, CollarDesign, DijeGlitter, DijeShape } from '../lib/types'
import { DijeGlitterMesh } from './glitter'
import { pieceLen, pieceModel } from './pieces'
import { beadMaterial, cordMaterial, letterMaterial, paperMaterial, tagGeo } from './materials'

export const RING_R = 1.6
const GAP_MM = 0.6

/** cobra-weave band, in ring units: half width (along the neck), half thickness, cord radius */
export const BAND = { w: 0.15, t: 0.072, cord: 0.04 }

export interface Slot {
  key: string
  item: CatalogItem
  angle: number // 0 = bottom centre, positive = counter-clockwise
  mm: number
  order: number // distance from the front, used to stagger the build animation
  variant: number // which piece of a mixed pack
}

function widthMm(item: CatalogItem) {
  return pieceLen(item)
}

/** Works out where every piece goes around the collar, mirrored from the front centre. */
export function layoutCollar(design: CollarDesign, byId: Record<string, CatalogItem>) {
  const C = Math.max(18, design.neck_cm + 3) * 10 // collar length in mm (neck + comfort)
  const toAngle = (mm: number) => (mm / C) * Math.PI * 2
  const slots: Slot[] = []

  const features = design.feature_ids.map((id) => byId[id]).filter(Boolean)
  // the mostacillas (max 10) sit at the front in the order chosen, with the pasantes in the middle
  const beads = design.pattern
    .map((id) => byId[id])
    .filter(Boolean)
    .slice(0, 10)
  const mid = Math.ceil(beads.length / 2)
  const pieces = [...beads.slice(0, mid), ...features, ...beads.slice(mid)]
  // with a dije, leave room in the middle for its ring
  const half = Math.ceil(pieces.length / 2)
  const row: (CatalogItem | null)[] = design.dije ? [...pieces.slice(0, half), null, ...pieces.slice(half)] : pieces
  const RING_GAP = 7
  const w = (it: CatalogItem | null) => (!it ? RING_GAP : widthMm(it))
  const total = row.reduce((sum, it) => sum + w(it), 0) + Math.max(0, row.length - 1) * GAP_MM
  let cursor = -total / 2
  const centre = (row.length - 1) / 2
  row.forEach((item, i) => {
    if (item)
      slots.push({
        key: `${i}-${item.id}`,
        item,
        angle: toAngle(cursor + w(item) / 2),
        mm: w(item),
        order: Math.round(Math.abs(i - centre)),
        variant: i,
      })
    cursor += w(item) + GAP_MM
  })
  // angular span of the front section, where the braid opens into bare cord
  const span = pieces.length ? toAngle(total / 2 + 3) : 0
  return { slots, scale: (Math.PI * 2 * RING_R) / C, lengthMm: C, span }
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

/** One piece, modelled from its photo (see pieces.ts), in real millimetres. */
function Piece({ item, scale, variant }: { item: CatalogItem; scale: number; variant: number }) {
  const model = pieceModel(item, variant)
  return (
    <group scale={scale}>
      {model.parts.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={p.mat} castShadow />
      ))}
    </group>
  )
}

/** Regulable collar: doubled paracord, the beads on the lower half and a sliding knot on each side. */
function Thread({ color = '#f3e9ef' }: { color?: string }) {
  const KNOT = Math.PI * 0.6 // knot position, measured from the front
  const r = 0.038
  const { strands, knots, tails } = useMemo(() => {
    // the two strands run together under the beads and open up a little above the knots
    const strands = [-1, 1].map((sz) => {
      const pts = Array.from({ length: 200 }, (_, i) => {
        const a = (i / 200) * Math.PI * 2
        const d = Math.min(a, Math.PI * 2 - a) // distance from the front
        const open = THREE.MathUtils.smoothstep(d, KNOT, KNOT + 0.25)
        // under the beads both strands squeeze together so they fit through the holes
        const tight = 1 - THREE.MathUtils.smoothstep(d, KNOT * 0.75, KNOT * 0.95)
        return new THREE.Vector3(RING_R * Math.sin(a), -RING_R * Math.cos(a), sz * (r * (0.95 - tight * 0.45) + open * r * 0.9))
      })
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 400, r, 10, true)
    })
    // a chunky knot: wraps around the bundle, each a little tilted like a real snake knot
    const knots = [-1, 1].map((side) => {
      const a = side * KNOT
      const parts: THREE.BufferGeometry[] = []
      for (let i = 0; i < 5; i++) {
        const t = new THREE.TorusGeometry(r * 2.7, r * 0.95, 10, 26)
        t.rotateY(Math.PI / 2)
        t.rotateZ(i % 2 ? 0.18 : -0.18)
        t.translate((i - 2) * r * 1.55, 0, 0)
        parts.push(t)
      }
      const g = mergeGeometries(parts)!
      g.rotateZ(a)
      g.translate(RING_R * Math.sin(a), -RING_R * Math.cos(a), 0)
      return g
    })
    // short loose ends coming out of each knot
    const tails = [-1, 1].map((side) => {
      const a = side * (KNOT - 0.12)
      const p0 = new THREE.Vector3(RING_R * Math.sin(a), -RING_R * Math.cos(a), 0)
      const out = new THREE.Vector3(Math.sin(a), -Math.cos(a), 0)
      const pts = [
        p0,
        p0
          .clone()
          .addScaledVector(out, 0.22)
          .add(new THREE.Vector3(0, 0, 0.05)),
        p0
          .clone()
          .addScaledVector(out, 0.36)
          .add(new THREE.Vector3(0, -0.06, 0.1)),
      ]
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, r * 0.95, 8, false)
    })
    return { strands, knots, tails }
  }, [KNOT])
  useEffect(() => () => [...strands, ...knots, ...tails].forEach((g) => g.dispose()), [strands, knots, tails])
  const mat = cordMaterial(color)
  return (
    <group>
      {[...strands, ...knots, ...tails].map((g, i) => (
        <mesh key={i} geometry={g} material={mat} castShadow />
      ))}
    </group>
  )
}

/** Paracord cobra weave like the real collar: a flat band of alternating knots over a core. */
/** where the braid stops on each side of the buckle (angles from the front, 0..2π; the back of the neck is π) */
export function buckleSpan(scale: number) {
  const k = scale / RING_R
  return {
    from: Math.PI - (BUCKLE.male + 1.5) * k,
    to: Math.PI + (BUCKLE.female + 1.5) * k,
    barFrom: Math.PI - (BUCKLE.male - 2) * k,
    barTo: Math.PI + (BUCKLE.female - 2) * k,
  }
}
const BUCKLE = { female: 13, male: 11 } // mm either side of the clip line

function Braid({ colors, gap = 0, back }: { colors: string[]; gap?: number; back?: ReturnType<typeof buckleSpan> }) {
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
        if (gap && (a < gap || a > Math.PI * 2 - gap)) continue
        if (back && a > back.from - spacing * 0.3 && a < back.to + spacing * 0.3) continue
        rad.set(Math.sin(a), -Math.cos(a), 0)
        tan.set(Math.cos(a), Math.sin(a), 0)
        const pts = profile.map(([r, zf], idx) => {
          const zz = side * zf * (w - cord * 0.55)
          // chevron: each half bar leans towards the edge; the back face leans the other way
          const lean = (idx < 3 ? 1 : idx > 3 ? -1 : 0) * Math.min(1, zf) * spacing * 0.5
          return new THREE.Vector3()
            .addScaledVector(rad, RING_R + r * (t - cord * 0.4))
            .addScaledVector(Z, zz)
            .addScaledVector(tan, lean)
        })
        const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), 26, cord, 9, false)
        const col = cs.length === 2 ? cs[side > 0 ? 1 : 0] : cs[k % cs.length]
        if (!byColor.has(col)) byColor.set(col, [])
        byColor.get(col)!.push(geo)
      }
    }
    const merged = [...byColor.entries()].map(([color, gs]) => ({
      color,
      geo: mergeGeometries(gs)!,
    }))
    gs_dispose(byColor)
    // core under the knots, so no gaps show through
    const prof: THREE.Vector2[] = []
    const ci = RING_R - t * 0.7
    const co = RING_R + t * 0.7
    const zw = w - cord * 1.2
    for (let i = 0; i <= 16; i++) {
      const th = (i / 16) * Math.PI * 2
      prof.push(new THREE.Vector2((ci + co) / 2 + (Math.cos(th) * (co - ci)) / 2, Math.sin(th) * zw))
    }
    const runs: [number, number][] = back
      ? [
          [gap, back.from],
          [back.to, Math.PI * 2 - gap],
        ]
      : [[gap, Math.PI * 2 - gap]]
    const core = mergeGeometries(
      runs.map(([a0, a1]) => {
        const g = new THREE.LatheGeometry(prof, Math.max(8, Math.round(((a1 - a0) / (Math.PI * 2)) * 180)), a0, a1 - a0)
        g.rotateX(Math.PI / 2)
        return g
      }),
    )!
    // the braid ends in a cord loop that wraps the buckle's bar, so the two never blend
    const ends = back
      ? [
          [back.from, back.barFrom],
          [back.to, back.barTo],
        ].flatMap(([end, bar]) =>
          cs.slice(0, 2).map((col, i) => {
            const a = (end + bar) / 2
            const half = (RING_R * Math.abs(end - bar)) / 2 + cord * 0.6
            const ring = Array.from({ length: 16 }, (_, j) => new THREE.Vector3(Math.cos((j / 16) * Math.PI * 2) * half, Math.sin((j / 16) * Math.PI * 2) * t * 0.8, 0))
            const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true), 40, cord * 0.95, 10, true)
            g.translate(0, 0, (i ? 1 : -1) * w * 0.45)
            g.rotateZ(a)
            g.translate(RING_R * Math.sin(a), -RING_R * Math.cos(a), 0)
            return { color: cs.length === 2 ? col : cs[0], geo: g }
          }),
        )
      : []
    // in the open section the two cords run bare, carrying the mostacillas
    const bare = gap
      ? cs.slice(0, 2).map((col, i) => {
          const pts = Array.from({ length: 24 }, (_, j) => {
            const a = -gap * 1.05 + (j / 23) * gap * 2.1
            return new THREE.Vector3(RING_R * Math.sin(a), -RING_R * Math.cos(a), (i ? 1 : -1) * cord * 0.5)
          })
          return {
            color: col,
            geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, cord * 0.7, 10, false),
          }
        })
      : []
    return { merged, core, coreColor: cs[0], bare: [...bare, ...ends] }
  }, [colors, gap, back?.from, back?.to])
  useEffect(
    () => () => {
      parts.merged.forEach((m) => m.geo.dispose())
      parts.core.dispose()
      parts.bare.forEach((b) => b.geo.dispose())
    },
    [parts],
  )
  return (
    <group>
      <mesh geometry={parts.core} material={cordMaterial(parts.coreColor, true)} />
      {parts.bare.map((b, i) => (
        <mesh key={`b${i}`} geometry={b.geo} material={cordMaterial(b.color)} castShadow />
      ))}
      {parts.merged.map((s, i) => (
        <mesh key={i} geometry={s.geo} material={cordMaterial(s.color)} castShadow receiveShadow />
      ))}
    </group>
  )
}

function gs_dispose(m: Map<string, THREE.BufferGeometry[]>) {
  m.forEach((gs) => gs.forEach((g) => g.dispose()))
}

/**
 * Resin name tag (bone, round or flower) hanging from a split ring at the front, like the real Balu collar.
 * The name goes in letter beads on the front; the owner's phone is printed on paper sealed in the back.
 */
function Dije({ color, name, shape, phone, scale, swing, glitter }: { color: string; name: string; shape: DijeShape; phone?: string; scale: number; swing: number; glitter?: DijeGlitter | null }) {
  const letters = name
    .trim()
    .toUpperCase()
    .replace(/[^A-ZÑ0-9]/g, '')
    .slice(0, 8)
  const mm = scale // ring units per mm
  const lb = 5.4 * mm // letter bead diameter
  const rowW = letters.length * lb * 1.12
  const len = shape === 'hueso' ? Math.max(36 * mm, rowW + 14 * mm) : Math.max(30 * mm, rowW + 8 * mm)
  const height = shape === 'hueso' ? 20 * mm : len
  const geo = useMemo(() => tagGeo(shape, len, height), [shape, len, height])
  const ringR = 4 * mm
  const ringC = -ringR + 1.3 * mm // ring centre: its top wraps the cord
  const loopY = ringC - ringR // the ring threads through the tag's resin loop here
  const metal = beadMaterial('metal', '#cfd3d8')
  const resin = beadMaterial('resina', color)
  const back = -height * 0.13
  // the tag hangs from its ring and swings with gravity: when it first appears it drops in from above and settles
  const side = useRef<THREE.Group>(null)
  const hang = useRef<THREE.Group>(null)
  const sim = useRef({ x: swing, vx: 0, z: 0, vz: 0, live: false })
  useEffect(() => {
    sim.current = { x: swing - 2.7, vx: 0, z: 0.35, vz: 0, live: true }
  }, [name, shape, color]) // eslint-disable-line react-hooks/exhaustive-deps
  const q = useMemo(() => new THREE.Quaternion(), [])
  const g = useMemo(() => new THREE.Vector3(), [])
  useFrame(({ clock }, dt) => {
    const o = side.current
    const h = hang.current
    if (!o?.parent || !h) return
    // gravity seen from the collar
    o.parent.getWorldQuaternion(q)
    g.set(0, -1, 0).applyQuaternion(q.invert())
    // outer hinge (sideways) stays within ±0.7; the inner hinge takes the rest, all the way round if needed
    const gy = Math.abs(g.y) < 1e-4 ? -1e-4 : g.y
    const tz = THREE.MathUtils.clamp(Math.atan(g.x / -gy), -0.7, 0.7)
    const st = sim.current
    let tx = Math.atan2(-g.z, -gy / Math.cos(tz)) + Math.sin(clock.elapsedTime * 1.7) * 0.05 // a breath of air keeps it alive
    tx = st.x + Math.atan2(Math.sin(tx - st.x), Math.cos(tx - st.x)) // shortest way round
    const step = Math.min(dt, 1 / 30)
    // damped pendulum: a little bounce, then still
    for (let i = 0; i < 4; i++) {
      const h4 = step / 4
      st.vx += (-(st.x - tx) * 60 - st.vx * 3.2) * h4
      st.vz += (-(st.z - tz) * 60 - st.vz * 4) * h4
      st.x += st.vx * h4
      st.z += st.vz * h4
    }
    o.rotation.z = st.z
    h.rotation.x = st.x
  })
  return (
    <group ref={side} position={[0, -RING_R, 0]}>
      <group ref={hang} rotation={[swing, 0, 0]}>
        {/* split ring around the cord */}
        <mesh material={metal} position={[0, ringC, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[ringR, 0.6 * mm, 12, 40]} />
        </mesh>
        {/* resin loop on top of the tag, the ring goes through it */}
        <mesh material={resin} position={[0, loopY, 0]}>
          <torusGeometry args={[1.9 * mm, 0.95 * mm, 12, 28]} />
        </mesh>
        <group position={[0, loopY - 1.6 * mm - height / 2, 0]}>
          <mesh geometry={geo} material={resin} castShadow />
          {glitter && <DijeGlitterMesh glitter={glitter} shape={shape} len={len} height={height} mm={mm} front={height * 0.13} />}
          {[...letters].map((ch, i) => (
            <mesh key={i} position={[(i - (letters.length - 1) / 2) * lb * 1.12, 0, height * 0.13 + 1.1 * mm]} rotation={[Math.PI / 2, 0, 0]} material={letterMaterial(ch)}>
              <cylinderGeometry args={[lb / 2, lb / 2, 2.4 * mm, 24]} />
            </mesh>
          ))}
          {phone && (
            <mesh position={[0, 0, back - 0.2 * mm]} rotation={[0, Math.PI, 0]} material={paperMaterial(phone)}>
              <planeGeometry args={[Math.min(len * 0.62, 30 * mm), Math.min(height * 0.5, 11 * mm)]} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  )
}

/** Side-release buckle at the back of the braided collar (fixed size, so the neck measure matters). */
function Buckle({ scale, color = '#2b2b30' }: { scale: number; color?: string }) {
  const mm = scale
  const plastic = beadMaterial('plastica', color)
  const W = BAND.w * 2 + 1 * mm
  const T = BAND.t * 2 + 0.8 * mm
  // each half sits on the ring, tangent to it, so the buckle follows the curve of the neck
  const at = (x: number) => {
    const a = Math.PI - (x * mm) / RING_R
    return {
      position: [RING_R * Math.sin(a), -RING_R * Math.cos(a), 0] as [number, number, number],
      rotation: [0, 0, a - Math.PI] as [number, number, number],
    }
  }
  const F = BUCKLE.female
  const M = BUCKLE.male
  return (
    <group>
      {/* female half: the body with its two side windows, ending in the bar the cord wraps */}
      <group {...at(-F / 2 + 0.5)}>
        <RoundedBox args={[(F - 2.5) * mm, T, W]} radius={1.3 * mm} smoothness={3} position={[1.25 * mm, 0, 0]} material={plastic} castShadow />
        {[-1, 1].map((sz) => (
          <RoundedBox key={sz} args={[4 * mm, T * 1.01, 1.6 * mm]} radius={0.6 * mm} smoothness={2} position={[3.5 * mm, 0, sz * (W / 2 - 0.8 * mm)]} material={beadMaterial('plastica', '#3a3a40')} />
        ))}
        <mesh position={[0, T / 2 + 0.1 * mm, 0]} rotation={[-Math.PI / 2, 0, 0]} material={beadMaterial('plastica', '#3a3a40')}>
          <planeGeometry args={[4.5 * mm, W * 0.45]} />
        </mesh>
      </group>
      <group {...at(-F + 1.5)}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={plastic} castShadow>
          <cylinderGeometry args={[0.75 * mm, 0.75 * mm, W, 14]} />
        </mesh>
      </group>
      {/* male half: the tongue that clicks in, then its own bar */}
      <group {...at(M / 2 - 1)}>
        <RoundedBox args={[(M - 3) * mm, T * 0.82, W * 0.94]} radius={1.2 * mm} smoothness={3} position={[-1 * mm, 0, 0]} material={plastic} castShadow />
      </group>
      <group {...at(M - 1.5)}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={plastic} castShadow>
          <cylinderGeometry args={[0.75 * mm, 0.75 * mm, W, 14]} />
        </mesh>
      </group>
    </group>
  )
}

export function Collar({
  design,
  byId,
  animate = true,
  dijeSwing = 0,
  phone,
}: {
  design: CollarDesign
  byId: Record<string, CatalogItem>
  animate?: boolean
  dijeSwing?: number
  phone?: string | null
}) {
  const { slots, scale, span } = useMemo(() => layoutCollar(design, byId), [design, byId])
  const braid = design.style === 'trenzado'
  return (
    <group>
      {braid ? <Braid colors={design.braid_colors.slice(0, 2)} gap={span} back={buckleSpan(scale)} /> : <Thread color={design.braid_colors[0]} />}
      {braid && <Buckle scale={scale} />}
      {design.dije && <Dije color={design.dije_color} name={design.engraving} shape={design.dije_shape ?? 'hueso'} phone={phone ?? undefined} scale={scale} swing={dijeSwing} glitter={design.dije_glitter} />}
      {slots.map((s) => {
        const pos = new THREE.Vector3(RING_R * Math.sin(s.angle), -RING_R * Math.cos(s.angle), 0)
        const tangent = new THREE.Vector3(Math.cos(s.angle), Math.sin(s.angle), 0)
        // every piece: hole along the cord, front facing outwards, upright across the band
        const out = new THREE.Vector3(Math.sin(s.angle), -Math.cos(s.angle), 0)
        const up = new THREE.Vector3(0, 0, 1)
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(tangent, up, out))
        const node = <Piece item={s.item} scale={scale} variant={s.variant} />
        return (
          <Pop key={s.key} delay={animate ? s.order * 0.035 : 0} position={pos} quaternion={q}>
            {node}
          </Pop>
        )
      })}
    </group>
  )
}
