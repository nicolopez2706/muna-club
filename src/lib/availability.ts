/** "Hay / no hay" for things that aren't counted: cord colours, dije colours and shapes, glitter. */
import type { CollarDesign, SiteContent } from './types'

export type AvailKind = 'cord' | 'dije' | 'shape' | 'gkind' | 'gcolor'
export const availKey = (kind: AvailKind, v: string) => `${kind}:${v.toLowerCase()}`
export const isAvailable = (site: Pick<SiteContent, 'availability'>, kind: AvailKind, v: string) => !(site.availability?.off ?? []).includes(availKey(kind, v))

/** what in this design ran out since it was picked; empty = all good */
export function unavailableIn(design: CollarDesign, site: Pick<SiteContent, 'availability'>) {
  const out: string[] = []
  const cords = design.style === 'trenzado' ? design.braid_colors.slice(0, 2) : design.braid_colors.slice(0, 1)
  if (cords.some((c) => !isAvailable(site, 'cord', c))) out.push('un color de hilo')
  if (design.dije) {
    if (!isAvailable(site, 'dije', design.dije_color)) out.push('el color del dije')
    if (!isAvailable(site, 'shape', design.dije_shape ?? 'hueso')) out.push('la forma del dije')
    const g = design.dije_glitter
    if (g && !isAvailable(site, 'gkind', g.kind)) out.push('el tipo de glitter')
    if (g && g.colors.some((c) => !isAvailable(site, 'gcolor', c))) out.push('un color de glitter')
  }
  return out
}
