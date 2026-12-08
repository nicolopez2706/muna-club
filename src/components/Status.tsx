import { DEFAULT_CONTENT } from '../lib/defaults'
import type { StatusDef } from '../lib/types'
import { useApp } from '../store/app'

/** colours an admin can give a status */
export const STATUS_COLORS = ['bg-yellow', 'bg-teal', 'bg-pink', 'bg-lime', 'bg-blue', 'bg-orange', 'bg-blush', 'bg-ink/15']
const DARK = ['bg-blue', 'bg-orange', 'bg-pink', 'bg-teal']

export function useStatuses(): StatusDef[] {
  const list = useApp((s) => s.liveSite.order_statuses)
  return list?.length ? list : DEFAULT_CONTENT.order_statuses
}

/** a status by key; unknown keys (deleted status) fall back to the first one */
export function statusDef(list: StatusDef[], key: string): StatusDef {
  return list.find((s) => s.key === key) ?? list[0]
}

export function StatusBadge({ def, className = '' }: { def: StatusDef; className?: string }) {
  return <span className={`inline-block shrink-0 rounded-full px-3 py-1 text-sm font-bold whitespace-nowrap ${def.color} ${DARK.includes(def.color) ? 'text-white' : 'text-ink'} ${className}`}>{def.label}</span>
}
