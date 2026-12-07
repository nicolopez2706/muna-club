/**
 * Tiny signed-distance-field toolkit + Surface Nets mesher.
 * Pets are described as smooth unions of soft primitives and turned into meshes at load time,
 * so every breed is just a set of numbers (no downloaded models).
 */
import * as THREE from 'three'

export type V3 = [number, number, number]
export type SDF = (x: number, y: number, z: number) => number

export interface Prim {
  d: SDF
  min: V3
  max: V3
}

export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}

export function ellipsoid(c: V3, r: V3): Prim {
  return {
    d: (x, y, z) => {
      const px = (x - c[0]) / r[0]
      const py = (y - c[1]) / r[1]
      const pz = (z - c[2]) / r[2]
      const k0 = Math.hypot(px, py, pz)
      const k1 = Math.hypot(px / r[0], py / r[1], pz / r[2])
      return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1
    },
    min: [c[0] - r[0], c[1] - r[1], c[2] - r[2]],
    max: [c[0] + r[0], c[1] + r[1], c[2] + r[2]],
  }
}

/** capsule whose radius goes from r1 at a to r2 at b */
export function cone(a: V3, b: V3, r1: number, r2: number): Prim {
  const bx = b[0] - a[0]
  const by = b[1] - a[1]
  const bz = b[2] - a[2]
  const bb = bx * bx + by * by + bz * bz || 1e-9
  const R = Math.max(r1, r2)
  return {
    d: (x, y, z) => {
      const px = x - a[0]
      const py = y - a[1]
      const pz = z - a[2]
      const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / bb))
      return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (r1 + (r2 - r1) * t)
    },
    min: [Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R],
    max: [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R],
  }
}

/** a chain of cones through points (tails, curved ears) */
export function chain(points: V3[], radii: number[]): Prim[] {
  const out: Prim[] = []
  for (let i = 0; i < points.length - 1; i++) out.push(cone(points[i], points[i + 1], radii[i], radii[i + 1]))
  return out
}

/** squashes a primitive along one local axis (thin ears) */
export function flatten(p: Prim, axis: 0 | 1 | 2, f: number, center: V3): Prim {
  return {
    d: (x, y, z) => {
      const q: V3 = [x, y, z]
      q[axis] = center[axis] + (q[axis] - center[axis]) * f
      return p.d(q[0], q[1], q[2]) / f
    },
    min: p.min,
    max: p.max,
  }
}

export function union(prims: Prim[], k: number): Prim {
  const min: V3 = [Infinity, Infinity, Infinity]
  const max: V3 = [-Infinity, -Infinity, -Infinity]
  for (const p of prims)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p.min[i])
      max[i] = Math.max(max[i], p.max[i])
    }
  return {
    d: (x, y, z) => {
      let d = Infinity
      for (let i = 0; i < prims.length; i++) {
        const p = prims[i]
        // cheap bound: skip primitives that are clearly too far to matter
        const bx = Math.max(p.min[0] - x, x - p.max[0], 0)
        const by = Math.max(p.min[1] - y, y - p.max[1], 0)
        const bz = Math.max(p.min[2] - z, z - p.max[2], 0)
        if (d !== Infinity && Math.sqrt(bx * bx + by * by + bz * bz) > d + k) continue
        const di = p.d(x, y, z)
        d = d === Infinity ? di : smin(d, di, k)
      }
      return d === Infinity ? 1 : d
    },
    min,
    max,
  }
}

/** subtracts b from a (eye sockets, mouth line) */
export function subtract(a: Prim, b: Prim, k = 0.01): Prim {
  return {
    d: (x, y, z) => {
      const da = a.d(x, y, z)
      const db = -b.d(x, y, z)
      const h = Math.max(k - Math.abs(da - db), 0) / k
      return Math.max(da, db) + h * h * k * 0.25
    },
    min: a.min,
    max: a.max,
  }
}

/**
 * Surface Nets: one vertex per surface cell, quads across sign changes.
 * Normals come from the field gradient so they are smooth.
 */
export function mesh(shape: Prim, cell: number, pad = 0.03): THREE.BufferGeometry {
  const min = shape.min.map((v) => v - pad) as V3
  const max = shape.max.map((v) => v + pad) as V3
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1
  const ny = Math.ceil((max[1] - min[1]) / cell) + 1
  const nz = Math.ceil((max[2] - min[2]) / cell) + 1
  const val = new Float32Array(nx * ny * nz)
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) val[id(i, j, k)] = shape.d(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell)

  const vert = new Int32Array(nx * ny * nz).fill(-1)
  const pos: number[] = []
  const corners = [
    [0, 0, 0],
    [1, 0, 0],
    [0, 1, 0],
    [1, 1, 0],
    [0, 0, 1],
    [1, 0, 1],
    [0, 1, 1],
    [1, 1, 1],
  ]
  const edges = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ]
  const cv = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0
        for (let c = 0; c < 8; c++) {
          const [a, b, d] = corners[c]
          cv[c] = val[id(i + a, j + b, k + d)]
          if (cv[c] < 0) inside++
        }
        if (inside === 0 || inside === 8) continue
        let sx = 0
        let sy = 0
        let sz = 0
        let n = 0
        for (const [e0, e1] of edges) {
          const v0 = cv[e0]
          const v1 = cv[e1]
          if (v0 < 0 === v1 < 0) continue
          const t = v0 / (v0 - v1)
          const c0 = corners[e0]
          const c1 = corners[e1]
          sx += c0[0] + (c1[0] - c0[0]) * t
          sy += c0[1] + (c1[1] - c0[1]) * t
          sz += c0[2] + (c1[2] - c0[2]) * t
          n++
        }
        vert[id(i, j, k)] = pos.length / 3
        pos.push(min[0] + (i + sx / n) * cell, min[1] + (j + sy / n) * cell, min[2] + (k + sz / n) * cell)
      }

  const idx: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) idx.push(a, d, c, a, c, b)
    else idx.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const v0 = val[id(i, j, k)] < 0
        // edge along x
        if (i < nx - 1 && v0 !== val[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !v0)
        // edge along y
        if (j < ny - 1 && v0 !== val[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !v0)
        // edge along z
        if (k < nz - 1 && v0 !== val[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !v0)
      }

  // smooth normals from the field gradient
  const nrm = new Float32Array(pos.length)
  const e = cell * 0.5
  for (let v = 0; v < pos.length; v += 3) {
    const [x, y, z] = [pos[v], pos[v + 1], pos[v + 2]]
    const gx = shape.d(x + e, y, z) - shape.d(x - e, y, z)
    const gy = shape.d(x, y + e, z) - shape.d(x, y - e, z)
    const gz = shape.d(x, y, z + e) - shape.d(x, y, z - e)
    const l = Math.hypot(gx, gy, gz) || 1
    nrm[v] = gx / l
    nrm[v + 1] = gy / l
    nrm[v + 2] = gz / l
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3))
  g.setIndex(idx)
  return g
}

/** walks from `from` along `dir` until it leaves the shape; returns the surface point */
export function surfacePoint(shape: Prim, from: V3, dir: V3, maxDist = 1): V3 {
  const l = Math.hypot(...dir)
  const d: V3 = [dir[0] / l, dir[1] / l, dir[2] / l]
  let t = 0
  for (let i = 0; i < 200 && t < maxDist; i++) {
    const p: V3 = [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t]
    const s = shape.d(...p)
    if (s > 0 && t > 0) {
      // refine back
      let lo = t - Math.max(s, 0.002)
      let hi = t
      for (let r = 0; r < 12; r++) {
        const m = (lo + hi) / 2
        if (shape.d(from[0] + d[0] * m, from[1] + d[1] * m, from[2] + d[2] * m) > 0) hi = m
        else lo = m
      }
      return [from[0] + d[0] * hi, from[1] + d[1] * hi, from[2] + d[2] * hi]
    }
    t += Math.max(Math.abs(s) * 0.5, 0.002)
  }
  return [from[0] + d[0] * t, from[1] + d[1] * t, from[2] + d[2] * t]
}

/** fast deterministic 3D value noise for coat patterns */
export function noise3(x: number, y: number, z: number) {
  const h = (a: number, b: number, c: number) => {
    const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453
    return s - Math.floor(s)
  }
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const zi = Math.floor(z)
  const xf = x - xi
  const yf = y - yi
  const zf = z - zi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const w = zf * zf * (3 - 2 * zf)
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const c = (dx: number, dy: number, dz: number) => h(xi + dx, yi + dy, zi + dz)
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w)
}

export const fbm = (x: number, y: number, z: number) => noise3(x, y, z) * 0.55 + noise3(x * 2.1, y * 2.1, z * 2.1) * 0.3 + noise3(x * 4.3, y * 4.3, z * 4.3) * 0.15

/** adds a displacement to a primitive (curls, wrinkles, hair grooves) */
export function displace(p: Prim, f: (x: number, y: number, z: number) => number, grow = 0.02): Prim {
  return {
    d: (x, y, z) => p.d(x, y, z) + f(x, y, z),
    min: [p.min[0] - grow, p.min[1] - grow, p.min[2] - grow],
    max: [p.max[0] + grow, p.max[1] + grow, p.max[2] + grow],
  }
}

/** keeps only the part of `p` above the plane y = h (hair that stops before the floor) */
export function clipBelow(p: Prim, h: number, k = 0.02): Prim {
  return subtract(p, { d: (_x, y) => y - h, min: [p.min[0], p.min[1] - 1, p.min[2]], max: [p.max[0], h, p.max[2]] }, k)
}
