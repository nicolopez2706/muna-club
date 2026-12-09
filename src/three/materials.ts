import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { CatalogItem, Finish } from '../lib/types'

const cache = new Map<string, THREE.Material>()

/** One physical material per (finish, colour) pair, shared by every bead that uses it. */
export function beadMaterial(finish: Finish | 'acrilico' | 'resina' | null | undefined, color: string, vertexColors = false): THREE.Material {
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
      // clear coloured plastic with a rainbow (AB) coating
      m = new THREE.MeshPhysicalMaterial({ ...base, color: c.clone().lerp(new THREE.Color('#ffffff'), 0.25), roughness: 0.05, transmission: 0.92, thickness: 0.5, ior: 1.5, attenuationColor: c, attenuationDistance: 0.5, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [200, 800], specularIntensity: 1 })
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
    case 'resina':
      // poured resin tag: deep glossy colour with a little light passing through
      m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.02, transmission: 0.35, thickness: 0.4, ior: 1.55, attenuationColor: c, attenuationDistance: 0.25, specularIntensity: 1 })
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

/** round bead with a real hole along y, so the cord visibly goes through it */
export function holedBeadGeo(color2?: string | null, color?: string) {
  const key = `holed|${color}|${color2}`
  if (!geoCache.has(key)) {
    const R = 0.5
    const b = 0.18 // hole radius
    const y0 = Math.sqrt(R * R - (b + 0.05) ** 2)
    const t0 = Math.asin(y0 / R)
    const prof: THREE.Vector2[] = []
    for (let i = 0; i <= 32; i++) {
      const t = -t0 + (i / 32) * t0 * 2
      prof.push(new THREE.Vector2(Math.cos(t) * R, Math.sin(t) * R))
    }
    // soft rim, then the bore back down
    prof.push(new THREE.Vector2(b + 0.02, y0 + 0.01), new THREE.Vector2(b, y0 - 0.03), new THREE.Vector2(b, -y0 + 0.03), new THREE.Vector2(b + 0.02, -y0 - 0.01), prof[0].clone())
    const g = new THREE.LatheGeometry(prof, 40)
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

/** Tag outline (bone, round or flower), traced from a 2D distance function, extruded and bevelled. Sizes in ring units. */
/** signed distance to the outline of the dije (negative = inside), in the tag's own plane */
export function tagSdf(shape: 'hueso' | 'circulo' | 'flor', len: number, height: number): (x: number, y: number) => number {
  if (shape === 'hueso') {
    const r = height * 0.36
    const shaft = height * 0.25
    const cx = len / 2 - r
    const cy = height / 2 - r
    return (x, y) => {
      let m = Math.max(Math.abs(x) - cx, Math.abs(y) - shaft)
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) m = Math.min(m, Math.hypot(x - sx * cx, y - sy * cy) - r)
      return m
    }
  }
  if (shape === 'flor') {
    const R = height / 2
    return (x, y) => {
      const a = Math.atan2(y, x) + Math.PI / 2
      return Math.hypot(x, y) - R * (0.72 + 0.28 * Math.abs(Math.cos((a * 6) / 2)))
    }
  }
  return (x, y) => Math.hypot(x, y) - height / 2
}

export function tagGeo(shape: 'hueso' | 'circulo' | 'flor', len: number, height: number) {
  const key = `tag|${shape}|${len.toFixed(4)}|${height.toFixed(4)}`
  if (!geoCache.has(key)) {
    const d = tagSdf(shape, len, height)
    const shapeObj = new THREE.Shape()
    const N = 240
    const far = Math.max(len, height)
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2
      const dx = Math.cos(a)
      const dy = Math.sin(a)
      let t = 0
      while (t < far && d(dx * t, dy * t) < 0) t += far / 500
      if (i === 0) shapeObj.moveTo(dx * t, dy * t)
      else shapeObj.lineTo(dx * t, dy * t)
    }
    const g = new THREE.ExtrudeGeometry(shapeObj, { depth: height * 0.1, bevelEnabled: true, bevelThickness: height * 0.08, bevelSize: height * 0.06, bevelSegments: 6, curveSegments: 4 })
    g.center()
    geoCache.set(key, g)
  }
  return geoCache.get(key)!
}

const paperCache = new Map<string, THREE.Material>()
/** the owner's phone printed on a slip of paper, sealed in the back of the tag */
export function paperMaterial(phone: string): THREE.Material {
  const hit = paperCache.get(phone)
  if (hit) return hit
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 192
  const g = c.getContext('2d')!
  g.fillStyle = '#fbf8f1'
  g.beginPath()
  g.roundRect(4, 4, 504, 184, 26)
  g.fill()
  g.fillStyle = '#2b1838'
  g.textAlign = 'center'
  g.font = '700 38px Manrope, system-ui, sans-serif'
  g.fillText('Si me encontrás, llamá a', 256, 70)
  g.font = '800 56px Manrope, system-ui, sans-serif'
  g.fillText(phone, 256, 142)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })
  paperCache.set(phone, m)
  return m
}

const letterCache = new Map<string, THREE.Material[]>()
/** white letter bead: plain sides, the letter printed on the front face */
export function letterMaterial(ch: string): THREE.Material[] {
  const hit = letterCache.get(ch)
  if (hit) return hit
  const white = beadMaterial('plastica', '#fbf7f2')
  let face: THREE.Material = white
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const g = c.getContext('2d')!
    g.fillStyle = '#fbf7f2'
    g.fillRect(0, 0, 128, 128)
    g.fillStyle = '#e0457b'
    g.font = '900 84px "DynaPuff", "Arial Rounded MT Bold", system-ui, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(ch, 64, 70)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 4
    // the cylinder cap maps the image sideways: turn it so letters read upright
    tex.center.set(0.5, 0.5)
    tex.rotation = Math.PI / 2
    face = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 })
  }
  const mats = [white, face, white]
  letterCache.set(ch, mats)
  return mats
}
