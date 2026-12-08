import { Suspense, useMemo, useState } from 'react'
import { lazyFresh } from '../../lib/lazy'
import Modal from '../../components/Modal'
import Swatch, { finishName } from '../../components/Swatch'
import { toast } from '../../components/Toast'
import { catalog as catalogApi, uploadImage } from '../../lib/api'
import { saveCatalogDraft, useWorking } from './draft'
import { DEFAULT_DESIGN } from '../../lib/defaults'
import { money } from '../../lib/order'
import type { CatalogCategory, CatalogItem, CharmShape, Finish } from '../../lib/types'
import { useApp } from '../../store/app'

const CollarStage = lazyFresh(() => import('../../three/CollarStage'))

const CATS: { v: CatalogCategory; label: string }[] = [
  { v: 'cuenta', label: 'Cuentas' },
  { v: 'pase', label: 'Pases' },
  { v: 'pasante', label: 'Pasantes' },
]
const FINISHES: Finish[] = ['nacarada', 'mora', 'tornasolada', 'metalizada', 'metal', 'perla', 'plastica', 'translucida', 'mate']
const SHAPES: { v: CharmShape; label: string }[] = [
  { v: 'estrella', label: 'Estrella' },
  { v: 'corazon', label: 'Corazón' },
  { v: 'flor', label: 'Flor' },
  { v: 'huella', label: 'Huellita' },
  { v: 'variado', label: 'Variado' },
]

function Editor({ initial, onDone }: { initial: Partial<CatalogItem>; onDone: () => void }) {
  const [it, setIt] = useState<Partial<CatalogItem>>({ category: 'cuenta', finish: 'nacarada', color: '#FF87EB', price: 0, active: true, size_mm: 12, sort: 999, ...initial })
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<CatalogItem>) => setIt((x) => ({ ...x, ...p }))
  const site = useApp((s) => s.site)
  const preview = useMemo(() => {
    const full = { id: 'preview', name: 'preview', sort: 0, active: true, price: 0, ...it } as CatalogItem
    const byId = { ...useApp.getState().catalogById, preview: full }
    const design = full.category === 'pasante' ? { ...DEFAULT_DESIGN, pattern: ['seed-19'], feature_ids: ['preview'] } : { ...DEFAULT_DESIGN, pattern: ['preview'], feature_ids: [] }
    return { byId, design }
  }, [it])

  async function save() {
    if (!it.name?.trim()) return toast('Ponele un nombre', 'error')
    setBusy(true)
    try {
      const row = { ...it, name: it.name.trim(), id: it.id ?? crypto.randomUUID() } as CatalogItem
      await saveCatalogDraft((items) => (items.some((x) => x.id === row.id) ? items.map((x) => (x.id === row.id ? { ...x, ...row } : x)) : [...items, row]))
      toast('Pieza guardada ✨')
      onDone()
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-4">
        <div>
          <label className="label" htmlFor="cn">Nombre</label>
          <input id="cn" className="input" value={it.name ?? ''} onChange={(e) => set({ name: e.target.value })} placeholder="Ej: Nacarada coral" />
        </div>
        <div>
          <span className="label">Tipo</span>
          <div className="flex flex-wrap gap-2">
            {CATS.map((c) => (
              <button type="button" key={c.v} className="chip" data-on={it.category === c.v} onClick={() => set({ category: c.v })}>
                {c.label}
              </button>
            ))}
          </div>
        </div>
        {it.category !== 'pasante' ? (
          <div>
            <span className="label">Terminación</span>
            <div className="flex flex-wrap gap-2">
              {FINISHES.map((f) => (
                <button type="button" key={f} className="chip" data-on={it.finish === f} onClick={() => set({ finish: f })}>
                  {finishName(f)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <span className="label">Dibujo</span>
            <div className="flex flex-wrap gap-2">
              {SHAPES.map((s) => (
                <button type="button" key={s.v} className="chip" data-on={it.shape === s.v} onClick={() => set({ shape: s.v })}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="c1">Color principal</label>
            <div className="flex items-center gap-2">
              <input id="c1" type="color" className="size-12 cursor-pointer rounded-xl border-2 border-ink/20" value={it.color} onChange={(e) => set({ color: e.target.value })} />
              <input className="input py-2 font-mono text-sm" value={it.color} onChange={(e) => set({ color: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="c2">Segundo color</label>
            <div className="flex items-center gap-2">
              <input id="c2" type="color" className="size-12 cursor-pointer rounded-xl border-2 border-ink/20" value={it.color2 ?? '#ffffff'} onChange={(e) => set({ color2: e.target.value })} />
              {it.color2 ? (
                <button type="button" className="text-sm font-semibold text-blue" onClick={() => set({ color2: null })}>
                  Quitar
                </button>
              ) : (
                <span className="text-xs text-ink/50">Opcional</span>
              )}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {it.category === 'cuenta' && (
            <div>
              <label className="label" htmlFor="mm">Tamaño (mm)</label>
              <input id="mm" type="number" className="input" value={it.size_mm ?? 12} onChange={(e) => set({ size_mm: Number(e.target.value) })} />
            </div>
          )}
          <div>
            <label className="label" htmlFor="pr">Precio c/u</label>
            <input id="pr" type="number" min={0} className="input" value={it.price ?? 0} onChange={(e) => set({ price: Number(e.target.value) })} />
          </div>
          <div>
            <label className="label" htmlFor="so">Orden</label>
            <input id="so" type="number" className="input" value={it.sort ?? 0} onChange={(e) => set({ sort: Number(e.target.value) })} />
          </div>
        </div>
        <div>
          <span className="label">Foto (opcional)</span>
          <div className="flex items-center gap-3">
            {it.image_url && <img src={it.image_url} alt="" className="size-14 rounded-xl object-cover ring-2 ring-ink/10" />}
            <label className="btn btn-ghost btn-sm cursor-pointer">
              {it.image_url ? 'Cambiar' : 'Subir foto'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0]
                  if (f) set({ image_url: await uploadImage(f, 'catalog').catch((er) => (toast(er.message, 'error'), it.image_url ?? null)) })
                }}
              />
            </label>
            {it.image_url && (
              <button className="text-sm font-semibold text-orange" onClick={() => set({ image_url: null })}>
                Quitar
              </button>
            )}
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-pink" checked={!!it.active} onChange={(e) => set({ active: e.target.checked })} />
          Visible en la web (destildá si no hay stock)
        </label>
      </div>
      <div className="flex flex-col gap-4">
        <div className="relative h-72 rounded-3xl border-2 border-ink/10 bg-gradient-to-br from-pink/60 to-yellow/60 md:h-full md:min-h-80">
          <Suspense fallback={null}>
            <CollarStage className="size-full" design={preview.design} byId={preview.byId} focus={it.category === 'pasante' ? 'front' : 'side'} />
          </Suspense>
          <span className="absolute top-3 left-3 rounded-full bg-white px-3 py-1 text-xs font-bold">Vista previa 3D</span>
        </div>
        {site.pricing.show_prices && <p className="text-sm text-ink/60">Precio por pieza: {money(it.price ?? 0, site.pricing.currency)}</p>}
        <button onClick={save} disabled={busy} className="btn btn-primary">
          {busy ? 'Guardando…' : 'Guardar pieza'}
        </button>
      </div>
    </div>
  )
}

/** units left, saved live (orders take from it). Empty = no limit. */
function StockControl({ item, live }: { item: CatalogItem; live: boolean }) {
  const [v, setV] = useState(item.stock == null ? '' : String(item.stock))
  const save = async (next: string) => {
    const n = next.trim() === '' ? null : Math.max(0, Math.floor(Number(next)))
    if (n !== null && !Number.isFinite(n)) return
    setV(n == null ? '' : String(n))
    try {
      await catalogApi.setStock(item.id, n)
      await useApp.getState().refreshSite()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }
  if (!live) return <p className="mt-1 text-xs text-ink/45">Stock: publicá la pieza primero</p>
  const n = item.stock
  return (
    <div className="mt-1 flex items-center gap-1.5 text-xs">
      <span className={`font-bold ${n === 0 ? 'text-orange' : n != null && n <= 3 ? 'text-orange/80' : 'text-ink/55'}`}>{n === 0 ? 'Sin stock' : 'Stock'}</span>
      <button type="button" onClick={() => save(String(Math.max(0, (n ?? 1) - 1)))} className="grid size-6 place-items-center rounded-full bg-cream font-bold" aria-label="Uno menos">
        −
      </button>
      <input value={v} onChange={(e) => setV(e.target.value.replace(/\D/g, ''))} onBlur={() => save(v)} inputMode="numeric" placeholder="∞" className="w-11 rounded-lg bg-cream px-1 py-0.5 text-center font-bold outline-none" aria-label="Unidades" />
      <button type="button" onClick={() => save(String((n ?? 0) + 1))} className="grid size-6 place-items-center rounded-full bg-cream font-bold" aria-label="Uno más">
        +
      </button>
    </div>
  )
}

export default function AdminCatalog() {
  const { catalog: items, live } = useWorking()
  const [editing, setEditing] = useState<Partial<CatalogItem> | null>(null)
  const [cat, setCat] = useState<CatalogCategory>('cuenta')
  const shown = items.filter((i) => i.category === cat)

  async function remove(i: CatalogItem) {
    if (!confirm(`¿Borrar "${i.name}"? Si solo no hay stock, mejor ocultala.`)) return
    await saveCatalogDraft((items) => items.filter((x) => x.id !== i.id))
  }
  async function toggle(i: CatalogItem) {
    await saveCatalogDraft((items) => items.map((x) => (x.id === i.id ? { ...x, active: !i.active } : x)))
  }
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATS.map((c) => (
            <button key={c.v} className="chip" data-on={cat === c.v} onClick={() => setCat(c.v)}>
              {c.label} ({items.filter((i) => i.category === c.v).length})
            </button>
          ))}
        </div>
        <button onClick={() => setEditing({ category: cat })} className="btn btn-primary btn-sm">
          + Nueva pieza
        </button>
      </div>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((i) => (
          <div key={i.id} className={`flex items-center gap-3 rounded-2xl border-2 bg-white p-3 ${i.active ? 'border-ink/15' : 'border-dashed border-ink/20 opacity-60'}`}>
            <Swatch item={i} size={48} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{i.name}</p>
              <p className="text-xs text-ink/55">
                {i.category === 'pasante' ? i.shape : finishName(i.finish)} {i.price > 0 && `· $${i.price}`} {!i.active && '· oculta'}
              </p>
              <StockControl key={`${i.id}-${i.stock}`} item={i} live={live.has(i.id)} />
            </div>
            <button onClick={() => toggle(i)} className="rounded-full px-2 py-1 text-lg hover:bg-cream" title={i.active ? 'Ocultar' : 'Mostrar'} aria-label={i.active ? 'Ocultar' : 'Mostrar'}>
              {i.active ? '👁️' : '🙈'}
            </button>
            <button onClick={() => setEditing(i)} className="rounded-full px-2 py-1 text-lg hover:bg-cream" aria-label="Editar">
              ✏️
            </button>
            <button onClick={() => remove(i)} className="rounded-full px-2 py-1 text-lg hover:bg-cream" aria-label="Borrar">
              🗑️
            </button>
          </div>
        ))}
      </div>
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Editar pieza' : 'Nueva pieza'}>
        {editing && <Editor initial={editing} onDone={() => setEditing(null)} />}
      </Modal>
    </div>
  )
}
