/** Glitter and little shapes poured into the resin of the dije. */
import type { DijeGlitter, GlitterKind } from './types'

export const GLITTER_KINDS: { k: GlitterKind; label: string; hint: string }[] = [
  { k: 'fino', label: 'Glitter fino', hint: 'polvito brillante' },
  { k: 'escamas', label: 'Escamas', hint: 'confeti brillante' },
  { k: 'estrellas', label: 'Estrellitas', hint: '' },
  { k: 'corazones', label: 'Formitas', hint: 'corazones, lunas, mariposas' },
  { k: 'petalos', label: 'Florcitas', hint: 'pétalos tipo flor de cerezo' },
]

/** 'holo' = holographic, a rainbow that changes with the light */
export const GLITTER_COLORS: { k: string; name: string; hex: string }[] = [
  { k: 'holo', name: 'Holográfico', hex: 'holo' },
  { k: 'plateado', name: 'Plateado', hex: '#d9dde3' },
  { k: 'dorado', name: 'Dorado', hex: '#e2b84a' },
  { k: 'blanco', name: 'Blanco', hex: '#f7f5ff' },
  { k: 'rosa', name: 'Rosa', hex: '#ff8fc8' },
  { k: 'fucsia', name: 'Fucsia flúor', hex: '#ff1f9e' },
  { k: 'lila', name: 'Lila', hex: '#a66bff' },
  { k: 'celeste', name: 'Celeste', hex: '#45d4ff' },
  { k: 'azul', name: 'Azul', hex: '#2a5cff' },
  { k: 'verde', name: 'Verde flúor', hex: '#6dff3a' },
  { k: 'amarillo', name: 'Amarillo flúor', hex: '#f2ff2a' },
  { k: 'naranja', name: 'Naranja flúor', hex: '#ff6a1a' },
  { k: 'rojo', name: 'Rojo', hex: '#ff2638' },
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
