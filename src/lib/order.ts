import { glitterText } from './glitter'
import { colorName } from './defaults'
import type { CatalogItem, CollarDesign, Pet, Profile, SiteContent } from './types'

export function money(n: number, currency = 'ARS') {
  return new Intl.NumberFormat('es-AR', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)
}

/** Counts every piece the collar uses (both sides) so the maker knows exactly what to prepare. */
export function pieceCounts(design: CollarDesign, byId: Record<string, CatalogItem>) {
  // same pieces the 3D collar places: up to 10 mostacillas at the front, plus the pasantes
  // (kept free of three.js so the home page doesn't have to download the 3D engine to start)
  const items = [...design.pattern.map((id) => byId[id]).filter(Boolean).slice(0, 10), ...design.feature_ids.map((id) => byId[id]).filter(Boolean)]
  const counts = new Map<string, { item: CatalogItem; qty: number }>()
  for (const it of items) {
    const c = counts.get(it.id)
    if (c) c.qty++
    else counts.set(it.id, { item: it, qty: 1 })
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

/** every collar can have a dije (the old "coming soon" switch was removed) */
export const dijeAvailable = (_style: CollarDesign['style'], _pricing: SiteContent['pricing']) => true

export function estimate(design: CollarDesign, _byId: Record<string, CatalogItem>, pricing: SiteContent['pricing']) {
  return priceOf(design.style, design.dije && dijeAvailable(design.style, pricing), pricing) || 0
}

export function summarize(design: CollarDesign, byId: Record<string, CatalogItem>, pet: Partial<Pet> | null, me: Partial<Profile> | null, total: number, site: SiteContent, code?: string, discount?: { code: string; amount: number } | null) {
  const lines: string[] = []
  lines.push(`🐾 *Nuevo pedido Muna Club*${code ? ` · *${code}*` : ''}`)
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
  if (design.dije) lines.push(`✨ *Glitter del dije:* ${glitterText(design.dije_glitter)}`)
  if (design.dije && design.dije_notes?.trim()) lines.push(`💬 *Para el dije:* ${design.dije_notes.trim()}`)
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
  if (discount && discount.amount > 0) {
    lines.push('')
    lines.push(`🧾 *Subtotal:* ${money(total, site.pricing.currency)}`)
    lines.push(`🏷️ *Código ${discount.code}:* -${money(discount.amount, site.pricing.currency)}`)
    lines.push(`💸 *Precio:* ${money(total - discount.amount, site.pricing.currency)}`)
  } else if (site.pricing.show_prices && total > 0) {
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

/** Reads an order message pasted from WhatsApp (the one the site writes) back into data. */
export function parseWhatsApp(raw: string) {
  const text = raw.replace(/\*/g, '').replace(/\r/g, '')
  const line = (label: RegExp) => text.split('\n').find((l) => label.test(l))?.replace(/^[^:]*:\s*/, '').trim() ?? ''
  const code = text.match(/OC-[A-Z0-9]{5}/i)?.[0].toUpperCase() ?? null
  const cliente = line(/Cliente:/i)
  const email = cliente.match(/[^\s()@]+@[^\s()]+\.[^\s()]+/)?.[0] ?? ''
  const phone = cliente.split('·')[1]?.trim().replace(/[^\d+ ]/g, '').trim() ?? ''
  const name = cliente.replace(/\(.*?\)/, '').split('·')[0].trim()
  const pet = line(/Mascota:/i).replace(/\(.*\)$/, '').trim()
  const collar = line(/Collar:/i).toLowerCase()
  const neck = Number(line(/Cuello:/i).replace(',', '.').match(/[\d.]+/)?.[0] ?? 0)
  const priceTxt = line(/Precio:/i)
  const total = Number(priceTxt.replace(/[^\d,]/g, '').replace(',', '.')) || 0
  return {
    code,
    name,
    email,
    phone,
    pet,
    style: (/trenzado/.test(collar) ? 'trenzado' : 'cuentas') as CollarDesign['style'],
    dije: /con dije/.test(collar),
    neck: neck || null,
    total,
    looksLikeOrder: !!(code || cliente || collar),
  }
}
