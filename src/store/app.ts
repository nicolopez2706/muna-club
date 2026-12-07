import { create } from 'zustand'
import { auth, catalog, content } from '../lib/api'
import { DEFAULT_CATALOG, DEFAULT_CONTENT } from '../lib/defaults'
import type { CatalogItem, Profile, SiteContent } from '../lib/types'

interface AppState {
  user: Profile | null
  authReady: boolean
  site: SiteContent
  catalog: CatalogItem[]
  catalogById: Record<string, CatalogItem>
  loaded: boolean
  init: () => Promise<void>
  refreshSite: () => Promise<void>
  isAdmin: () => boolean
}

const index = (items: CatalogItem[]) => Object.fromEntries(items.map((i) => [i.id, i]))

export const useApp = create<AppState>((set, get) => ({
  user: null,
  authReady: false,
  site: DEFAULT_CONTENT,
  catalog: DEFAULT_CATALOG,
  catalogById: index(DEFAULT_CATALOG),
  loaded: false,
  async init() {
    auth.onChange((user) => set({ user, authReady: true }))
    const [user] = await Promise.all([auth.current().catch(() => null), get().refreshSite()])
    set({ user, authReady: true })
  },
  async refreshSite() {
    const [site, items] = await Promise.all([content.get().catch(() => DEFAULT_CONTENT), catalog.list(true).catch(() => DEFAULT_CATALOG)])
    set({ site, catalog: items, catalogById: index(items), loaded: true })
  },
  isAdmin() {
    const { user, site } = get()
    if (!user) return false
    return !!user.is_admin || site.admins.map((a) => a.toLowerCase()).includes(user.email.toLowerCase())
  },
}))
