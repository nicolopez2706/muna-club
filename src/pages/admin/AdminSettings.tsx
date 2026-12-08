import { useEffect, useState } from 'react'
import { toast } from '../../components/Toast'
import { content, privateSettings } from '../../lib/api'
import { DEFAULT_CONTENT } from '../../lib/defaults'
import { DEMO_MODE } from '../../lib/supabase'
import type { MailSettings, SiteContent, StatusDef } from '../../lib/types'
import { useApp } from '../../store/app'
import { Field, Section } from './AdminContent'
import { saveContentDraft, useWorking } from './draft'
import { DEFAULT_STATUS_MESSAGES, fillTemplate, mailHtml, statusMessages } from '../../lib/mailTemplate'
import { STATUS_COLORS, StatusBadge } from '../../components/Status'

/** collar prices (part of "Productos y precios"; saved as a draft like the pieces) */
export function PricingSection() {
  const { site } = useWorking()
  const [pricing, setPricing] = useState<SiteContent['pricing']>(site.pricing)
  return (
    <Section title="Precios de los collares" hint="Precio final de cada collar. Las piezas (hasta 10) van incluidas." onSave={() => saveContentDraft('pricing', { ...pricing, regulable_con_pronto: false })}>
      <label className="flex cursor-pointer items-center gap-3 font-semibold">
        <input type="checkbox" className="size-5 accent-pink" checked={pricing.show_prices} onChange={(e) => setPricing({ ...pricing, show_prices: e.target.checked })} />
        Mostrar precios a los clientes
      </label>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Trenzado con dije" type="number" value={pricing.trenzado_con} onChange={(v) => setPricing({ ...pricing, trenzado_con: Number(v) })} />
        <Field label="Trenzado sin dije" type="number" value={pricing.trenzado_sin} onChange={(v) => setPricing({ ...pricing, trenzado_sin: Number(v) })} />
        <Field label="Regulable con dije" type="number" value={pricing.regulable_con} onChange={(v) => setPricing({ ...pricing, regulable_con: Number(v) })} />
        <Field label="Regulable sin dije" type="number" value={pricing.regulable_sin} onChange={(v) => setPricing({ ...pricing, regulable_sin: Number(v) })} />
      </div>
    </Section>
  )
}

/** the order statuses the shop works with: rename, recolour, add, remove, reorder */
function StatusesSection() {
  const site = useApp((s) => s.liveSite)
  const [list, setList] = useState<StatusDef[]>(site.order_statuses?.length ? site.order_statuses : DEFAULT_CONTENT.order_statuses)
  const set = (i: number, p: Partial<StatusDef>) => setList(list.map((x, j) => (j === i ? { ...x, ...p } : x)))
  const [msgOpen, setMsgOpen] = useState<string | null>(null)
  const [preview, setPreview] = useState<StatusDef | null>(null)
  const move = (i: number, d: number) => {
    const n = [...list]
    const [x] = n.splice(i, 1)
    n.splice(i + d, 0, x)
    setList(n)
  }
  return (
    <Section
      live
      title="Estados de los pedidos"
      hint="Armalos a tu manera. El primero es el que recibe cada pedido nuevo."
      onSave={async () => {
        const clean = list.filter((s) => s.label.trim()).map((s) => ({ ...s, ...statusMessages(s), label: s.label.trim() }))
        if (!clean.some((s) => s.key === 'nuevo')) throw new Error('El primer estado no se puede borrar')
        await content.save('order_statuses', clean)
        await useApp.getState().refreshSite()
      }}
    >
      <div className="space-y-2">
        {list.map((st, i) => (
          <div key={st.key} className="flex flex-wrap items-center gap-2 rounded-2xl bg-cream/70 p-2">
            <StatusBadge def={st} />
            <input className="input min-w-0 flex-1 py-2 text-base" value={st.label} onChange={(e) => set(i, { label: e.target.value })} aria-label="Nombre del estado" />
            <div className="flex gap-1">
              {STATUS_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => set(i, { color: c })} className={`size-6 rounded-full ${c} ${st.color === c ? 'ring-2 ring-blue ring-offset-1' : ''}`} aria-label="Color" />
              ))}
            </div>
            <label className="flex items-center gap-1 text-xs font-semibold text-ink/60" title="No cuenta como venta">
              <input type="checkbox" className="accent-pink" checked={!!st.cancel} onChange={(e) => set(i, { cancel: e.target.checked })} /> anulado
            </label>
            <span className="flex">
              {i > 1 && (
                <button type="button" onClick={() => move(i, -1)} className="rounded-full px-2 hover:bg-white" aria-label="Subir">
                  ↑
                </button>
              )}
              {i > 0 && i < list.length - 1 && (
                <button type="button" onClick={() => move(i, 1)} className="rounded-full px-2 hover:bg-white" aria-label="Bajar">
                  ↓
                </button>
              )}
              {st.key !== 'nuevo' && (
                <button type="button" onClick={() => setList(list.filter((_, j) => j !== i))} className="rounded-full px-2 hover:bg-white" aria-label="Borrar estado">
                  🗑️
                </button>
              )}
            </span>
            {st.key !== 'nuevo' && (
              <button type="button" onClick={() => setMsgOpen(msgOpen === st.key ? null : st.key)} className="basis-full text-left text-sm font-semibold text-blue">
                {msgOpen === st.key ? '▾' : '▸'} Mensajes al cliente
                <span className="font-normal text-ink/55">
                  {' '}
                  · mail {statusMessages(st).mail?.on ? 'sí' : 'no'} · WhatsApp {statusMessages(st).wa ? 'sí' : 'no'}
                </span>
              </button>
            )}
            {msgOpen === st.key && <StatusMessagesEditor st={st} onChange={(p) => set(i, p)} onPreview={() => setPreview(st)} />}
          </div>
        ))}
      </div>
      <button type="button" onClick={() => setList([...list, { key: `st_${Date.now().toString(36)}`, label: 'Nuevo estado', color: 'bg-blush' }])} className="btn btn-ghost btn-sm">
        + Agregar estado
      </button>
      {preview && <MailPreview st={preview} onClose={() => setPreview(null)} />}
      <p className="text-xs text-ink/50">Si borrás un estado que tienen pedidos, esos pedidos se muestran como "{list[0]?.label}" hasta que les cambies el estado.</p>
    </Section>
  )
}

const EXAMPLE = { nombre: 'Sofi', mascota: 'Balu', codigo: 'OC-7K2QD', estado: '' }
const BLANK_STATUS_MAIL = { on: false, subject: 'Novedades de tu pedido {codigo}', title: 'Tu pedido está: {estado}', text: 'Hola {nombre}, tu pedido {codigo} ahora está "{estado}".' }

/** the mail and the WhatsApp text a status sends to the customer */
function StatusMessagesEditor({ st, onChange, onPreview }: { st: StatusDef; onChange: (p: Partial<StatusDef>) => void; onPreview: () => void }) {
  const msgs = statusMessages(st)
  const mail = msgs.mail ?? BLANK_STATUS_MAIL
  const setMail = (p: Partial<typeof mail>) => onChange({ mail: { ...mail, ...p } })
  return (
    <div className="basis-full space-y-3 rounded-2xl bg-white p-3 text-sm">
      <label className="flex cursor-pointer items-center gap-2 font-semibold">
        <input type="checkbox" className="size-4 accent-pink" checked={mail.on} onChange={(e) => setMail({ on: e.target.checked })} />
        Mandarle un mail al cliente cuando el pedido pasa a este estado
      </label>
      {mail.on && (
        <>
          <Field label="Asunto" value={mail.subject} onChange={(v) => setMail({ subject: v })} />
          <Field label="Título grande" value={mail.title} onChange={(v) => setMail({ title: v })} />
          <Field label="Texto" area value={mail.text} onChange={(v) => setMail({ text: v })} />
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="size-4 accent-pink" checked={!!msgs.review} onChange={(e) => onChange({ review: e.target.checked })} />
            Botón para que deje su opinión (en vez de "Ver mi pedido")
          </label>
          <button type="button" onClick={onPreview} className="btn btn-ghost btn-sm">
            👀 Ver cómo queda el mail
          </button>
        </>
      )}
      <label className="flex cursor-pointer items-center gap-2 font-semibold">
        <input type="checkbox" className="size-4 accent-pink" checked={!!msgs.wa} onChange={(e) => onChange({ wa: e.target.checked ? (DEFAULT_STATUS_MESSAGES.listo.wa as string) : '' })} />
        Mostrar en el pedido un botón para avisarle por WhatsApp
      </label>
      {!!msgs.wa && <Field label="Mensaje de WhatsApp (prearmado)" area value={msgs.wa} onChange={(v) => onChange({ wa: v })} />}
      <p className="text-xs text-ink/55">
        Podés usar {'{nombre}'}, {'{mascota}'}, {'{codigo}'} y {'{estado}'}: se reemplazan solos con los datos de cada pedido.
      </p>
    </div>
  )
}

function MailPreview({ st, onClose }: { st: StatusDef; onClose: () => void }) {
  const mail = statusMessages(st).mail ?? BLANK_STATUS_MAIL
  const vars = { ...EXAMPLE, estado: st.label }
  const html = mailHtml({
    siteUrl: location.origin,
    code: vars.codigo,
    title: fillTemplate(mail.title, vars),
    text: fillTemplate(mail.text, vars),
    whatsapp: statusMessages(st).wa ? { label: 'Coordinar por WhatsApp', url: '#' } : undefined,
    cta: { label: statusMessages(st).review ? '⭐ Dejar mi opinión' : 'Ver mi pedido', url: '#' },
  })
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4" onClick={onClose}>
      <div className="card w-full max-w-xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            <p className="text-xs text-ink/55">Asunto (ejemplo con un pedido de prueba)</p>
            <p className="truncate font-bold">{fillTemplate(mail.subject, vars)}</p>
          </div>
          <button onClick={onClose} className="btn btn-ghost btn-sm">
            Cerrar
          </button>
        </div>
        <iframe title="Vista previa del mail" srcDoc={html} className="h-[70vh] w-full bg-cream" />
      </div>
    </div>
  )
}

const BLANK_MAIL: MailSettings = { enabled: false, sender: '', password: '', host: 'smtp.gmail.com', port: 465, notify_to: '', on_new_order: true, on_status: true }

function MailSection() {
  const [m, setM] = useState<MailSettings | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    privateSettings
      .getMail()
      .then((v) => setM({ ...BLANK_MAIL, ...(v ?? {}) }))
      .catch(() => setM(BLANK_MAIL))
  }, [])
  if (!m) return null
  const set = (p: Partial<MailSettings>) => setM({ ...m, ...p })
  return (
    <Section live title="Mails automáticos" hint="La clave solo la ven los admins." onSave={() => privateSettings.saveMail(m)}>
      <label className="flex cursor-pointer items-center gap-3 font-semibold">
        <input type="checkbox" className="size-5 accent-pink" checked={m.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
        Mandar mails automáticos
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Remitente (tu Gmail)" type="email" value={m.sender} onChange={(v) => set({ sender: v.trim() })} />
        <div>
          <label className="label" htmlFor="mpw">Clave de aplicación</label>
          <input id="mpw" type="password" autoComplete="new-password" className="input" value={m.password} onChange={(e) => set({ password: e.target.value.replace(/\s/g, '') })} placeholder="16 letras de Google" />
        </div>
        <Field label="Avisos de pedidos nuevos a" type="email" value={m.notify_to} onChange={(v) => set({ notify_to: v.trim() })} />
      </div>
      <details className="rounded-2xl bg-ink/[.03] px-4 py-3 text-sm">
        <summary className="cursor-pointer font-bold">Opciones avanzadas</summary>
        <p className="mt-2 text-ink/60">Con Gmail normal no toques nada. Si usás otro correo (Outlook, el de tu dominio…), poné los datos de envío que te da ese servicio.</p>
        <div className="mt-3 grid grid-cols-[1fr_90px] gap-2">
          <Field label="Servidor" value={m.host} onChange={(v) => set({ host: v.trim() })} />
          <Field label="Puerto" type="number" value={m.port} onChange={(v) => set({ port: Number(v) || 465 })} />
        </div>
        <p className="mt-3 text-ink/60">Si el remitente es un alias ("Enviar como") de otro Gmail, poné acá ese otro Gmail; la clave de aplicación es la de esa cuenta.</p>
        <div className="mt-2">
          <Field label="Cuenta que inicia sesión (opcional)" type="email" value={m.login ?? ''} onChange={(v) => set({ login: v.trim() })} />
        </div>
      </details>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-pink" checked={m.on_new_order} onChange={(e) => set({ on_new_order: e.target.checked })} />
        Pedido nuevo: confirmación al cliente y aviso a la tienda
      </label>
      <label className="flex cursor-pointer items-center gap-3">
        <input type="checkbox" className="size-5 accent-pink" checked={m.on_status} onChange={(e) => set({ on_status: e.target.checked })} />
        Cambio de estado: aviso al cliente
      </label>
      <button
        type="button"
        disabled={busy}
        className="btn btn-ghost btn-sm"
        onClick={async () => {
          setBusy(true)
          try {
            await privateSettings.saveMail(m)
            const r = await privateSettings.testMail()
            toast(/sent|ok/i.test(r) ? `Te mandamos un mail de prueba a ${m.sender}` : r, /sent|ok/i.test(r) ? 'ok' : 'error')
          } catch (e) {
            toast((e as Error).message, 'error')
          } finally {
            setBusy(false)
          }
        }}
      >
        {busy ? 'Probando…' : 'Mandar mail de prueba'}
      </button>
      <details className="rounded-2xl bg-cream/70 p-4 text-sm text-ink/70">
        <summary className="cursor-pointer font-bold text-ink">¿Cómo saco la clave de aplicación de Gmail?</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Entrá a myaccount.google.com con el Gmail que va a mandar los mails.</li>
          <li>Seguridad → activá la Verificación en dos pasos (si no la tenés).</li>
          <li>Buscá "Contraseñas de aplicaciones", creá una llamada "Muna" y copiá las 16 letras acá.</li>
        </ol>
      </details>
      {DEMO_MODE && <p className="text-sm text-orange">Los mails funcionan con Supabase conectado.</p>}
    </Section>
  )
}

function TrackingSection() {
  const site = useApp((s) => s.liveSite)
  const [t, setT] = useState(site.tracking ?? { ga_id: '', pixel_id: '' })
  return (
    <Section
      live
      title="Google Analytics y Meta Pixel"
      hint="Opcional: para medir visitas y anuncios. Dejalo vacío si no los usás."
      onSave={async () => {
        await content.save('tracking', { ga_id: t.ga_id.trim(), pixel_id: t.pixel_id.trim() })
        await useApp.getState().refreshSite()
      }}
    >
      <Field label="ID de Google Analytics (G-XXXXXXX)" value={t.ga_id} onChange={(v) => setT({ ...t, ga_id: v })} />
      <Field label="ID de Meta Pixel (solo números)" value={t.pixel_id} onChange={(v) => setT({ ...t, pixel_id: v.replace(/\D/g, '') })} />
    </Section>
  )
}

export default function AdminSettings() {
  const { site } = useWorking()
  const [contact, setContact] = useState(site.contact)
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Contacto" hint="A dónde llegan los pedidos" onSave={() => saveContentDraft('contact', contact)}>
        <Field label="WhatsApp (con código de país, sin +)" value={contact.whatsapp} onChange={(v) => setContact({ ...contact, whatsapp: v.replace(/\D/g, '') })} />
        <Field label="Email" type="email" value={contact.email} onChange={(v) => setContact({ ...contact, email: v })} />
        <Field label="Instagram (usuario)" value={contact.instagram} onChange={(v) => setContact({ ...contact, instagram: v })} />
        <Field label="Ciudad" value={contact.city} onChange={(v) => setContact({ ...contact, city: v })} />
      </Section>
      <StatusesSection />
      <MailSection />
      <TrackingSection />
    </div>
  )
}
