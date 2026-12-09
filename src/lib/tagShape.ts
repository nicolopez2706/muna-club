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
