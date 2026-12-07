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

export function estimate(design: CollarDesign, byId: Record<string, CatalogItem>, pricing: SiteContent['pricing']) {
  const base = design.style === 'trenzado' ? pricing.base_trenzado : pricing.base_cuentas
  const pieces = pieceCounts(design, byId).reduce((sum, p) => sum + p.qty * (p.item.price || 0), 0)
  const size = pricing.per_cm * design.neck_cm
  const engraving = design.engraving.trim() ? pricing.engraving : 0
  return Math.round(base + pieces + size + engraving)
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
  lines.push(`📿 *Estilo:* ${design.style === 'trenzado' ? 'Trenzado' : 'Cuentas'}`)
  lines.push(`📏 *Cuello:* ${design.neck_cm} cm`)
  if (design.style === 'trenzado') lines.push(`🎨 *Colores del trenzado:* ${design.braid_colors.slice(0, 2).join(', ')}`)
  else {
    const pat = design.pattern.map((id) => byId[id]?.name).filter(Boolean)
    if (pat.length) lines.push(`🔁 *Secuencia:* ${pat.join(' → ')}`)
  }
  const feats = design.feature_ids.map((id) => byId[id]?.name).filter(Boolean)
  if (feats.length) lines.push(`⭐ *Pasantes al frente:* ${feats.join(', ')}`)
  if (design.engraving.trim()) lines.push(`✍️ *Nombre / texto:* ${design.engraving.trim()}`)
  lines.push('')
  lines.push('*Piezas necesarias:*')
  for (const p of pieceCounts(design, byId)) lines.push(`• ${p.qty} × ${p.item.name}`)
  if (design.notes.trim()) {
    lines.push('')
    lines.push(`📝 *Notas:* ${design.notes.trim()}`)
  }
  if (site.pricing.show_prices && total > 0) {
    lines.push('')
    lines.push(`💸 *Estimado:* ${money(total, site.pricing.currency)}`)
  }
  return lines.join('\n')
}

export function whatsappLink(phone: string, text: string) {
  return `https://wa.me/${phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}

export function mailtoLink(email: string, subject: string, text: string) {
  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text.replace(/\*/g, ''))}`
}
