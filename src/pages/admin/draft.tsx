/**
 * Drafts: products, prices and texts edited in the panel are saved here first.
 * "Vista previa" opens the site with those changes (only admins see them),
 * "Publicar" makes them public in one click.
 */
import { useState } from 'react'
import { toast } from '../../components/Toast'
import { drafts } from '../../lib/api'
import type { CatalogItem, SiteContent } from '../../lib/types'
import { hasDraft, useApp, withDraft } from '../../store/app'

/** what the admin is editing: published content with the pending changes on top */
export function useWorking() {
  const liveSite = useApp((s) => s.liveSite)
  const liveCatalog = useApp((s) => s.liveCatalog)
  const draft = useApp((s) => s.draft)
  const w = withDraft(liveSite, liveCatalog, draft)
  // stock always comes from the live list
  const stock = Object.fromEntries(liveCatalog.map((c) => [c.id, c.stock]))
  return { ...w, catalog: w.catalog.map((c) => ({ ...c, stock: stock[c.id] ?? null })), live: new Set(liveCatalog.map((c) => c.id)) }
}

export async function saveContentDraft<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
  await drafts.save(`content.${key}`, value)
  await useApp.getState().loadDraft()
}

export async function saveCatalogDraft(change: (items: CatalogItem[]) => CatalogItem[]) {
  const s = useApp.getState()
  const current = s.draft?.catalog ?? s.liveCatalog
  await drafts.save('catalog', change(structuredClone(current)))
  await s.loadDraft()
}

export async function publishDraft() {
  await drafts.publish()
  const s = useApp.getState()
  await s.loadDraft()
  await s.refreshSite()
}

export function DraftBar() {
  const draft = useApp((s) => s.draft)
  const [busy, setBusy] = useState(false)
  if (!hasDraft(draft)) return null
  const n = Object.keys(draft!.content).length + (draft!.catalog ? 1 : 0)
  const run = async (fn: () => Promise<void>, ok: string) => {
    setBusy(true)
    try {
      await fn()
      toast(ok)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="sticky top-[72px] z-20 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-blue px-5 py-4 text-white shadow-[0_10px_30px_-14px_rgba(43,24,56,.45)]">
      <div>
        <p className="font-extrabold">Tenés cambios sin publicar</p>
        <p className="text-sm text-white/80">
          {n === 1 ? '1 sección cambiada' : `${n} secciones cambiadas`}. Los clientes todavía ven la versión anterior.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href="/?vista=borrador" target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
          👀 Vista previa
        </a>
        <button disabled={busy} onClick={() => run(publishDraft, '¡Publicado! Ya lo ve todo el mundo ✨')} className="btn btn-yellow btn-sm">
          Publicar
        </button>
        <button
          disabled={busy}
          onClick={() =>
            confirm('¿Descartar todos los cambios sin publicar?') &&
            run(async () => {
              await drafts.discard()
              await useApp.getState().loadDraft()
            }, 'Cambios descartados')
          }
          className="btn btn-sm bg-white/15 text-white"
        >
          Descartar
        </button>
      </div>
    </div>
  )
}

/** banner on the public site while an admin looks at the preview */
export function PreviewBanner() {
  const previewing = useApp((s) => s.previewing)
  const [busy, setBusy] = useState(false)
  if (!previewing) return null
  return (
    <div className="fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-xl flex-wrap items-center justify-between gap-2 rounded-2xl bg-blue px-4 py-3 text-white shadow-[0_10px_30px_-10px_rgba(43,24,56,.5)]">
      <span className="text-sm font-bold">👀 Vista previa: cambios sin publicar</span>
      <span className="flex gap-2">
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await publishDraft()
              toast('¡Publicado! ✨')
            } catch (e) {
              toast((e as Error).message, 'error')
            } finally {
              setBusy(false)
            }
          }}
          className="btn btn-yellow btn-sm"
        >
          Publicar
        </button>
        <button
          onClick={() => {
            sessionStorage.removeItem('muna-preview')
            location.href = '/admin'
          }}
          className="btn btn-sm bg-white/15 text-white"
        >
          Salir
        </button>
      </span>
    </div>
  )
}
