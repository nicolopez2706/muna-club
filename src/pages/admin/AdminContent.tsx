import { useState, type ReactNode } from 'react'
import { toast } from '../../components/Toast'
import { saveContentDraft, useWorking } from './draft'
import type { SiteContent } from '../../lib/types'
import { uploadImage } from '../../lib/api'
import { photoSrc, shrinkPhoto } from '../../lib/photo'

type Photo = SiteContent['gallery'][number]
const MAX_PHOTOS = 5

/** the home collage: replace, reorder, describe, add or remove photos */
function GalleryEditor({ items, onChange }: { items: Photo[]; onChange: (v: Photo[]) => void }) {
  const [busy, setBusy] = useState<number | null>(null)
  const set = (i: number, p: Partial<Photo>) => onChange(items.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const move = (i: number, d: number) => {
    const n = [...items]
    const [x] = n.splice(i, 1)
    n.splice(i + d, 0, x)
    onChange(n)
  }
  async function upload(file: File, i: number) {
    setBusy(i)
    try {
      const url = await uploadImage(await shrinkPhoto(file, 1600), 'site')
      if (i >= items.length) onChange([...items, { url, alt: '' }])
      else set(i, { url })
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(null)
    }
  }
  const pick = (i: number) => (
    <input
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) upload(f, i)
      }}
    />
  )
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((p, i) => (
          <div key={p.url + i} className="rounded-2xl bg-ink/[.03] p-3">
            <div className="relative">
              <img src={photoSrc(p.url)} alt="" className="aspect-[4/5] w-full rounded-xl object-cover" />
              {i === (items.length > 1 ? 1 : 0) && <span className="absolute top-2 left-2 rounded-full bg-pink px-2.5 py-0.5 text-xs font-bold text-white">Foto principal</span>}
              {busy === i && <div className="absolute inset-0 grid place-items-center rounded-xl bg-white/70 font-bold">Subiendo…</div>}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <label className="btn btn-ghost btn-sm cursor-pointer">
                Cambiar foto
                {pick(i)}
              </label>
              <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="btn btn-ghost btn-sm disabled:opacity-30" aria-label="Mover antes">
                ←
              </button>
              <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="btn btn-ghost btn-sm disabled:opacity-30" aria-label="Mover después">
                →
              </button>
              <button type="button" disabled={items.length <= 1} onClick={() => confirm('¿Sacar esta foto de la portada?') && onChange(items.filter((_, j) => j !== i))} className="btn btn-ghost btn-sm disabled:opacity-30" aria-label="Sacar foto">
                🗑️
              </button>
            </div>
            <div className="mt-2 space-y-2">
              <input className="input" placeholder="Qué se ve en la foto (para Google y lectores)" value={p.alt} onChange={(e) => set(i, { alt: e.target.value })} />
              {i === (items.length > 1 ? 1 : 0) && <input className="input" placeholder="Texto debajo de la foto principal (opcional)" value={p.caption ?? ''} onChange={(e) => set(i, { caption: e.target.value })} />}
            </div>
          </div>
        ))}
        {items.length < MAX_PHOTOS && (
          <label className="grid aspect-[4/5] cursor-pointer place-items-center rounded-2xl border-2 border-dashed border-ink/20 text-center font-bold text-ink/60 hover:border-pink hover:text-pink">
            {busy === items.length ? 'Subiendo…' : '+ Agregar foto'}
            {pick(items.length)}
          </label>
        )}
      </div>
    </div>
  )
}

export function Section({ title, hint, children, onSave, live = false }: { title: string; hint?: string; children: ReactNode; onSave: () => Promise<void>; live?: boolean }) {
  const [busy, setBusy] = useState(false)
  return (
    <section className="card p-5 md:p-7">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-extrabold text-2xl">{title}</h2>
          {hint && <p className="text-sm text-ink/60">{hint}</p>}
        </div>
        <button
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            try {
              await onSave()
              toast(live ? '¡Guardado!' : 'Guardado en borrador. Tocá Publicar para que se vea en la web')
            } catch (e) {
              toast((e as Error).message, 'error')
            } finally {
              setBusy(false)
            }
          }}
          className="btn btn-primary btn-sm"
        >
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  )
}

export function Field({ label, value, onChange, area = false, type = 'text' }: { label: string; value: string | number; onChange: (v: string) => void; area?: boolean; type?: string }) {
  const id = label.replace(/\W/g, '-').toLowerCase()
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      {area ? <textarea id={id} rows={4} className="input" value={value} onChange={(e) => onChange(e.target.value)} /> : <input id={id} type={type} className="input" value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  )
}

/** Generic editor for a list of objects (steps, FAQ…) with add / remove / reorder. */
function ListEditor<T extends Record<string, string>>({ items, onChange, fields, blank, addLabel }: { items: T[]; onChange: (v: T[]) => void; fields: { key: keyof T; label: string; area?: boolean }[]; blank: T; addLabel: string }) {
  const move = (i: number, d: number) => {
    const n = [...items]
    const [x] = n.splice(i, 1)
    n.splice(i + d, 0, x)
    onChange(n)
  }
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="rounded-2xl border-2 border-ink/10 bg-cream p-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-extrabold text-ink/50">#{i + 1}</span>
            <div className="flex gap-1">
              <button disabled={i === 0} onClick={() => move(i, -1)} className="rounded-full px-2 disabled:opacity-30" aria-label="Subir">
                ↑
              </button>
              <button disabled={i === items.length - 1} onClick={() => move(i, 1)} className="rounded-full px-2 disabled:opacity-30" aria-label="Bajar">
                ↓
              </button>
              <button onClick={() => onChange(items.filter((_, j) => j !== i))} className="rounded-full px-2 text-orange" aria-label="Borrar">
                ✕
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {fields.map((f) => (
              <Field key={String(f.key)} label={f.label} area={f.area} value={it[f.key]} onChange={(v) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: v } : x)))} />
            ))}
          </div>
        </div>
      ))}
      <button onClick={() => onChange([...items, { ...blank }])} className="btn btn-ghost btn-sm">
        + {addLabel}
      </button>
    </div>
  )
}

export default function AdminContent() {
  const { site } = useWorking()
  const [c, setC] = useState<SiteContent>(structuredClone(site))
  const up = <K extends keyof SiteContent>(k: K, v: Partial<SiteContent[K]>) => setC((x) => ({ ...x, [k]: Array.isArray(v) ? v : { ...(x[k] as object), ...v } }))

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Portada" hint="Lo primero que se ve al entrar" onSave={() => saveContentDraft('hero', c.hero)}>
        <Field label="Etiqueta chiquita" value={c.hero.kicker} onChange={(v) => up('hero', { kicker: v })} />
        <Field label="Título" value={c.hero.title} onChange={(v) => up('hero', { title: v })} />
        <Field label="Palabras destacadas (en rosa)" value={c.hero.highlight} onChange={(v) => up('hero', { highlight: v })} />
        <Field label="Texto" area value={c.hero.subtitle} onChange={(v) => up('hero', { subtitle: v })} />
        <Field label="Texto del botón" value={c.hero.cta} onChange={(v) => up('hero', { cta: v })} />
      </Section>

      <Section title="Cinta que se mueve" hint="Una frase por línea" onSave={() => saveContentDraft('marquee', c.marquee)}>
        <textarea
          className="input"
          rows={7}
          value={c.marquee.join('\n')}
          onChange={(e) =>
            up(
              'marquee',
              e.target.value.split('\n').map((s) => s.trimStart()),
            )
          }
          onBlur={() => up('marquee', c.marquee.filter(Boolean))}
        />
      </Section>

      <div className="lg:col-span-2">
        <Section title="Fotos de la portada" hint={`Las que se pueden arrastrar en el inicio (hasta ${MAX_PHOTOS}). La segunda es la principal, más grande y en el medio.`} onSave={() => saveContentDraft('gallery', c.gallery)}>
          <GalleryEditor items={c.gallery ?? []} onChange={(v) => up('gallery', v)} />
        </Section>
      </div>

      <Section title="Cómo funciona" onSave={() => saveContentDraft('steps', c.steps)}>
        <ListEditor items={c.steps} onChange={(v) => up('steps', v)} blank={{ title: '', text: '' }} addLabel="Agregar paso" fields={[{ key: 'title', label: 'Título' }, { key: 'text', label: 'Texto', area: true }]} />
      </Section>

      <Section title="Sobre nosotras" onSave={() => saveContentDraft('about', c.about)}>
        <Field label="Título" value={c.about.title} onChange={(v) => up('about', { title: v })} />
        <Field label="Historia" area value={c.about.text} onChange={(v) => up('about', { text: v })} />
        <Field label="Firma" value={c.about.signature} onChange={(v) => up('about', { signature: v })} />
      </Section>

      <div className="lg:col-span-2">
        <Section title="Preguntas frecuentes" onSave={() => saveContentDraft('faq', c.faq)}>
          <ListEditor items={c.faq} onChange={(v) => up('faq', v)} blank={{ q: '', a: '' }} addLabel="Agregar pregunta" fields={[{ key: 'q', label: 'Pregunta' }, { key: 'a', label: 'Respuesta', area: true }]} />
        </Section>
      </div>
    </div>
  )
}
