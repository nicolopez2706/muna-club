import { useEffect, useMemo, useState } from 'react'
import Loader from '../../components/Loader'
import CollarSketch from '../../components/CollarSketch'
import Modal from '../../components/Modal'
import { StatusBadge, statusDef, useStatuses } from '../../components/Status'
import { toast } from '../../components/Toast'
import { orders as api, newOrderCode } from '../../lib/api'
import { DEFAULT_DESIGN } from '../../lib/defaults'
import { money, parseWhatsApp, styleName, whatsappLink } from '../../lib/order'
import { fillTemplate, statusMessages } from '../../lib/mailTemplate'
import type { CatalogItem, CollarDesign, Order } from '../../lib/types'
import { useApp } from '../../store/app'

const SOURCE: Record<string, string> = { web: '🌐 Web', manual: '✍️ Manual', whatsapp: '💬 WhatsApp' }
const day = (d: string) => new Date(d).toLocaleString('es-AR', { dateStyle: 'medium', timeStyle: 'short' })
const waNumber = (p: string) => {
  const d = p.replace(/\D/g, '')
  return d.startsWith('54') ? d : `549${d}`
}

/** sale made outside the web, typed by hand or read from a pasted WhatsApp message */
function ManualForm({ initial, onDone }: { initial?: Partial<ReturnType<typeof parseWhatsApp>> & { summary?: string }; onDone: () => void }) {
  const statuses = useStatuses()
  const site = useApp((s) => s.liveSite)
  const [f, setF] = useState({
    name: initial?.name ?? '',
    phone: initial?.phone ?? '',
    email: initial?.email ?? '',
    pet: initial?.pet ?? '',
    style: (initial?.style ?? 'trenzado') as CollarDesign['style'],
    dije: initial?.dije ?? true,
    neck: initial?.neck ? String(initial.neck) : '',
    total: initial?.total ? String(initial.total) : '',
    date: new Date().toISOString().slice(0, 10),
    status: statuses[0].key,
    detail: initial?.summary ?? '',
  })
  const [busy, setBusy] = useState(false)
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }))
  const priceFor = (style: CollarDesign['style'], dije: boolean) => (style === 'trenzado' ? (dije ? site.pricing.trenzado_con : site.pricing.trenzado_sin) : dije ? site.pricing.regulable_con : site.pricing.regulable_sin)
  return (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!f.name.trim()) return toast('Poné el nombre del cliente', 'error')
        setBusy(true)
        try {
          const total = Number(f.total.replace(/\D/g, '')) || priceFor(f.style, f.dije)
          const design = { ...DEFAULT_DESIGN, style: f.style, dije: f.dije, neck_cm: Number(f.neck.replace(',', '.')) || DEFAULT_DESIGN.neck_cm, neck_set: !!f.neck }
          const summary =
            f.detail.trim() ||
            [`Venta cargada a mano`, `Cliente: ${f.name}${f.phone ? ` · ${f.phone}` : ''}`, f.pet && `Mascota: ${f.pet}`, `Collar: ${styleName(f.style)} ${f.dije ? 'con dije' : 'sin dije'}`, f.neck && `Cuello: ${f.neck} cm`, `Precio: ${money(total)}`].filter(Boolean).join('\n')
          // noon of the chosen day, so the date never slips because of the time zone
          const created_at = new Date(`${f.date}T12:00:00`).toISOString()
          await api.createManual({
            code: initial?.code || newOrderCode(),
            source: initial?.summary ? 'whatsapp' : 'manual',
            status: f.status,
            customer_snapshot: { full_name: f.name.trim(), phone: f.phone.trim() || null, email: f.email.trim() },
            pet_snapshot: f.pet ? { name: f.pet.trim() } : null,
            design,
            summary,
            total,
            created_at,
          })
          toast('Venta cargada ✨')
          onDone()
        } catch (err) {
          toast((err as Error).message, 'error')
        } finally {
          setBusy(false)
        }
      }}
    >
      <Input label="Cliente" value={f.name} onChange={(v) => set({ name: v })} />
      <Input label="WhatsApp" value={f.phone} onChange={(v) => set({ phone: v })} inputMode="tel" />
      <Input label="Email (opcional)" value={f.email} onChange={(v) => set({ email: v })} type="email" />
      <Input label="Mascota (opcional)" value={f.pet} onChange={(v) => set({ pet: v })} />
      <div className="sm:col-span-2">
        <span className="label">Collar</span>
        <div className="flex flex-wrap gap-2">
          {(['trenzado', 'cuentas'] as const).map((s) => (
            <button type="button" key={s} className="chip" data-on={f.style === s} onClick={() => set({ style: s })}>
              {styleName(s)}
            </button>
          ))}
          <button type="button" className="chip" data-on={f.dije} onClick={() => set({ dije: !f.dije })}>
            {f.dije ? 'Con dije' : 'Sin dije'}
          </button>
        </div>
      </div>
      <Input label="Cuello (cm)" value={f.neck} onChange={(v) => set({ neck: v })} inputMode="decimal" />
      <Input label={`Total (vacío = ${money(priceFor(f.style, f.dije))})`} value={f.total} onChange={(v) => set({ total: v })} inputMode="numeric" />
      <Input label="Fecha" value={f.date} onChange={(v) => set({ date: v })} type="date" />
      <div>
        <label className="label" htmlFor="mst">Estado</label>
        <select id="mst" className="input text-base" value={f.status} onChange={(e) => set({ status: e.target.value })}>
          {statuses.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="mdt">Detalle</label>
        <textarea id="mdt" className="input text-sm" rows={4} value={f.detail} onChange={(e) => set({ detail: e.target.value })} placeholder="Colores, piezas, lo que pidió…" />
      </div>
      <button className="btn btn-primary sm:col-span-2" disabled={busy}>
        {busy ? 'Guardando…' : 'Cargar venta'}
      </button>
    </form>
  )
}

function Input({ label, value, onChange, type = 'text', inputMode }: { label: string; value: string; onChange: (v: string) => void; type?: string; inputMode?: 'tel' | 'decimal' | 'numeric' }) {
  const id = `f-${label.replace(/\W/g, '')}`
  return (
    <div>
      <label className="label" htmlFor={id}>
        {label}
      </label>
      <input id={id} type={type} inputMode={inputMode} className="input text-base" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  )
}

/** the order text, with a small drawing of the collar next to the list of pieces */
function OrderSummary({ order, byId }: { order: Order; byId: Record<string, CatalogItem> }) {
  const text = order.summary.replace(/\*/g, '') || 'Sin detalle'
  const at = text.indexOf('Piezas necesarias:')
  const end = at < 0 ? -1 : text.indexOf('\n\n', at)
  const before = at < 0 ? text : text.slice(0, at)
  const pieces = at < 0 ? '' : text.slice(at, end < 0 ? undefined : end)
  const after = at < 0 || end < 0 ? '' : text.slice(end)
  const sketch = order.design && Object.keys(byId).length > 0 ? <CollarSketch design={order.design} byId={byId} width={280} /> : null
  return (
    <div className="rounded-2xl bg-cream p-4 text-sm">
      <pre className="font-sans whitespace-pre-wrap">{before.trimEnd()}</pre>
      {(pieces || sketch) && (
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <pre className="min-w-40 font-sans whitespace-pre-wrap">{pieces}</pre>
          {sketch && (
            <figure className="rounded-2xl bg-white p-2 shadow-sm">
              {sketch}
              <figcaption className="text-center text-[11px] text-ink/45">Así lo armó (de izquierda a derecha)</figcaption>
            </figure>
          )}
        </div>
      )}
      {after.trim() && <pre className="mt-3 font-sans whitespace-pre-wrap">{after.trim()}</pre>}
    </div>
  )
}

export default function AdminOrders() {
  const site = useApp((s) => s.liveSite)
  const catalogById = useApp((s) => s.catalogById)
  const statuses = useStatuses()
  const [list, setList] = useState<Order[] | null>(null)
  const [filter, setFilter] = useState<string>('todos')
  const [trash, setTrash] = useState(false)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [manual, setManual] = useState<null | { initial?: Parameters<typeof ManualForm>[0]['initial'] }>(null)
  const [paste, setPaste] = useState<string | null>(null)

  const load = () => api.all().then(setList).catch((e) => (setList([]), toast(e.message, 'error')))
  useEffect(() => {
    load()
  }, [])

  const active = useMemo(() => (list ?? []).filter((o) => !!o.deleted_at === trash), [list, trash])
  const shown = active.filter((o) => {
    if (filter !== 'todos' && statusDef(statuses, o.status).key !== filter) return false
    if (!q.trim()) return true
    const c = o.customer_snapshot ?? {}
    return [o.code, c.full_name, c.email, c.phone, o.pet_snapshot?.name].some((v) => v?.toLowerCase().includes(q.trim().toLowerCase()))
  })
  const counts = active.reduce<Record<string, number>>((acc, o) => {
    const k = statusDef(statuses, o.status).key
    acc[k] = (acc[k] ?? 0) + 1
    return acc
  }, {})

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      toast(ok)
      load()
    } catch (e) {
      toast((e as Error).message, 'error')
    }
  }

  function readPaste() {
    const text = paste ?? ''
    const p = parseWhatsApp(text)
    if (!p.looksLikeOrder) return toast('No encontré un pedido en ese texto', 'error')
    const found = p.code && list?.find((o) => o.code === p.code)
    setPaste(null)
    if (found) {
      setTrash(!!found.deleted_at)
      setFilter('todos')
      setQ(p.code!)
      setOpen(found.id)
      return toast(`${p.code} ya estaba cargado: te lo muestro`)
    }
    setManual({ initial: { ...p, summary: text.trim() } })
  }

  if (!list) return <Loader />
  const trashed = list.filter((o) => o.deleted_at).length

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button className="chip" data-on={!trash} onClick={() => setTrash(false)}>
            Pedidos
          </button>
          <button className="chip" data-on={trash} onClick={() => setTrash(true)}>
            🗑️ Papelera ({trashed})
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setPaste('')} className="btn btn-ghost btn-sm">
            💬 Pegar WhatsApp
          </button>
          <button onClick={() => setManual({})} className="btn btn-primary btn-sm">
            + Venta manual
          </button>
        </div>
      </div>
      <input className="input mt-4 text-base" placeholder="Buscar por código (OC-…), nombre, email, teléfono o mascota" value={q} onChange={(e) => setQ(e.target.value)} />
      {!trash && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button className="chip" data-on={filter === 'todos'} onClick={() => setFilter('todos')}>
            Todos ({active.length})
          </button>
          {statuses.map((s) => (
            <button key={s.key} className="chip" data-on={filter === s.key} onClick={() => setFilter(s.key)}>
              {s.label} ({counts[s.key] ?? 0})
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 && <p className="card mt-6 p-8 text-center text-ink/60">{trash ? 'La papelera está vacía.' : 'No hay pedidos acá todavía.'}</p>}
      <div className="mt-6 space-y-4">
        {shown.map((o) => {
          const c = o.customer_snapshot ?? {}
          const st = statusDef(statuses, o.status)
          return (
            <div key={o.id} className="card overflow-hidden">
              <button onClick={() => setOpen(open === o.id ? null : o.id)} className="flex w-full flex-wrap items-center justify-between gap-3 p-5 text-left">
                <div className="min-w-0">
                  <p className="text-xl font-extrabold">
                    {c.full_name || c.email || 'Sin nombre'} {o.pet_snapshot?.name && <span className="font-semibold text-ink/50">· {o.pet_snapshot.name}</span>}
                  </p>
                  <p className="text-sm text-ink/60">
                    <b className="text-ink/80">{o.code ?? '—'}</b> · {SOURCE[o.source ?? 'web']} · {day(o.created_at)}
                    {o.design && ` · ${styleName(o.design.style)}`}
                    {o.total > 0 && ` · ${money(o.total, site.pricing.currency)}`}
                    {o.discount_code && <span className="ml-1 rounded-full bg-teal/20 px-2 py-0.5 text-xs font-bold text-ink/70">🏷️ {o.discount_code}{Number(o.discount) > 0 && ` -${money(Number(o.discount), site.pricing.currency)}`}</span>}
                  </p>
                </div>
                <StatusBadge def={st} />
              </button>
              {open === o.id && (
                <div className="grid gap-6 border-t border-ink/5 p-5 md:grid-cols-[1.4fr_1fr]">
                  <OrderSummary order={o} byId={catalogById} />
                  <div className="space-y-4">
                    {!trash && (
                      <div>
                        <label className="label" htmlFor={`st-${o.id}`}>Estado</label>
                        <select id={`st-${o.id}`} className="input text-base" value={st.key} onChange={(e) => {
                            const label = statusDef(statuses, e.target.value).label
                            act(async () => {
                              const mail = await api.setStatus(o.id, e.target.value)
                              if (mail) setTimeout(() => toast(mail, mail.startsWith('No se') ? 'error' : 'ok'), 1800)
                            }, `Pedido ${o.code ?? ''} → ${label}`)
                          }}>
                          {statuses.map((s) => (
                            <option key={s.key} value={s.key}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label className="label" htmlFor={`nt-${o.id}`}>Nota interna (no la ve el cliente)</label>
                      <textarea
                        id={`nt-${o.id}`}
                        className="input text-sm"
                        rows={2}
                        defaultValue={o.admin_note ?? ''}
                        onBlur={(e) => e.target.value !== (o.admin_note ?? '') && act(() => api.update(o.id, { admin_note: e.target.value }), 'Nota guardada')}
                      />
                    </div>
                    {!trash && statusMessages(st).wa && (
                      c.phone ? (
                        <a
                          className="btn btn-primary w-full"
                          style={{ background: '#25D366' }}
                          target="_blank"
                          rel="noreferrer"
                          href={whatsappLink(waNumber(c.phone), fillTemplate(statusMessages(st).wa!, { nombre: (c.full_name ?? '').split(' ')[0], mascota: o.pet_snapshot?.name ?? 'tu mascota', codigo: o.code ?? '', estado: st.label }))}
                        >
                          📲 Avisarle por WhatsApp ({st.label})
                        </a>
                      ) : (
                        <p className="rounded-2xl bg-cream p-3 text-sm text-ink/60">Este cliente no cargó WhatsApp en su cuenta: escribile por email.</p>
                      )
                    )}
                    {c.phone && (
                      <a className="btn btn-ghost btn-sm w-full" target="_blank" rel="noreferrer" href={whatsappLink(waNumber(c.phone), `¡Hola ${c.full_name ?? ''}! Te escribo de Muna Club por tu pedido ${o.code ?? ''} 🐾`)}>
                        Escribirle por WhatsApp
                      </a>
                    )}
                    {c.email && (
                      <a className="btn btn-ghost btn-sm w-full" href={`mailto:${c.email}?subject=${encodeURIComponent(`Tu pedido ${o.code ?? ''} de Muna Club`)}`}>
                        Escribirle por email
                      </a>
                    )}
                    {trash ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => act(() => api.restore(o.id), 'Pedido restaurado')} className="btn btn-blue btn-sm">
                          Restaurar
                        </button>
                        <button onClick={() => confirm('¿Borrarlo para siempre? No se puede deshacer.') && act(() => api.destroy(o.id), 'Borrado para siempre')} className="btn btn-ghost btn-sm text-orange">
                          Borrar para siempre
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => act(() => api.trash(o.id), 'Pedido a la papelera')} className="w-full text-sm font-semibold text-orange">
                        Mandar a la papelera
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>

      <Modal open={!!manual} onClose={() => setManual(null)} title={manual?.initial?.summary ? 'Venta desde WhatsApp' : 'Venta manual'}>
        {manual && (
          <ManualForm
            initial={manual.initial}
            onDone={() => {
              setManual(null)
              load()
            }}
          />
        )}
      </Modal>
      <Modal open={paste !== null} onClose={() => setPaste(null)} title="Pegar mensaje de WhatsApp">
        <p className="text-sm text-ink/60">Copiá el mensaje del pedido (el que empieza con "Nuevo pedido Muna Club") y pegalo acá. Si ya está cargado por su código OC te lo muestro; si no, lo cargamos.</p>
        <textarea className="input mt-3 text-sm" rows={8} value={paste ?? ''} onChange={(e) => setPaste(e.target.value)} placeholder="🐾 Nuevo pedido Muna Club · OC-XXXXX…" />
        <button onClick={readPaste} className="btn btn-primary mt-3 w-full" disabled={!paste?.trim()}>
          Leer mensaje
        </button>
      </Modal>
    </div>
  )
}
