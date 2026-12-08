/**
 * "Sorprendeme": a combination with some thought behind it, like the shop would make it.
 * One colour family plus a neutral, a centre piece, the same pieces mirrored on both sides,
 * separators in between, colours that stand out from the cord, and now and then a pasante in the centre.
 */
import * as THREE from 'three'
import type { CatalogItem } from './types'

const hsl = (hex: string) => {
  const o = { h: 0, s: 0, l: 0 }
  new THREE.Color(hex).getHSL(o)
  return o
}
const hueDist = (a: number, b: number) => {
  const d = Math.abs(a - b) % 1
  return Math.min(d, 1 - d) * 360
}
const neutral = (it: CatalogItem) => it.finish === 'perla' || it.finish === 'metal' || hsl(it.color).s < 0.2
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]
const shuffle = <T,>(xs: T[]) => [...xs].sort(() => Math.random() - 0.5)

export function surprisePattern(items: CatalogItem[], cordHex: string, max = 10): string[] {
  const cuentas = items.filter((i) => i.active && i.category === 'cuenta')
  const pases = items.filter((i) => i.active && i.category === 'pase')
  const pasantes = items.filter((i) => i.active && i.category === 'pasante')
  if (!cuentas.length) return []
  const cord = hsl(cordHex)
  // colours that read well on this cord: different hue, or clearly lighter/darker
  const visible = (it: CatalogItem) => {
    const c = hsl(it.color)
    return neutral(it) || hueDist(c.h, cord.h) > 35 || Math.abs(c.l - cord.l) > 0.25
  }
  const coloured = cuentas.filter((i) => !neutral(i) && visible(i))
  const base = pick(coloured.length ? coloured : cuentas)
  const bh = hsl(base.color).h
  // harmony: same family (±45°) or, sometimes, a complementary accent
  const comp = Math.random() < 0.35
  const friends = shuffle(
    coloured.filter((i) => i.id !== base.id && (comp ? Math.abs(hueDist(hsl(i.color).h, bh) - 180) < 50 : hueDist(hsl(i.color).h, bh) < 45)),
  )
  const neutrals = shuffle(cuentas.filter(neutral))
  const second = friends[0] ?? neutrals[0] ?? base
  const accent = neutrals[0] ?? friends[1] ?? second
  // centre: a mora or a big metal bead if we have one in the family, else the base
  const centre =
    shuffle(cuentas.filter((i) => i.finish === 'mora' && hueDist(hsl(i.color).h, bh) < 50))[0] ??
    (Math.random() < 0.5 ? shuffle(cuentas.filter((i) => i.finish === 'metal'))[0] : undefined) ??
    base
  // separator matching one of the colours (or white)
  const sep =
    shuffle(pases.filter((p) => hueDist(hsl(p.color).h, bh) < 40 || hueDist(hsl(p.color).h, hsl(second.color).h) < 40))[0] ??
    pases.find((p) => hsl(p.color).l > 0.92) ??
    pases[0]
  const S = sep?.id
  const [b, s, a, c] = [base.id, second.id, accent.id, centre.id]
  // half patterns, read from the outside in; the full row is half + centre + mirrored half
  const halves: (string | undefined)[][] = [
    [s, S, b, S],
    [a, b, s, b],
    [b, S, s, a],
    [s, b, S, b],
    [a, S, b],
    [b, s, b],
  ]
  let half = pick(halves).filter(Boolean) as string[]
  let middle = [c]
  // sometimes (not always) a pasante takes the centre: the one closest to the collar's colours
  if (pasantes.length && Math.random() < 0.4) {
    const near = (p: CatalogItem) => Math.min(hueDist(hsl(p.color).h, bh), hueDist(hsl(p.color).h, hsl(second.color).h))
    const best = [...pasantes].sort((x, y) => near(x) - near(y))
    // a bit of luck between the two that match best
    const star = pick(best.slice(0, Math.min(2, best.length)))
    if (Math.random() < 0.35 && pasantes.length) {
      // two of them hugging the centre piece, with a shorter row so it stays within 10
      middle = [star.id, c, star.id]
      if (half.length > 3) half = half.slice(1)
    } else middle = [star.id]
  }
  const row = [...half, ...middle, ...[...half].reverse()]
  return row.slice(0, max)
}
