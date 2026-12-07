/**
 * Every piece modelled from the shop's own photos (Drive folder "pagina web"), in real millimetres.
 * Frame: the hole runs along +X (the cord), +Z faces out from the collar, +Y runs across the band.
 *
 *  - nacaradas, perlas, plásticas: round beads with a small hole
 *  - moras: berry beads covered in little pearly bumps
 *  - tornasoladas: clear iridescent "pony" beads (short barrel, big hole)
 *  - interior metalizado: clear coloured pony beads with a silver-lined hole
 *  - dorada / plateada 14mm: metal balls with a big hole and flat ends
 *  - pases: rocalla seed beads (or pastel tubes for the multicolour pack)
 *  - pasantes ancho: thick star / heart pony beads, the cord runs through them sideways;
 *    the flower is a petal-shaped barrel threaded through its centre
 *  - pasante infantil: pastel barrels engraved with white geometric patterns
 */
import * as THREE from 'three'
import type { CatalogItem } from '../lib/types'
import { beadMaterial, flowerShape, heartShape, moraGeo, starShape } from './materials'

export interface Part {
  geo: THREE.BufferGeometry
  mat: THREE.Material
}
export interface PieceModel {
  parts: Part[]
  /** length along the cord, mm */
  len: number
  /** biggest size, mm (used to frame thumbnails) */
  size: number
}

const geos = new Map<string, THREE.BufferGeometry>()
const once = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geos.get(key)
  if (!g) {
    g = make()
    geos.set(key, g)
  }
  return g
}

/** lathe around X from an (r, x) profile */
function latheX(prof: THREE.Vector2[], segs = 48) {
  const g = new THREE.LatheGeometry(prof, segs)
  g.rotateZ(-Math.PI / 2)
  return g
}

/** ring-like bead: rounded-rectangle cross-section between the hole and the outside (n=2 soft, n>4 squarer) */
function ringBead(R: number, hole: number, L: number, n: number) {
  const rc = (R + hole) / 2
  const a = (R - hole) / 2
  const b = L / 2
  const prof: THREE.Vector2[] = []
  const N = 64
  for (let i = 0; i <= N; i++) {
    const t = -Math.PI / 2 + (i / N) * Math.PI * 2
    const c = Math.cos(t)
    const s = Math.sin(t)
    prof.push(new THREE.Vector2(rc + a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)))
  }
  return latheX(prof)
}

/** round bead with a drilled hole */
function roundBead(R: number, hole: number, flat = 0) {
  const y0 = Math.min(Math.sqrt(R * R - (hole + 0.4) ** 2), R - flat)
  const t0 = Math.asin(y0 / R)
  const prof: THREE.Vector2[] = []
  for (let i = 0; i <= 40; i++) {
    const t = -t0 + (i / 40) * t0 * 2
    prof.push(new THREE.Vector2(Math.cos(t) * R, Math.sin(t) * R))
  }
  const top = prof[prof.length - 1]
  // flat end (metal balls) rounding into the hole, then the bore
  prof.push(new THREE.Vector2(hole + 0.35, top.y), new THREE.Vector2(hole, top.y - 0.35), new THREE.Vector2(hole, -top.y + 0.35), new THREE.Vector2(hole + 0.35, -top.y), prof[0].clone())
  return latheX(prof, 56)
}

/** thick pony-bead figure (star / heart): face outwards, the cord goes through it from side to side */
function figure(shape: 'estrella' | 'corazon', face: number, thick: number) {
  return once(`fig|${shape}|${face}|${thick}`, () => {
    const s = shape === 'corazon' ? heartShape() : starShape(0.34, 0.17)
    const bevel = 0.07
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.36 - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.05, bevelSegments: 6, curveSegments: 40 })
    g.center()
    g.computeBoundingBox()
    const bb = g.boundingBox!
    const k = face / Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y)
    g.scale(k, k, thick / (bb.max.z - bb.min.z))
    g.computeVertexNormals()
    return g
  })
}

/** flower pony bead: a petal-shaped barrel with the hole through its centre */
function flowerBead(D: number, L: number, hole: number) {
  return once(`flor|${D}|${L}|${hole}`, () => {
    const s = flowerShape(0.5, 6)
    const h = new THREE.Path()
    h.absarc(0, 0, (hole / D) * 0.5 * 2, 0, Math.PI * 2, true)
    s.holes.push(h)
    const bevel = 0.08
    const g = new THREE.ExtrudeGeometry(s, { depth: L / D - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: 0.06, bevelSegments: 5, curveSegments: 48 })
    g.center()
    g.scale(D, D, D)
    g.rotateY(Math.PI / 2) // extrusion (the hole) along X
    return g
  })
}

const texCache = new Map<string, THREE.CanvasTexture>()
/** the white engraved geometric pattern of the "infantil variado" barrels, over the bead's colour */
function engraved(color: string) {
  let t = texCache.get(color)
  if (t) return t
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = color
  g.fillRect(0, 0, 512, 256)
  g.strokeStyle = 'rgba(255,255,255,.85)'
  g.fillStyle = 'rgba(255,255,255,.85)'
  g.lineWidth = 3.5
  // the pattern repeats along the whole profile, so it covers the outside of the barrel wherever it falls in v
  for (let row = 0; row < 4; row++) {
    const y0 = row * 64 + 14
    const y1 = y0 + 36
    g.beginPath()
    g.moveTo(0, y0)
    g.lineTo(512, y0)
    g.moveTo(0, y1)
    g.lineTo(512, y1)
    g.stroke()
    for (let i = 0; i < 12; i++) {
      const x = i * (512 / 12)
      g.beginPath()
      if ((i + row) % 2) {
        g.moveTo(x + 6, y1 - 6)
        g.lineTo(x + 21, y0 + 6)
        g.lineTo(x + 36, y1 - 6)
        g.closePath()
        g.stroke()
      } else {
        g.arc(x + 21, (y0 + y1) / 2, 10, 0, Math.PI * 2)
        g.stroke()
        g.beginPath()
        g.arc(x + 21, (y0 + y1) / 2, 3, 0, Math.PI * 2)
        g.fill()
      }
    }
  }
  t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.anisotropy = 4
  texCache.set(color, t)
  return t
}

const matCache = new Map<string, THREE.Material>()
const mat = (key: string, make: () => THREE.Material) => {
  let m = matCache.get(key)
  if (!m) {
    m = make()
    matCache.set(key, m)
  }
  return m
}

/** pastel assortment used by the multicolour packs (each piece on the collar gets one) */
const PASTELS = ['#F9C6D9', '#BFE3F5', '#C9F2D6', '#FFF1A8', '#D9C8F5', '#FFD3B8', '#FFFFFF']

export function pieceModel(item: CatalogItem, variant = 0): PieceModel {
  const f = item.finish ?? 'plastica'
  if (item.category === 'pasante') {
    const plastic = beadMaterial('plastica', item.color)
    if (item.shape === 'flor') return { parts: [{ geo: flowerBead(11, 8, 2.4), mat: plastic }], len: 8, size: 11 }
    if (item.shape === 'variado' || item.shape === 'huella') {
      const m = mat(`engr|${item.color}`, () => new THREE.MeshPhysicalMaterial({ map: engraved(item.color), roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }))
      return { parts: [{ geo: once('barrel-eng', () => ringBead(4.6, 2.3, 10, 3.4)), mat: m }], len: 10, size: 10 }
    }
    const shape = item.shape === 'corazon' ? 'corazon' : 'estrella'
    return { parts: [{ geo: figure(shape, 13, 7), mat: plastic }], len: 13, size: 13 }
  }
  if (item.category === 'pase') {
    if (item.color2) {
      // multicolour pack: pastel tubes, one colour per piece
      const col = PASTELS[variant % PASTELS.length]
      return { parts: [{ geo: once('tube', () => ringBead(3, 1.1, 7, 7)), mat: beadMaterial('plastica', col) }], len: 7, size: 7 }
    }
    // rocalla seed bead
    return { parts: [{ geo: once('rocalla', () => ringBead(3.1, 1.4, 4.4, 2.8)), mat: beadMaterial(f, item.color) }], len: 4.4, size: 6.2 }
  }
  const d = item.size_mm ?? 12
  switch (f) {
    case 'mora': {
      const g = once(`mora|${d}`, () => {
        const m = moraGeo().clone()
        m.scale(d, d, d)
        return m
      })
      return { parts: [{ geo: g, mat: beadMaterial('mora', item.color) }], len: d, size: d }
    }
    case 'tornasolada':
      // clear pony bead with a rainbow sheen
      return { parts: [{ geo: once('pony', () => ringBead(4.6, 2.1, 7, 3.2)), mat: beadMaterial('tornasolada', item.color) }], len: 7, size: 9.2 }
    case 'metalizada':
      return {
        parts: [
          { geo: once('pony', () => ringBead(4.6, 2.1, 7, 3.2)), mat: beadMaterial('metalizada', item.color) },
          // silver lining of the hole
          { geo: once('pony-lining', () => ringBead(2.55, 2.12, 6.4, 6)), mat: beadMaterial('metal', '#e6e8ec') },
        ],
        len: 7,
        size: 9.2,
      }
    case 'metal':
      return { parts: [{ geo: once(`metal|${d}`, () => roundBead(d / 2, d * 0.25, d * 0.08)), mat: beadMaterial('metal', item.color) }], len: d * 0.84, size: d }
    default: {
      const geo = once(`round|${d}`, () => roundBead(d / 2, Math.max(0.9, d * 0.09)))
      // mixed packs ("tonos rosas") are soft-touch matte, each bead in one of the pack's tones
      if (item.color2) return { parts: [{ geo, mat: beadMaterial('mate', variant % 2 ? item.color2 : item.color) }], len: d, size: d }
      return { parts: [{ geo, mat: beadMaterial(f, item.color) }], len: d, size: d }
    }
  }
}

export const pieceLen = (item: CatalogItem) => pieceModel(item).len
