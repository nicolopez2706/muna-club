import { create } from 'zustand'
import { auth, catalog, content, drafts, type DraftState } from '../lib/api'
import { DEFAULT_CATALOG, DEFAULT_CONTENT } from '../lib/defaults'
import type { CatalogItem, Profile, SiteContent } from '../lib/types'

interface AppState {
  user: Profile | null
  authReady: boolean
  /** what the visitor sees (in preview mode: the admin's unpublished changes) */
  site: SiteContent
  catalog: CatalogItem[]
  catalogById: Record<string, CatalogItem>
  /** published versions, kept apart so preview never leaks into saving */
  liveSite: SiteContent
  liveCatalog: CatalogItem[]
  /** admin's unpublished changes */
  draft: DraftState | null
  previewing: boolean
  loaded: boolean
  init: () => Promise<void>
  refreshSite: () => Promise<void>
  loadDraft: () => Promise<DraftState>
  isAdmin: () => boolean
}

const index = (items: CatalogItem[]) => Object.fromEntries(items.map((i) => [i.id, i]))
export const PREVIEW_KEY = 'muna-preview'
const wantsPreview = () => {
  if (typeof window === 'undefined') return false
  if (new URLSearchParams(location.search).get('vista') === 'borrador') sessionStorage.setItem(PREVIEW_KEY, '1')
  return sessionStorage.getItem(PREVIEW_KEY) === '1'
}

export const hasDraft = (d: DraftState | null) => !!d && (d.catalog !== null || Object.keys(d.content).length > 0)
/** live content with the draft on top */
export const withDraft = (site: SiteContent, items: CatalogItem[], d: DraftState | null) => ({
  site: { ...site, ...(d?.content ?? {}) } as SiteContent,
  catalog: d?.catalog ?? items,
})

export const useApp = create<AppState>((set, get) => ({
  user: null,
  authReady: false,
  site: DEFAULT_CONTENT,
  catalog: DEFAULT_CATALOG,
  catalogById: index(DEFAULT_CATALOG),
  liveSite: DEFAULT_CONTENT,
  liveCatalog: DEFAULT_CATALOG,
  draft: null,
  previewing: false,
  loaded: false,
  async init() {
    auth.onChange((user) => {
      set({ user, authReady: true })
      if (user && wantsPreview() && get().isAdmin()) get().loadDraft()
    })
    const [user] = await Promise.all([auth.current().catch(() => null), get().refreshSite()])
    set({ user, authReady: true })
    if (user && wantsPreview() && get().isAdmin()) await get().loadDraft()
  },
  async refreshSite() {
    const [site, items] = await Promise.all([content.get().catch(() => DEFAULT_CONTENT), catalog.list(true).catch(() => DEFAULT_CATALOG)])
    const shown = get().previewing ? withDraft(site, items, get().draft) : { site, catalog: items }
    set({ liveSite: site, liveCatalog: items, site: shown.site, catalog: shown.catalog, catalogById: index(shown.catalog), loaded: true })
  },
  async loadDraft() {
    const d = await drafts.get().catch(() => ({ content: {}, catalog: null }) as DraftState)
    const previewing = wantsPreview() && get().isAdmin()
    const shown = previewing ? withDraft(get().liveSite, get().liveCatalog, d) : { site: get().liveSite, catalog: get().liveCatalog }
    set({ draft: d, previewing, site: shown.site, catalog: shown.catalog, catalogById: index(shown.catalog) })
    return d
  },
  isAdmin() {
    const { user, liveSite } = get()
    if (!user) return false
    return !!user.is_admin || liveSite.admins.map((a) => a.toLowerCase()).includes(user.email.toLowerCase())
  },
}))
