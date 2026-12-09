// Supabase Edge Function "notify": the automatic emails of Muna Club.
// Uses the sender + app password saved in the admin panel (Ajustes > Mails automáticos).
// Create it in Supabase > Edge Functions > Deploy a new function > Via editor, name: notify,
// paste this file and deploy. Nothing else to configure.
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: string, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

// MAIL TEMPLATE START — this block is copied as-is into supabase/functions/notify/index.ts (keep it dependency-free)
interface MailParts {
  siteUrl: string
  title: string
  text: string
  code?: string
  /** extra block in a soft box (order detail) */
  detail?: string
  cta?: { label: string; url: string }
  whatsapp?: { label: string; url: string }
  accent?: string
}

const escHtml = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]!)

/** Fills {nombre}, {mascota}, {codigo}, {estado} in a message written in the panel. */
function fillTemplate(t: string, vars: Record<string, string>) {
  return t.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
}

/** Branded, email-client-safe HTML (tables + inline styles). */
function mailHtml(p: MailParts) {
  const site = p.siteUrl.replace(/\/+$/, '')
  const accent = p.accent || '#FF87EB'
  const paras = p.text
    .split(/\n{2,}/)
    .map((x) => `<p style="margin:0 0 14px">${escHtml(x).replace(/\n/g, '<br>')}</p>`)
    .join('')
  const button = (b: { label: string; url: string }, bg: string) =>
    `<a href="${escHtml(b.url)}" style="display:inline-block;background:${bg};color:#ffffff;text-decoration:none;font-weight:800;font-size:16px;padding:14px 26px;border-radius:999px;margin:6px 6px 0 0">${escHtml(b.label)}</a>`
  return `<!doctype html><html><body style="margin:0;padding:0;background:#fff7f2">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff7f2;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:28px;overflow:hidden;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2b1838">
<tr><td style="padding:26px 28px 18px" align="left"><img src="${site}/brand/logo-muna.png" alt="muna" height="38" style="display:block;height:38px;border:0"></td></tr>
<tr><td style="background:${accent};padding:30px 28px">
${p.code ? `<span style="display:inline-block;background:#ffffff;color:#2b1838;font-weight:800;font-size:13px;padding:5px 12px;border-radius:999px;margin-bottom:12px">Pedido ${escHtml(p.code)}</span>` : ''}
<h1 style="margin:0;font-size:28px;line-height:1.15;color:#ffffff;font-weight:800">${escHtml(p.title)}</h1>
</td></tr>
<tr><td style="padding:26px 28px 8px;font-size:16px;line-height:1.6">${paras}
${p.detail ? `<div style="background:#fff7f2;border-radius:18px;padding:16px 18px;margin:8px 0 18px;font-size:14px;line-height:1.55;white-space:pre-wrap">${escHtml(p.detail)}</div>` : ''}
${p.whatsapp || p.cta ? `<div style="margin:6px 0 10px">${p.whatsapp ? button(p.whatsapp, '#25D366') : ''}${p.cta ? button(p.cta, '#465AE1') : ''}</div>` : ''}
</td></tr>
<tr><td style="padding:18px 28px 26px;font-size:13px;color:#8a7d92">Muna Club · Collares hechos a mano para mascotas con mucha personalidad 🐾<br><a href="${site}" style="color:#465AE1">${escHtml(site.replace(/^https?:\/\//, ''))}</a></td></tr>
</table></td></tr></table></body></html>`
}

interface StatusMessages {
  mail?: { on: boolean; subject: string; title: string; text: string }
  wa?: string
  /** the mail's main button asks for a review instead of "see my order" */
  review?: boolean
}

/** Messages for the built-in statuses; the panel can change them per status. */
const DEFAULT_STATUS_MESSAGES: Record<string, StatusMessages> = {
  confirmado: {
    mail: {
      on: true,
      subject: '¡Confirmamos tu pedido {codigo}! 🐾',
      title: '¡Tu pedido está confirmado!',
      text: 'Hola {nombre}, ¡qué alegría! Ya confirmamos tu pedido {codigo}.\n\nEn breve empezamos a armar el collar de {mascota}, cuenta por cuenta. Te vamos avisando por acá cada paso.',
    },
  },
  en_produccion: {
    mail: {
      on: true,
      subject: 'Manos a la obra: estamos armando el collar de {mascota} ✨',
      title: '¡Empezamos a preparar tu collar!',
      text: 'Hola {nombre}, ya tenemos todas las piezas sobre la mesa y estamos armando a mano el collar de {mascota}.\n\nCada cuenta se elige y se enhebra una por una, así que le estamos poniendo todo el amor. Te avisamos apenas esté listo.',
    },
  },
  listo: {
    mail: {
      on: true,
      subject: '¡El collar de {mascota} está listo! 🎉',
      title: '¡Tu pedido está listo!',
      text: 'Hola {nombre}, ¡terminamos! El collar de {mascota} ya está listo y esperando a su dueño.\n\nEscribinos por WhatsApp o respondé este mail para coordinar el envío o el retiro.',
    },
    wa: '¡Hola {nombre}! 🐾 Te escribimos de Muna Club: el collar de {mascota} (pedido {codigo}) ya está listo 🎉 ¿Cómo preferís recibirlo? Coordinemos la entrega.',
  },
  entregado: {
    review: true,
    mail: {
      on: true,
      subject: '¡Gracias por sumarte al club! 💛',
      title: '¡Que lo disfruten mucho!',
      text: 'Hola {nombre}, esperamos que a {mascota} le quede hermoso su collar nuevo.\n\nSi te gustó, nos ayudás un montón contándonos qué te pareció: es un minuto, tocando el botón de abajo. ¡Y mandanos una foto, nos encanta verlos!',
    },
  },
  cancelado: {
    mail: {
      on: false,
      subject: 'Tu pedido {codigo} fue cancelado',
      title: 'Cancelamos tu pedido',
      text: 'Hola {nombre}, tu pedido {codigo} quedó cancelado. Si fue un error o querés retomarlo, escribinos y lo vemos juntos.',
    },
  },
}

/** the messages a status uses: its own if set in the panel, else the built-in ones for its key */
function statusMessages(st: { key: string } & StatusMessages): StatusMessages {
  const d = DEFAULT_STATUS_MESSAGES[st.key] ?? {}
  return { mail: st.mail ?? d.mail, wa: st.wa ?? d.wa, review: st.review ?? d.review }
}
// MAIL TEMPLATE END

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { type, order_id, site_url } = await req.json()
    const siteUrl = typeof site_url === 'string' && /^https:\/\/(www\.)?munaclub\.com\.ar$/.test(site_url) ? site_url : 'https://munaclub.com.ar'
    const url = Deno.env.get('SUPABASE_URL')!
    // the caller's own permissions decide what they can trigger
    const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    // the service key only reads the mail settings and the statuses
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

    const { data: isAdmin } = await caller.rpc('is_admin')
    const { data: cfgRow } = await admin.from('private_settings').select('value').eq('key', 'mail').maybeSingle()
    const cfg = cfgRow?.value as { enabled: boolean; sender: string; login?: string; password: string; host: string; port: number; notify_to: string; on_new_order: boolean; on_status: boolean } | undefined
    if (!cfg?.sender || !cfg?.password) return reply('Falta configurar el remitente y la clave', 400)

    const mailer = nodemailer.createTransport({ host: cfg.host || 'smtp.gmail.com', port: cfg.port || 465, secure: (cfg.port || 465) === 465, auth: { user: cfg.login || cfg.sender, pass: cfg.password } })
    const from = `Muna Club <${cfg.sender}>`
    const send = (to: string, subject: string, text: string, html: string) => mailer.sendMail({ from, to, subject, text, html, replyTo: cfg.notify_to || cfg.sender })

    if (type === 'test') {
      if (!isAdmin) return reply('Solo admins', 403)
      await send(cfg.sender, 'Prueba de Muna Club ✔', 'Si te llegó este mail, los avisos automáticos funcionan.', mailHtml({ siteUrl, title: '¡Funciona!', text: 'Si te llegó este mail, los avisos automáticos de la web están listos.' }))
      return reply('sent')
    }
    if (!cfg.enabled) return reply('mails apagados')

    const { data: order } = await caller.from('orders').select('*').eq('id', order_id).single()
    if (!order) return reply('pedido no encontrado', 404)
    const text = String(order.summary ?? '').replace(/\*/g, '')
    // web orders: the customer's real (confirmed) account email, never a typed one, so nobody can use the shop's Gmail to write to strangers
    let customer = order.customer_snapshot?.email as string | undefined
    if (order.source !== 'manual' && order.user_id) customer = (await admin.auth.admin.getUserById(order.user_id)).data.user?.email ?? undefined
    const code = order.code ?? ''
    const name = String(order.customer_snapshot?.full_name ?? '').trim().split(/\s+/)[0] ?? ''

    if (type === 'order_created' && cfg.on_new_order) {
      // once per order, right after it was made (calling it again sends nothing)
      if (order.mailed_at || Date.now() - new Date(order.created_at).getTime() > 15 * 60e3) return reply('ya avisado')
      const { data: claimed } = await admin.from('orders').update({ mailed_at: new Date().toISOString() }).eq('id', order.id).is('mailed_at', null).select('id')
      if (!claimed?.length) return reply('ya avisado')
      const shop = cfg.notify_to || cfg.sender
      await send(shop, `🐾 Pedido nuevo ${code}: collar para ${order.pet_snapshot?.name ?? 'una mascota'}`, text, mailHtml({ siteUrl, code, title: 'Entró un pedido nuevo', text: 'Lo podés ver y cambiarle el estado desde el panel.', detail: text, cta: { label: 'Abrir el panel', url: `${siteUrl}/admin/pedidos` }, accent: '#465AE1' }))
      if (customer) await send(customer, `Recibimos tu pedido ${code} 🐾`, text, mailHtml({ siteUrl, code, title: '¡Recibimos tu pedido!', text: `Hola${name ? ` ${name}` : ''}, gracias por elegir Muna Club. Ya tenemos tu diseño: en breve te escribimos para confirmarlo.`, detail: text, cta: { label: 'Ver mi pedido', url: `${siteUrl}/cuenta` } }))
      return reply('sent')
    }
    if (type === 'status_changed' && cfg.on_status) {
      if (!isAdmin) return reply('Solo admins', 403)
      if (!customer) return reply('el cliente no tiene email')
      const [{ data: st }, { data: contact }] = await Promise.all([
        admin.from('site_content').select('value').eq('key', 'order_statuses').maybeSingle(),
        admin.from('site_content').select('value').eq('key', 'contact').maybeSingle(),
      ])
      const list = (st?.value as ({ key: string; label: string } & StatusMessages)[] | undefined) ?? []
      const def = list.find((s) => s.key === order.status) ?? { key: order.status, label: order.status }
      const msg = statusMessages(def).mail
      if (!msg?.on) return reply('este estado no manda mail')
      const vars = { nombre: name || '', mascota: order.pet_snapshot?.name ?? 'tu mascota', codigo: code, estado: def.label ?? order.status }
      const fill = (t: string) => fillTemplate(t, vars).replace(/\s+([,!.])/g, '$1').replace(/Hola ,/g, 'Hola,')
      const shopWa = String((contact?.value as { whatsapp?: string } | null)?.whatsapp ?? '').replace(/\D/g, '')
      const waText = `¡Hola! Soy ${vars.nombre || 'cliente'}, te escribo por mi pedido ${code} 🐾`
      const ready = !!statusMessages(def).wa
      await send(
        customer,
        fill(msg.subject),
        fill(msg.text),
        mailHtml({
          siteUrl,
          code,
          title: fill(msg.title),
          text: fill(msg.text),
          whatsapp: ready && shopWa ? { label: 'Coordinar por WhatsApp', url: `https://wa.me/${shopWa}?text=${encodeURIComponent(waText)}` } : undefined,
          cta: statusMessages(def).review ? { label: '⭐ Dejar mi opinión', url: `${siteUrl}/cuenta?opinar=${order.id}` } : { label: 'Ver mi pedido', url: `${siteUrl}/cuenta` },
        }),
      )
      return reply(`sent:${customer}`)
    }
    return reply('nada para mandar')
  } catch (e) {
    return reply(String(e), 500)
  }
})
