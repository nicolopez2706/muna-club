/**
 * Turns a PetSpec into meshes: body (torso, legs, neck), head, two ears and tail, each with
 * per-vertex coat colour and fur length, plus landmarks for eyes, nose and the collar.
 */
import * as THREE from 'three'
import { chain, clipBelow, cone, displace, ellipsoid, fbm, flatten, mesh, noise3, surfacePoint, union, type Prim, type V3 } from './sdf'
import type { PetSpec } from './specs'

export interface Part {
  geo: THREE.BufferGeometry
  pos: V3
}
export interface BuiltPet {
  body: Part
  head: Part
  ears: Part[]
  earAxis: V3[]
  tail: Part
  eyes: { pos: V3; n: V3; r: number }[]
  nose: { pos: V3; n: V3; r: number }
  mouth: { pos: V3; w: number }
  collar: { pos: V3; quat: [number, number, number, number]; r: number }
  height: number
  length: number
  center: V3
  furLen: number
}

let maxFur = 99
type Painter = (p: V3, n: V3) => [THREE.Color, number]

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1))
const sstep = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)))
  return t * t * (3 - 2 * t)
}

function finish(shape: Prim, cell: number, paint: Painter, origin: V3 = [0, 0, 0], aoStep = 0.02): THREE.BufferGeometry {
  const g = mesh(shape, cell)
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const nrm = g.getAttribute('normal') as THREE.BufferAttribute
  const col = new Float32Array(pos.count * 3)
  const fur = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const p: V3 = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const n: V3 = [nrm.getX(i), nrm.getY(i), nrm.getZ(i)]
    const [c, f] = paint(p, n)
    // ambient occlusion straight from the distance field: creases, armpits and under the belly get darker
    let occ = 0
    for (let k = 1; k <= 5; k++) {
      const dd = k * aoStep
      occ += (dd - shape.d(p[0] + n[0] * dd, p[1] + n[1] * dd, p[2] + n[2] * dd)) / Math.pow(2, k)
    }
    const ao = Math.min(1, Math.max(0.5, 1 - occ * (3.2 / aoStep) * 0.32))
    // tiny natural variation so the coat never looks flat
    const v = (0.93 + 0.14 * fbm(p[0] * 9, p[1] * 9, p[2] * 9)) * ao
    col[i * 3] = c.r * v
    col[i * 3 + 1] = c.g * v
    col[i * 3 + 2] = c.b * v
    fur[i] = Math.min(f, maxFur)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1))
  if (origin[0] || origin[1] || origin[2]) g.translate(-origin[0], -origin[1], -origin[2])
  g.computeBoundingSphere()
  return g
}

export function buildPet(s: PetSpec, quality = 1): BuiltPet {
  const isCat = s.species === 'gato'
  const cell = 0.0125 / quality
  const { D, W, legLen, legT } = s
  const L = s.L * (isCat ? 0.95 : 0.86)
  const tilt = Math.max(0.3, s.tilt - 0.12)
  const h = legLen + D
  const fur = s.fur
  maxFur = 0.055 / Math.max(fur.len, 1e-3)
  const C = {
    a: new THREE.Color(s.coat.a),
    b: new THREE.Color(s.coat.b),
    c: new THREE.Color(s.coat.c),
    white: new THREE.Color('#f3eee6'),
    skin: new THREE.Color(isCat ? '#d99a9a' : '#c88f86'),
    rim: new THREE.Color('#17110e'),
    nose: new THREE.Color(s.coat.nose),
  }
  const jitter = (p: V3, amt = 0.025): V3 => [p[0] + (noise3(p[0] * 30, p[1] * 30, p[2] * 30) - 0.5) * amt, p[1] + (noise3(p[1] * 30 + 7, p[2] * 30, p[0] * 30) - 0.5) * amt, p[2]]

  // ---------- body ----------
  const rumpY = h + D * 0.06 - s.slope * D * 0.35
  const neckBase: V3 = [0, h + D * 0.42, L * 0.74]
  const neckDir: V3 = [0, Math.cos(tilt), Math.sin(tilt)]
  const neckTop = add(neckBase, mul(neckDir, s.neckLen))
  const body: Prim[] = [
    ellipsoid([0, h, L * 0.42], [W, D, L * 0.62]),
    ellipsoid([0, rumpY, -L * 0.52], [W * 0.92 * s.rump, D * 0.84 * s.rump, L * 0.52]),
    ellipsoid([0, h + D * 0.22 * s.tuck, -L * 0.1], [W * 0.86, D * (1 - 0.55 * s.tuck), L * 0.5]),
    // sternum: the deep front of the chest
    ellipsoid([0, h - D * 0.2, L * 0.55], [W * 0.74, D * 0.72, L * 0.36]),
    ellipsoid([0, h - D * 0.02, L * 0.82], [W * 0.62, D * 0.55, L * 0.24]), // point of chest
    // shoulders and withers
    ellipsoid([0, h + D * 0.45, L * 0.5], [W * 0.8, D * 0.5, L * 0.3]),
    // neck
    cone(neckBase, neckTop, s.neckT * 1.35, s.neckT),
    cone(add(neckBase, [0, -D * 0.25, L * 0.05]), add(neckBase, mul(neckDir, s.neckLen * 0.5)), s.neckT * 1.2, s.neckT * 1.05),
  ]
  for (const sx of [-1, 1]) {
    const x = sx * W * 0.58
    // front leg: shoulder → elbow → wrist → paw
    const fl = [
      [x, h + D * 0.15, L * 0.66],
      [x, h - D * 0.9, L * 0.44],
      [x * 0.95, legLen * 0.15, L * 0.5],
      [x * 0.95, legT * 0.45, L * 0.55],
    ] as V3[]
    body.push(...chain(fl, [legT * 1.5, legT * 0.95, legT * 0.68, legT * 0.7]))
    body.push(ellipsoid([x * 0.95, legT * 0.5, L * 0.55 + legT * 0.45], [legT * (isCat ? 0.8 : 0.9), legT * 0.52, legT * (isCat ? 1.0 : 1.12)]))
    body.push(ellipsoid([x, h - D * 0.15, L * 0.58], [W * 0.34, D * 0.6, L * 0.2])) // upper arm muscle
    // hind leg: thigh → stifle → hock → paw
    const hx = sx * W * 0.6
    body.push(ellipsoid([hx * 0.9, rumpY - D * 0.2, -L * 0.66], [W * 0.38, D * 0.75, L * 0.3]))
    body.push(cone([hx * 0.92, rumpY - D * 0.5, -L * 0.72], [hx, legLen * 0.6, -L * 0.56], legT * 1.5, legT * 1.05)) // thigh
    const hl = [
      [hx * 0.9, rumpY - D * 0.1, -L * 0.72],
      [hx, legLen * 0.58, -L * 0.5],
      [hx * 0.95, legLen * 0.27, -L * 0.98],
      [hx * 0.95, legT * 0.45, -L * 0.88],
    ] as V3[]
    body.push(...chain(hl, [legT * 1.5, legT * 0.85, legT * 0.62, legT * 0.66]))
    body.push(ellipsoid([hx * 0.95, legT * 0.5, -L * 0.88 + legT * 0.45], [legT * (isCat ? 0.78 : 0.86), legT * 0.5, legT * (isCat ? 0.95 : 1.08)]))
  }
  // toes: four little pads on the front of every paw
  for (const [px, pz] of [[W * 0.58 * 0.95, L * 0.55 + legT * 0.45], [-W * 0.58 * 0.95, L * 0.55 + legT * 0.45], [W * 0.6 * 0.95, -L * 0.88 + legT * 0.45], [-W * 0.6 * 0.95, -L * 0.88 + legT * 0.45]])
    for (let t = 0; t < 4; t++) {
      const a = (t - 1.5) * 0.42
      body.push(ellipsoid([px + Math.sin(a) * legT * 0.62, legT * 0.3, pz + Math.cos(a) * legT * 0.72], [legT * 0.3, legT * 0.3, legT * 0.36]))
    }
  let bodyShape = clipBelow(union(body, D * 0.35), 0.004, 0.01)
  const bareBody = bodyShape
  if (fur.skirt > 0) {
    // long coat falling from the back, parted along the spine, combed into strands
    const hem = Math.max(legT * 1.5, legLen * (1 - fur.skirt * 0.85))
    const top = h + D * 0.98
    const ry = (top - hem) * 0.62
    const coat = clipBelow(ellipsoid([0, top - ry, -L * 0.08], [W * 1.4, ry, L * 1.1]), hem, 0.03)
    const combed = displace(coat, (x, y, z) => 0.004 * Math.sin(Math.atan2(x, z) * 70 + fbm(x * 20, y * 6, z * 20) * 6) + (fbm(x * 12, y * 4, z * 12) - 0.5) * 0.02)
    bodyShape = union([bodyShape, combed], 0.05)
  }
  if (fur.curl > 0) {
    const base = bodyShape
    bodyShape = displace(base, (x, y, z) => -fur.curl * 0.012 * (fbm(x * 38, y * 38, z * 38) - 0.35))
  }

  const neckMid = add(neckBase, mul(neckDir, s.neckLen * 0.55))
  const paintBody: Painter = (p0, n) => {
    const p = jitter(p0)
    const [x, y, z] = p
    const leg = y < legLen * 0.95 && Math.abs(z) > L * 0.25
    const lower = y < legLen * 0.45
    const paw = y < legLen * 0.16
    const under = n[1] < -0.3 && y < h - D * 0.35 && !leg
    const chest = z > L * 0.75 && y < h + D * 0.45 && y > legLen * 0.85 && n[2] > 0.15
    const onNeck = y > h + D * 0.45 && z > L * 0.62
    const throat = onNeck && n[2] > 0.1 && n[1] < 0.45
    const back = n[1] > 0.25 && y > h + D * 0.15 && z < L * 0.62 && z > -L * 1.0
    const sideTop = y > h - D * 0.05 && !leg
    let c = C.a
    switch (s.coat.pattern) {
      case 'blackTan':
        if ((lower && leg) || (chest && y < h) || under) c = C.b
        break
      case 'saddle':
        c = back || (onNeck && n[1] > 0.2) ? C.a : C.b
        if (back && y < h + D * 0.3 && n[1] < 0.5) c = noise3(x * 20, y * 20, z * 20) > 0.5 ? C.a : C.b
        break
      case 'tricolor':
        c = back ? C.a : C.b
        if (lower || under || chest || throat || paw) c = C.c
        break
      case 'tuxedo':
        if (lower || under || chest || onNeck) c = C.c
        if (onNeck && n[1] > 0.4 && z < neckMid[2] - 0.02) c = C.a
        break
      case 'husky':
        c = n[1] < -0.05 || leg || chest || throat ? C.c : C.a
        break
      case 'boston':
        if (chest || throat || (paw && z > 0)) c = C.c
        break
      case 'urajiro':
        if (under || chest || throat || (leg && n[0] * Math.sign(x) < -0.3)) c = C.c
        break
      case 'pied': {
        const blob = fbm(x * 5 + 3, y * 5, z * 5)
        c = blob > 0.56 && sideTop ? C.b : C.a
        break
      }
      case 'yorkie':
        c = leg || chest || onNeck ? C.b : C.a
        break
      case 'shihtzu':
        c = C.a
        break
      case 'schnauzer':
        c = lower || under || chest ? C.b : C.a
        break
      case 'colorpoint':
        c = C.a.clone().lerp(C.b, sstep(legLen * 0.6, legLen * 0.15, y) * 0.95)
        break
      case 'tabby': {
        const stripe = Math.sin(z * 34 + Math.atan2(y - h, x) * 1.5 + fbm(x * 8, y * 8, z * 8) * 5)
        const ring = Math.sin(y * 48 + fbm(x * 9, y * 9, z * 9) * 3)
        const s0 = leg ? ring : stripe
        c = s0 > 0.35 ? C.a.clone().lerp(C.b, 0.75) : C.a
        if (n[1] > 0.6 && y > h + D * 0.4 && Math.abs(x) < W * 0.25) c = C.a.clone().lerp(C.b, 0.85)
        break
      }
    }
    if (s.coat.lightBelly && c === C.a && !leg) {
      const w = sstep(-0.05, -0.6, n[1]) * sstep(h + D * 0.1, h - D * 0.6, y) + (chest ? sstep(h + D * 0.2, h - D * 0.3, y) : 0)
      if (w > 0) c = C.a.clone().lerp(C.a.clone().lerp(C.white, 0.55).multiplyScalar(1.15), s.coat.lightBelly * Math.min(1, w))
    }
    if (s.coat.whiteChest && (chest || throat || under)) c = C.white
    if (s.coat.whiteFeet && paw) c = C.white
    if (!isCat && n[1] > 0.3 && y > h) c = c.clone().multiplyScalar(1 - 0.18 * sstep(0.3, 0.9, n[1]))
    // fur length per region
    let f = 1
    if (paw) f = 0.45
    else if (lower) f = 0.6
    else if (leg) f = 0.8 + (n[2] * Math.sign(z) < -0.2 ? fur.feather * 1.2 : 0)
    if (under) f += fur.feather * 1.2
    if (onNeck || chest) f += fur.ruff * 1.4
    if (fur.skirt && !leg) f += fur.skirt * 0.4
    return [c, f]
  }
  const bodyGeo = finish(bodyShape, cell, paintBody)

  // ---------- head (local: origin at the top of the neck, facing +z) ----------
  const hs = s.head
  const snoutZ = hs * 0.78
  const snoutEnd: V3 = [0, hs * 0.08 - s.drop - (isCat ? 0 : s.snout * 0.12), snoutZ + s.snout + s.snoutW * 0.3]
  const skullC: V3 = [0, hs * 0.38, hs * 0.32]
  const headPrims: Prim[] = [
    ellipsoid(skullC, [hs * s.skullW, hs * s.skullH, hs * 0.95]),
    ellipsoid([0, hs * (0.55 + s.dome * 0.2), hs * 0.38], [hs * s.skullW * 0.8, hs * (0.55 + s.dome * 0.25), hs * 0.75]),
    // cheeks
    ellipsoid([hs * 0.42 * s.skullW, hs * 0.12, hs * 0.55], [hs * 0.42, hs * 0.42, hs * 0.48]),
    ellipsoid([-hs * 0.42 * s.skullW, hs * 0.12, hs * 0.55], [hs * 0.42, hs * 0.42, hs * 0.48]),
    // muzzle and lower jaw
    cone([0, hs * 0.18, snoutZ - hs * 0.1], [0, snoutEnd[1] + s.snoutW * 0.1, snoutEnd[2] - s.snoutW * 0.35], s.snoutW * 1.12, s.snoutW * 0.86),
    cone([0, -hs * 0.05, snoutZ - hs * 0.15], [0, snoutEnd[1] - s.snoutW * 0.55, snoutEnd[2] - s.snoutW * 0.6], s.snoutW * 0.75, s.snoutW * 0.45),
    // a little stub of neck so the seam never shows when the head turns
    cone([0, hs * 0.1, 0], mul(neckDir, -s.neckLen * 0.45), s.neckT * 1.02, s.neckT * 1.08),
  ]
  for (const sx of [-1, 1]) {
    headPrims.push(ellipsoid([sx * hs * 0.36, hs * 0.58, hs * 0.72], [hs * 0.26, hs * 0.16 * (0.6 + s.brow), hs * 0.26])) // brow
    if (s.jowl > 0) headPrims.push(ellipsoid([sx * s.snoutW * 0.62, snoutEnd[1] - s.snoutW * (0.35 + 0.25 * s.jowl), snoutZ + s.snout * 0.45], [s.snoutW * 0.5, s.snoutW * (0.45 + 0.45 * s.jowl), Math.max(s.snout * 0.55, s.snoutW * 0.6)]))
    if (isCat) headPrims.push(ellipsoid([sx * s.snoutW * 0.5, snoutEnd[1] - s.snoutW * 0.15, snoutEnd[2] - s.snoutW * 0.45], [s.snoutW * 0.62, s.snoutW * 0.55, s.snoutW * 0.55])) // whisker pads
  }
  if (fur.beard > 0) {
    headPrims.push(ellipsoid([0, snoutEnd[1] - s.snoutW * 0.8, snoutEnd[2] - s.snoutW * 0.9 - s.snout * 0.2], [s.snoutW * 1.2, s.snoutW * (0.6 + fur.beard * 0.9), s.snout * 0.5 + s.snoutW * 0.5]))
    for (const sx of [-1, 1]) headPrims.push(ellipsoid([sx * s.snoutW * 0.85, snoutEnd[1] - s.snoutW * 0.3, snoutEnd[2] - s.snoutW * 0.7], [s.snoutW * 0.6, s.snoutW * (0.5 + fur.beard * 0.6), s.snoutW * 0.8]))
  }
  if (fur.topknot > 0) headPrims.push(ellipsoid([0, hs * (1 + fur.topknot * 0.15), hs * 0.3], [hs * 0.65, hs * 0.45 * (0.6 + fur.topknot * 0.6), hs * 0.7]))
  let headShape = union(headPrims, hs * 0.22)
  if (s.wrinkles > 0) {
    const base = headShape
    headShape = displace(base, (x, y, z) => (y > hs * 0.3 && z > hs * 0.4 ? s.wrinkles * 0.003 * Math.sin(y * 260 + Math.sin(x * 40) * 2) : 0) + (z > snoutZ - hs * 0.2 && y < hs * 0.4 ? s.wrinkles * 0.0025 * Math.sin(Math.atan2(y - snoutEnd[1], Math.abs(x)) * 9) : 0), 0.005)
  }
  if (fur.curl > 0) {
    const base = headShape
    headShape = displace(base, (x, y, z) => (z < snoutZ ? -fur.curl * 0.01 * (fbm(x * 40, y * 40, z * 40) - 0.35) : 0))
  }

  // eyes sit in front of the skull, under the brow
  const eyeR = hs * (isCat ? 0.15 : 0.11) * s.eye
  const eyes = [-1, 1].map((sx) => {
    const from: V3 = [sx * hs * 0.3, hs * (isCat ? 0.4 : 0.42), hs * 0.32]
    const dir: V3 = norm([sx * (isCat ? 0.32 : 0.42), 0.04, 1])
    const surf = surfacePoint(headShape, from, dir, hs * 2)
    return { pos: add(surf, mul(dir, -eyeR * 0.5)), n: dir, r: eyeR }
  })
  const noseTip = surfacePoint(headShape, [0, snoutEnd[1] + s.snoutW * 0.15, snoutZ], [0, 0.12, 1], hs * 3)
  const noseR = s.snoutW * (isCat ? 0.3 : 0.4)
  const nose = { pos: add(noseTip, [0, 0, -noseR * 0.35]), n: [0, 0.15, 1] as V3, r: noseR }
  const mouth = { pos: [0, noseTip[1] - s.snoutW * 0.75, noseTip[2] - s.snoutW * 0.45] as V3, w: s.snoutW }

  const paintHead: Painter = (p0, n) => {
    const p = jitter(p0, 0.015)
    const [x, y, z] = p
    const muzzle = z > snoutZ - hs * 0.05 && y < hs * 0.42
    const muzzleLow = muzzle && y < snoutEnd[1]
    const cheek = Math.abs(x) > hs * 0.3 && y < hs * 0.25 && z > hs * 0.25
    const blaze = Math.abs(x) < hs * 0.1 + Math.max(0, z - hs * 0.6) * 0.4 && y > hs * 0.15 && z > hs * 0.45 && n[2] > -0.1
    const brow = eyes.some((e) => Math.hypot(x - e.pos[0], y - (e.pos[1] + eyeR * 1.9), z - e.pos[2]) < eyeR * 0.95)
    const chin = y < -hs * 0.05 && z > hs * 0.2
    const top = n[1] > 0.45 && y > hs * 0.4
    let c = C.a
    switch (s.coat.pattern) {
      case 'blackTan':
        if (muzzleLow || brow || cheek) c = C.b
        break
      case 'saddle':
        c = muzzle || (top && z < hs * 0.6) ? C.a : C.b
        if (muzzle && y < snoutEnd[1] - s.snoutW * 0.3) c = C.b.clone().lerp(C.a, 0.5)
        break
      case 'tricolor':
        c = muzzle || blaze || chin ? C.c : C.b
        break
      case 'tuxedo':
      case 'boston':
        if (blaze || muzzle || chin) c = C.c
        break
      case 'husky':
        c = top && !blaze && z < hs * 0.75 ? C.a : C.c
        if (Math.abs(x) > hs * 0.45 && y > hs * 0.2 && z < hs * 0.5) c = C.a
        break
      case 'mask':
        if (muzzle || eyes.some((e) => Math.hypot(x - e.pos[0], y - e.pos[1], z - e.pos[2]) < eyeR * 2.1)) c = C.b
        break
      case 'urajiro':
        if (cheek || muzzleLow || chin || (muzzle && n[0] * Math.sign(x) > 0.3)) c = C.c
        break
      case 'pied':
        c = Math.abs(x) > hs * 0.2 && y > hs * 0.2 && !muzzle ? C.b : C.a
        break
      case 'yorkie':
        c = top && z < hs * 0.4 ? C.a.clone().lerp(C.b, 0.4) : C.b
        break
      case 'shihtzu':
        c = (Math.abs(x) > hs * 0.15 && y > hs * 0.05 && !muzzleLow) || (z < hs * 0.2) ? C.b : C.a
        if (muzzle && y > snoutEnd[1]) c = C.a.clone().lerp(C.b, 0.35)
        break
      case 'schnauzer':
        c = muzzle || brow || chin ? C.b : C.a
        break
      case 'colorpoint':
        c = C.a.clone().lerp(C.b, sstep(hs * 0.45, hs * 0.85, z + (y < hs * 0.4 ? hs * 0.1 : -hs * 0.2)))
        break
      case 'tabby': {
        if (top && z < hs * 0.75) c = Math.sin(x * 260 + fbm(x * 20, y * 20, z * 20) * 2) > 0.2 ? C.a.clone().lerp(C.b, 0.75) : C.a
        if (cheek && Math.sin(y * 200 + z * 60) > 0.6) c = C.a.clone().lerp(C.b, 0.7)
        if (muzzleLow || chin) c = C.a.clone().lerp(C.white, 0.6)
        break
      }
    }
    if (s.coat.whiteChest && chin && s.coat.pattern !== 'tabby') c = C.white
    // eye rims, nose leather and lips have no fur
    let f = muzzle ? 0.4 + fur.beard * 1.8 : 0.6
    if (top) f = 0.7 + fur.topknot * 1.5
    if (fur.ruff && (z < hs * 0.15 || (cheek && !muzzle))) f += fur.ruff * 0.9
    if (fur.skirt && !muzzle && Math.abs(x) > hs * 0.4) f += fur.skirt
    for (const e of eyes) {
      const d = Math.hypot(p0[0] - e.pos[0], p0[1] - e.pos[1], p0[2] - e.pos[2])
      if (d < e.r * 1.35) {
        c = C.rim
        f = 0
      } else if (d < e.r * 2) f = Math.min(f, ((d - e.r * 1.35) / (e.r * 0.65)) * 0.5)
    }
    const dn = Math.hypot(p0[0] - nose.pos[0], p0[1] - nose.pos[1], p0[2] - nose.pos[2])
    if (dn < noseR * 1.15) {
      f = 0
      c = C.nose
    }
    // mouth line
    const ml = Math.abs(Math.abs(p0[1] - (mouth.pos[1] - Math.abs(p0[0]) * 0.25 + (mouth.pos[2] - p0[2]) * 0.05)))
    if (!isCat && muzzle && ml < hs * 0.012 && Math.abs(p0[0]) < s.snoutW * 1.1 && p0[2] > snoutZ && fur.beard < 0.5) {
      c = C.rim
      f = 0
    }
    return [c, f]
  }
  const headGeo = finish(headShape, cell * 0.72, paintHead)

  // ---------- ears ----------
  const e = s.ear
  const ears: Part[] = []
  const earAxis: V3[] = []
  for (const sx of [-1, 1]) {
    const at: V3 = [sx * hs * s.skullW * 0.58, hs * (0.78 + s.dome * 0.15), hs * 0.22]
    let prim: Prim
    let thin: 0 | 1 | 2 = 2
    switch (e.type) {
      case 'erect':
      case 'cat':
      case 'bat': {
        const tip = add(at, mul(norm([sx * (e.type === 'bat' ? 0.55 : 0.38), 1, e.type === 'cat' ? 0.05 : -0.08]), e.size))
        const tipR = e.type === 'bat' ? e.w * 0.55 : e.type === 'cat' ? 0.004 : 0.006
        prim = union([cone(at, tip, e.w, tipR), cone(at, add(at, mul(norm([sx * 0.5, 1, 0]), e.size * 0.45)), e.w * 1.05, e.w * 0.8)], 0.02)
        break
      }
      case 'semi': {
        const mid = add(at, mul(norm([sx * 0.4, 1, 0]), e.size * 0.62))
        const tip = add(mid, mul(norm([sx * 0.4, -0.5, 1]), e.size * 0.42))
        prim = union(chain([at, mid, tip], [e.w, e.w * 0.72, e.w * 0.35]), 0.02)
        break
      }
      case 'button': {
        const mid = add(at, mul(norm([sx * 0.7, 0.8, 0.2]), e.size * 0.5))
        const tip = add(mid, mul(norm([sx * 0.2, -0.6, 1]), e.size * 0.55))
        prim = union(chain([at, mid, tip], [e.w, e.w * 0.85, e.w * 0.5]), 0.02)
        break
      }
      case 'rose': {
        const mid = add(at, mul(norm([sx * 0.8, 0.5, -0.4]), e.size * 0.55))
        const tip = add(mid, mul(norm([sx * 0.2, -0.2, -1]), e.size * 0.5))
        prim = union(chain([at, mid, tip], [e.w, e.w * 0.8, e.w * 0.4]), 0.02)
        thin = 1
        break
      }
      case 'flop':
      case 'long': {
        const top = add(at, [sx * e.w * 0.7, e.w * 0.25, hs * 0.05])
        const mid = add(top, [sx * e.w * 0.55, -e.size * 0.5, hs * 0.05])
        const tip = add(mid, [sx * e.w * 0.1, -e.size * (e.type === 'long' ? 0.6 : 0.42), hs * 0.02])
        prim = union(chain([at, top, mid, tip], [e.w * 0.55, e.w * 0.9, e.w * (e.type === 'long' ? 1.05 : 0.85), e.w * 0.55]), 0.03)
        thin = 0
        break
      }
    }
    const center: V3 = [(prim.min[0] + prim.max[0]) / 2, (prim.min[1] + prim.max[1]) / 2, (prim.min[2] + prim.max[2]) / 2]
    let earShape = flatten(prim, thin, 3.2, center)
    if (fur.curl > 0) {
      const base = earShape
      earShape = displace(base, (x, y, z) => -fur.curl * 0.01 * (fbm(x * 40, y * 40, z * 40) - 0.35))
    }
    const pinnaUp = e.type === 'erect' || e.type === 'cat' || e.type === 'bat'
    const paintEar: Painter = (p, n) => {
      let c = C.a
      const pt = s.coat.pattern
      if (pt === 'tricolor' || pt === 'saddle' || pt === 'pied' || pt === 'shihtzu') c = pt === 'saddle' ? C.a : C.b
      if (pt === 'mask' || pt === 'colorpoint') c = C.b
      if (pt === 'husky' || pt === 'yorkie') c = pt === 'yorkie' ? C.b : C.a
      if (pt === 'schnauzer') c = C.a
      let f = pinnaUp ? 0.45 : 1 + fur.feather * 1.6 + fur.skirt * 1.2
      // inside of an upright ear: pinkish skin with a few light hairs
      if (pinnaUp && n[2] > 0.35 && Math.hypot(p[0] - at[0], p[2] - at[2]) < e.w * 0.85) {
        c = C.skin.clone().lerp(C.white, 0.25)
        f = isCat ? 0.5 : 0.15
      }
      return [c, f]
    }
    ears.push({ geo: finish(earShape, cell * 0.6, paintEar, at), pos: at })
    earAxis.push(norm([0, 0, sx]))
  }

  // ---------- tail (local: origin at the tail root) ----------
  const tailRoot: V3 = [0, rumpY + D * 0.45, -L * 1.0]
  const tl = s.tail.len * L
  const tt = s.tail.t
  const paths: Record<string, V3[]> = {
    otter: [[0, 0, 0], [0, -0.18, -0.35], [0, -0.48, -0.58], [0, -0.78, -0.66]],
    sabre: [[0, 0, 0], [0, -0.12, -0.34], [0, -0.45, -0.58], [0, -0.78, -0.62], [0, -0.95, -0.5]],
    curl: [[0, 0, 0], [0, 0.32, -0.16], [0, 0.6, 0.02], [0.08, 0.56, 0.3], [0.14, 0.36, 0.38]],
    whip: [[0, 0, 0], [0, -0.3, -0.24], [0, -0.72, -0.3], [0, -0.95, -0.16], [0, -0.98, 0.04]],
    up: [[0, 0, 0], [0, 0.35, -0.3], [0, 0.72, -0.45], [0, 0.98, -0.42]],
    stub: [[0, 0, 0], [0, 0.4, -0.85]],
    cat: [[0, 0, 0], [0, -0.22, -0.26], [0, -0.3, -0.6], [0, -0.05, -0.85], [0, 0.32, -0.92], [0, 0.55, -0.8]],
  }
  const curve = new THREE.CatmullRomCurve3(paths[s.tail.type].map((q) => new THREE.Vector3(...mul(q, tl))))
  const nSeg = s.tail.type === 'stub' ? 2 : 14
  const pts = curve.getSpacedPoints(nSeg).map((v) => [v.x, v.y, v.z] as V3)
  const radii = pts.map((_, i) => {
    const t = i / (pts.length - 1)
    return s.tail.type === 'stub' ? tt * (1.1 - t * 0.4) : tt * (1.1 - t * 0.78)
  })
  let tailShape = union([...chain(pts, radii), ellipsoid([0, 0, tt * 0.3], [tt * 1.3, tt * 1.3, tt * 1.5])], tt * 0.35)
  if (fur.curl > 0) {
    const base = tailShape
    tailShape = displace(base, (x, y, z) => -fur.curl * 0.01 * (fbm(x * 40, y * 40, z * 40) - 0.35))
  }
  const paintTail: Painter = (p, n) => {
    const t = Math.hypot(...p) / (tl || 1)
    const pt = s.coat.pattern
    let c = C.a
    if (pt === 'tricolor' || pt === 'tuxedo') c = t > 0.78 ? C.c : pt === 'tricolor' ? C.a : C.a
    if (pt === 'husky' || pt === 'urajiro') c = n[1] < -0.1 || t > 0.85 ? C.c : C.a
    if (pt === 'saddle') c = n[1] > -0.2 ? C.a : C.b
    if (pt === 'colorpoint') c = C.b
    if (pt === 'tabby') c = Math.sin(t * 30) > 0.1 ? C.a.clone().lerp(C.b, 0.75) : C.a
    if (pt === 'tabby' && t > 0.88) c = C.b
    if (pt === 'blackTan' && n[1] < -0.5 && t < 0.2) c = C.b
    if (pt === 'yorkie') c = C.a
    let f = 1 + fur.feather * (n[1] < 0 || s.tail.type === 'curl' ? 2.2 : 1) + fur.ruff * 0.8
    if (t < 0.12) f *= 0.8
    return [c, f]
  }
  const tailGeo = finish(tailShape, cell * 0.7, paintTail)

  // ---------- collar on the neck ----------
  const cPos = add(neckBase, mul(neckDir, s.neckLen * 0.5))
  const nAxis = new THREE.Vector3(...neckDir)
  const front = new THREE.Vector3(0, -1, 1).projectOnPlane(nAxis).normalize()
  const rz = nAxis.clone()
  const ry = front.clone().negate()
  const rx = new THREE.Vector3().crossVectors(ry, rz)
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rx, ry, rz))
  let surfR = 0
  for (let a = 0; a < 12; a++) {
    const dir = new THREE.Vector3(Math.cos((a / 12) * Math.PI * 2), Math.sin((a / 12) * Math.PI * 2), 0).applyQuaternion(q)
    const sp = surfacePoint(bareBody, cPos, [dir.x, dir.y, dir.z], 1)
    surfR = Math.max(surfR, Math.hypot(sp[0] - cPos[0], sp[1] - cPos[1], sp[2] - cPos[2]))
  }
  const neckR = surfR * 1.02 + Math.min(fur.len, 0.03) * (0.45 + fur.ruff * 0.6)

  const height = neckTop[1] + hs * (1.2 + s.dome * 0.2) + (e.type === 'erect' || e.type === 'cat' || e.type === 'bat' ? e.size : 0)
  const length = L * 2 + s.neckLen * Math.sin(tilt) + snoutEnd[2] + Math.max(0, -Math.min(...pts.map((p) => p[2])))
  return {
    body: { geo: bodyGeo, pos: [0, 0, 0] },
    head: { geo: headGeo, pos: neckTop },
    ears,
    earAxis,
    tail: { geo: tailGeo, pos: tailRoot },
    eyes,
    nose,
    mouth,
    collar: { pos: cPos, quat: [q.x, q.y, q.z, q.w], r: neckR },
    height,
    length,
    center: [0, height / 2, (neckTop[2] + snoutEnd[2] - L * 1.1) / 2],
    furLen: fur.len,
  }
}
