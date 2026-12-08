import { colorName } from './defaults'
import { layoutCollar } from '../three/Collar'
import type { CatalogItem, CollarDesign, Pet, Profile, SiteContent } from './types'

export function money(n: number, currency = 'ARS') {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)
}

/** Counts every piece the collar uses (both sides) so the maker knows exactly what to prepare. */
export function pieceCounts(design: CollarDesign, byId: Record<string, CatalogItem>) {
  const { slots } = layoutCollar(design, byId)
  const counts = new Map<string, { item: CatalogItem; qty: number }>()
  for (const s of slots) {
    const c = counts.get(s.item.id)
    if (c) c.qty++
    else counts.set(s.item.id, { item: s.item, qty: 1 })
  }
  return [...counts.values()]
}

export const MAX_BEADS = 10
export const styleName = (s: CollarDesign['style']) => (s === 'trenzado' ? 'Trenzado' : 'Regulable')

/** Price of a collar type, with or without the name tag. */
export function priceOf(style: CollarDesign['style'], dije: boolean, pricing: SiteContent['pricing']) {
  if (style === 'trenzado') return dije ? pricing.trenzado_con : pricing.trenzado_sin
  return dije ? pricing.regulable_con : pricing.regulable_sin
}

/** "Regulable con dije" is coming soon: it can't be ordered yet. */
export const dijeAvailable = (style: CollarDesign['style'], pricing: SiteContent['pricing']) => style === 'trenzado' || !pricing.regulable_con_pronto

export function estimate(design: CollarDesign, _byId: Record<string, CatalogItem>, pricing: SiteContent['pricing']) {
  return priceOf(design.style, design.dije && dijeAvailable(design.style, pricing), pricing) || 0
}

export function summarize(design: CollarDesign, byId: Record<string, CatalogItem>, pet: Partial<Pet> | null, me: Partial<Profile> | null, total: number, site: SiteContent) {
  const lines: string[] = []
  lines.push('🐾 *Nuevo pedido Muna Club*')
  lines.push('')
  if (me) {
    lines.push(`👤 *Cliente:* ${me.full_name || ''} (${me.email || ''})${me.phone ? ` · ${me.phone}` : ''}${me.city ? ` · ${me.city}` : ''}`)
  }
  if (pet) {
    const bits = [pet.species, pet.breed, pet.size, pet.weight_kg ? `${pet.weight_kg} kg` : null].filter(Boolean).join(', ')
    lines.push(`🐶 *Mascota:* ${pet.name}${bits ? ` (${bits})` : ''}`)
    if (pet.personality?.length) lines.push(`   Personalidad: ${pet.personality.join(', ')}`)
  }
  lines.push('')
  lines.push(`📿 *Collar:* ${styleName(design.style)} ${design.dije ? 'con dije' : 'sin dije'}`)
  lines.push(`📏 *Cuello:* ${design.neck_cm} cm`)
  if (design.style === 'trenzado') lines.push(`🎨 *Colores del trenzado:* ${design.braid_colors.slice(0, 2).map(colorName).join(' y ')}`)
  else lines.push(`🎨 *Color del cordón:* ${colorName(design.braid_colors[0])}`)
  const pat = design.pattern.map((id) => byId[id]?.name).filter(Boolean)
  if (pat.length) lines.push(`🔁 *Mostacillas (${pat.length}):* ${pat.join(' → ')}`)
  if (design.dije) lines.push(`🦴 *Dije:* ${design.dije_shape}, color ${colorName(design.dije_color)}`)
  const feats = design.feature_ids.map((id) => byId[id]?.name).filter(Boolean)
  if (feats.length) lines.push(`⭐ *Pasantes al frente:* ${feats.join(', ')}`)
  if (design.dije && design.engraving.trim()) lines.push(`✍️ *Nombre en el dije (letras):* ${design.engraving.trim().toUpperCase()}`)
  if (design.dije && (design.dije_phone || me?.phone)) lines.push(`📞 *Teléfono atrás del dije:* ${design.dije_phone || me?.phone}`)
  lines.push('')
  lines.push('*Piezas necesarias:*')
  for (const p of pieceCounts(design, byId)) lines.push(`• ${p.qty} × ${p.item.name}`)
  if (design.notes.trim()) {
    lines.push('')
    lines.push(`📝 *Notas:* ${design.notes.trim()}`)
  }
  if (site.pricing.show_prices && total > 0) {
    lines.push('')
    lines.push(`💸 *Precio:* ${money(total, site.pricing.currency)}`)
  }
  return lines.join('\n')
}

export function whatsappLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}

export function mailtoLink(email: string, subject: string, text: string) {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replace(/\*/g, ''))}`
}
