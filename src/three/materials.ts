import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { CatalogItem, Finish } from '../lib/types'

const cache = new Map<string, THREE.Material>()

/** One physical material per (finish, colour) pair, shared by every bead that uses it. */
export function beadMaterial(finish: Finish | 'acrilico' | null | undefined, color: string, vertexColors = false): THREE.Material {
  const key = `${finish}|${color}|${vertexColors}`
  const hit = cache.get(key)
  if (hit) return hit
  const c = new THREE.Color(vertexColors ? '#ffffff' : color)
  const base: THREE.MeshPhysicalMaterialParameters = { color: c, vertexColors }
  let m: THREE.MeshPhysicalMaterial
  switch (finish) {
    case 'nacarada':
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.35, iridescence: 0.35, iridescenceIOR: 1.5 })
      break
    case 'perla':
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 1, sheenColor: new THREE.Color('#fff1dc'), sheenRoughness: 0.3, iridescence: 0.7, iridescenceIOR: 1.45, iridescenceThicknessRange: [250, 650] })
      break
    case 'tornasolada':
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.12, metalness: 0.25, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [180, 820] })
      break
    case 'metal':
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.16, metalness: 1, clearcoat: 0.6 })
      break
    case 'metalizada':
      // clear glass shell over a metallic core
      m = new THREE.MeshPhysicalMaterial({ ...base, color: c.clone().lerp(new THREE.Color('#ffffff'), 0.6), roughness: 0.04, metalness: 0, transmission: 1, thickness: 0.35, ior: 1.52, clearcoat: 1, attenuationColor: c, attenuationDistance: 1.2 })
      break
    case 'translucida':
      // amber-like glass: light passes through and picks up the colour
      m = new THREE.MeshPhysicalMaterial({ ...base, color: c.clone().lerp(new THREE.Color('#ffffff'), 0.35), roughness: 0.06, transmission: 1, thickness: 0.6, ior: 1.5, clearcoat: 1, clearcoatRoughness: 0.03, attenuationColor: c, attenuationDistance: 0.35, specularIntensity: 1 })
      break
    case 'acrilico':
      // the slider charms: thick glossy resin
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.5, specularIntensity: 0.9, sheen: 0.25, sheenColor: c.clone().offsetHSL(0, 0, 0.25) })
      break
    case 'mate':
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.85, sheen: 0.4, sheenColor: c.clone().offsetHSL(0, 0, 0.2) })
      break
    case 'mora':
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 })
      break
    case 'plastica':
    default:
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, specularIntensity: 0.8 })
  }
  cache.set(key, m)
  return m
}

/** inner metallic core used by "interior metalizado" beads */
export function metalCore(color: string) {
  return beadMaterial('metal', color)
}

const geoCache = new Map<string, THREE.BufferGeometry>()

/** Paints a geometry in two colours with soft stripes (multicolour pieces). */
function paintTwoTone(geo: THREE.BufferGeometry, a: string, b: string, axis: 'y' | 'angle' = 'angle') {
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const ca = new THREE.Color(a)
  const cb = new THREE.Color(b)
  const tmp = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const t = axis === 'y' ? (Math.sin(y * 18) + 1) / 2 : (Math.sin(Math.atan2(z, x) * 3 + y * 6) + 1) / 2
    tmp.copy(ca).lerp(cb, t > 0.5 ? 1 : 0)
    colors.set([tmp.r, tmp.g, tmp.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

export function sphereGeo(color2?: string | null, color?: string) {
  const key = `sphere|${color}|${color2}`
  if (!geoCache.has(key)) {
    const g = new THREE.SphereGeometry(0.5, 40, 28)
    geoCache.set(key, color2 && color ? paintTwoTone(g, color, color2) : g)
  }
  return geoCache.get(key)!
}

/** blackberry bead: a ball covered in little bumps */
export function moraGeo() {
  if (!geoCache.has('mora')) {
    const ico = new THREE.IcosahedronGeometry(0.36, 1)
    const p = ico.attributes.position
    const seen = new Set<string>()
    const parts: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.4, 16, 12)]
    for (let i = 0; i < p.count; i++) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i))
      const k = v.toArray().map((n) => n.toFixed(3)).join(',')
      if (seen.has(k)) continue
      seen.add(k)
      const s = new THREE.SphereGeometry(0.13, 10, 8)
      s.translate(v.x, v.y, v.z)
      parts.push(s)
    }
    geoCache.set('mora', mergeGeometries(parts.map((g) => g.toNonIndexed()))!)
  }
  return geoCache.get('mora')!
}

/** spacer ("pase"): a chunky rounded disc */
export function paseGeo(color2?: string | null, color?: string) {
  const key = `pase|${color}|${color2}`
  if (!geoCache.has(key)) {
    const g = new THREE.TorusGeometry(0.3, 0.2, 18, 36)
    geoCache.set(key, color2 && color ? paintTwoTone(g, color, color2) : g)
  }
  return geoCache.get(key)!
}

export function starShape(r = 0.34, inner = 0.15, points = 5) {
  const s = new THREE.Shape()
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2
    const rr = i % 2 === 0 ? r : inner
    const x = Math.cos(a) * rr
    const y = Math.sin(a) * rr
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  s.closePath()
  return s
}

export function heartShape(k = 0.034) {
  const s = new THREE.Shape()
  s.moveTo(0, -5 * k)
  s.bezierCurveTo(-1 * k, -4 * k, -9 * k, 0, -8 * k, 4.5 * k)
  s.bezierCurveTo(-7 * k, 9 * k, -1 * k, 9 * k, 0, 5 * k)
  s.bezierCurveTo(1 * k, 9 * k, 7 * k, 9 * k, 8 * k, 4.5 * k)
  s.bezierCurveTo(9 * k, 0, 1 * k, -4 * k, 0, -5 * k)
  return s
}

export function flowerShape(r = 0.33, petals = 6) {
  const s = new THREE.Shape()
  const steps = 160
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    const rr = r * (0.62 + 0.38 * Math.abs(Math.cos((a * petals) / 2)))
    const x = Math.cos(a) * rr
    const y = Math.sin(a) * rr
    if (i === 0) s.moveTo(x, y)
    else s.lineTo(x, y)
  }
  return s
}

export function pawShapes(): THREE.Shape[] {
  const circle = (x: number, y: number, r: number) => {
    const s = new THREE.Shape()
    s.absarc(x, y, r, 0, Math.PI * 2, false)
    return s
  }
  return [circle(0, -0.08, 0.15), circle(-0.17, 0.1, 0.07), circle(-0.06, 0.19, 0.07), circle(0.06, 0.19, 0.07), circle(0.17, 0.1, 0.07)]
}

export function motifGeo(shape: CatalogItem['shape']) {
  const key = `motif|${shape}`
  if (!geoCache.has(key)) {
    const shapes = shape === 'corazon' ? [heartShape()] : shape === 'flor' ? [flowerShape()] : shape === 'variado' || shape === 'huella' ? pawShapes() : [starShape()]
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 8, curveSegments: 32 })
    g.center()
    geoCache.set(key, g)
  }
  return geoCache.get(key)!
}

let fiber: THREE.CanvasTexture | null = null
/** fine diagonal weave of a nylon paracord sheath, used as a bump map */
function fiberTexture() {
  if (fiber || typeof document === 'undefined') return fiber
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#808080'
  g.fillRect(0, 0, 128, 128)
  for (let i = -128; i < 256; i += 8) {
    for (const [dir, shade] of [[1, '#d0d0d0'], [-1, '#404040']] as const) {
      g.strokeStyle = shade
      g.lineWidth = 3
      g.beginPath()
      g.moveTo(i, 0)
      g.lineTo(i + dir * 128, 128)
      g.stroke()
    }
  }
  fiber = new THREE.CanvasTexture(c)
  fiber.wrapS = fiber.wrapT = THREE.RepeatWrapping
  fiber.repeat.set(14, 2)
  return fiber
}

/** paracord: matte woven nylon with a soft sheen */
export function cordMaterial(color: string, core = false): THREE.Material {
  const key = `cord|${color}|${core}`
  const hit = cache.get(key)
  if (hit) return hit
  const c = new THREE.Color(color)
  const tex = fiberTexture()
  const m = new THREE.MeshPhysicalMaterial({
    color: core ? c.clone().multiplyScalar(0.32) : c,
    roughness: 0.62,
    sheen: 1,
    sheenRoughness: 0.45,
    sheenColor: c.clone().lerp(new THREE.Color('#ffffff'), 0.35),
    bumpMap: tex ?? undefined,
    bumpScale: 0.6,
  })
  cache.set(key, m)
  return m
}
