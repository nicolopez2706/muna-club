/** Glitter and little shapes poured into the resin of the dije. */
import type { DijeGlitter, GlitterKind } from './types'

export const GLITTER_KINDS: { k: GlitterKind; label: string; hint: string }[] = [
  { k: 'fino', label: 'Glitter fino', hint: 'polvito brillante' },
  { k: 'escamas', label: 'Escamas', hint: 'brillos grandes' },
  { k: 'estrellas', label: 'Estrellitas', hint: '' },
  { k: 'corazones', label: 'Corazones', hint: '' },
  { k: 'petalos', label: 'Pétalos', hint: 'tipo flor de cerezo' },
]

/** 'holo' = holographic, a rainbow that changes with the light */
export const GLITTER_COLORS: { k: string; name: string; hex: string }[] = [
  { k: 'holo', name: 'Holográfico', hex: 'holo' },
  { k: 'plateado', name: 'Plateado', hex: '#d9dde3' },
  { k: 'dorado', name: 'Dorado', hex: '#e2b84a' },
  { k: 'rosa', name: 'Rosa', hex: '#ff9ad5' },
  { k: 'fucsia', name: 'Fucsia', hex: '#ff2fa8' },
  { k: 'lila', name: 'Lila', hex: '#b48cff' },
  { k: 'celeste', name: 'Celeste', hex: '#7fd3ff' },
  { k: 'azul', name: 'Azul', hex: '#2f5bff' },
  { k: 'verde', name: 'Verde', hex: '#36d27a' },
  { k: 'amarillo', name: 'Amarillo', hex: '#ffe33b' },
  { k: 'naranja', name: 'Naranja', hex: '#ff8a2b' },
  { k: 'rojo', name: 'Rojo', hex: '#ff3040' },
]
export const MAX_GLITTER_COLORS = 3
export const GLITTER_AMOUNTS = [
  { v: 1, label: 'Un toque' },
  { v: 2, label: 'Medio' },
  { v: 3, label: 'Bien cargado' },
] as const

export const glitterColorName = (k: string) => GLITTER_COLORS.find((c) => c.k === k)?.name ?? k

export function glitterText(g: DijeGlitter | null | undefined) {
  if (!g) return 'sin glitter'
  const kind = GLITTER_KINDS.find((x) => x.k === g.kind)?.label ?? g.kind
  const amount = GLITTER_AMOUNTS.find((a) => a.v === g.amount)?.label.toLowerCase() ?? ''
  return `${kind}${g.colors.length ? ` ${g.colors.map(glitterColorName).join(', ').toLowerCase()}` : ''} · ${amount}`
}
