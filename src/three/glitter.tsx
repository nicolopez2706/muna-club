/** Glitter, flakes and little shapes sealed in the dije's resin. */
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { GLITTER_COLORS } from '../lib/glitter'
import type { DijeGlitter, DijeShape } from '../lib/types'
import { tagSdf } from './materials'

function rng(seed: number) {
  let s = seed >>> 0 || 1
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}
function star(points: number, r1: number, r2: number) {
  const s = new THREE.Shape()
  for (let i = 0; i <= points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    const r = i % 2 ? r2 : r1
    i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r)
  }
  return new THREE.ShapeGeometry(s)
}
function heart(r: number) {
  const s = new THREE.Shape()
  for (let i = 0; i <= 40; i++) {
    const t = (i / 40) * Math.PI * 2
    const x = (16 * Math.sin(t) ** 3) / 17
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17
    i ? s.lineTo(x * r, y * r) : s.moveTo(x * r, y * r)
  }
  return new THREE.ShapeGeometry(s)
}
function petal(r: number) {
  const s = new THREE.Shape()
  s.moveTo(0, -r)
  s.quadraticCurveTo(r * 0.75, -r * 0.1, r * 0.2, r * 0.9)
  s.lineTo(0, r * 0.65)
  s.lineTo(-r * 0.2, r * 0.9)
  s.quadraticCurveTo(-r * 0.75, -r * 0.1, 0, -r)
  return new THREE.ShapeGeometry(s)
}

// per kind: flake size (mm) and how many at "medio"
const KIND = {
  fino: { size: 0.32, n: 260, geo: (r: number) => new THREE.CircleGeometry(r, 6) },
  escamas: { size: 0.95, n: 55, geo: (r: number) => new THREE.CircleGeometry(r, 6) },
  estrellas: { size: 1.5, n: 12, geo: (r: number) => star(4, r, r * 0.38) },
  corazones: { size: 1.4, n: 10, geo: (r: number) => heart(r) },
  petalos: { size: 1.6, n: 10, geo: (r: number) => petal(r) },
}

const HOLO = ['#ff7ad9', '#7fd3ff', '#b8ff8a', '#fff27a', '#c9a2ff', '#ffffff']

/** sits on the tag's front face: same centre, z = front surface */
export function DijeGlitterMesh({ glitter, shape, len, height, mm, front }: { glitter: DijeGlitter; shape: DijeShape; len: number; height: number; mm: number; front: number }) {
  const ref = useRef<THREE.InstancedMesh>(null)
  const k = KIND[glitter.kind] ?? KIND.fino
  const count = Math.round(k.n * [0.45, 1, 2.1][glitter.amount - 1])
  const geo = useMemo(() => k.geo(k.size * mm), [k, mm])
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({ metalness: 0.85, roughness: 0.22, iridescence: 1, iridescenceIOR: 1.6, side: THREE.DoubleSide, envMapIntensity: 1.6 }), [])
  useEffect(() => () => (geo.dispose(), mat.dispose()), [geo, mat])
  useEffect(() => {
    const m = ref.current
    if (!m) return
    const d = tagSdf(shape, len, height)
    const r = rng(count * 31 + glitter.colors.join('').length * 7 + glitter.kind.length)
    const cols = (glitter.colors.length ? glitter.colors : ['holo']).flatMap((c) => (c === 'holo' ? HOLO : [GLITTER_COLORS.find((x) => x.k === c)?.hex ?? '#ffffff']))
    const o = new THREE.Object3D()
    const c = new THREE.Color()
    const margin = k.size * mm * 1.2 + height * 0.06
    for (let i = 0; i < count; i++) {
      let x = 0
      let y = 0
      for (let t = 0; t < 30; t++) {
        x = (r() - 0.5) * len
        y = (r() - 0.5) * height
        if (d(x, y) < -margin) break
      }
      // a few sink deeper in the resin, most float near the front
      o.position.set(x, y, front - (0.15 + r() * 0.9) * mm)
      o.rotation.set((r() - 0.5) * 0.9, (r() - 0.5) * 0.9, r() * Math.PI * 2)
      o.scale.setScalar(0.7 + r() * 0.6)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      m.setColorAt(i, c.set(cols[Math.floor(r() * cols.length)]))
    }
    m.count = count
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [glitter, shape, len, height, mm, front, count, k])
  return <instancedMesh key={`${glitter.kind}-${count}`} ref={ref} args={[geo, mat, count]} />
}
