// Supabase Edge Function "notify": the automatic emails of Muna Club.
// Uses the sender + app password saved in the admin panel (Ajustes > Mails automáticos).
// Create it in Supabase > Edge Functions > Deploy a new function > Via editor, name: notify,
// paste this file and deploy. Nothing else to configure.
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const reply = (body: string, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!)

function page(title: string, intro: string, body: string) {
  return `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:15px;line-height:1.55;color:#2b1838;max-width:560px;margin:auto">
  <h2 style="color:#FF87EB;margin:0 0 8px">${esc(title)}</h2>
  <p>${esc(intro)}</p>
  <pre style="white-space:pre-wrap;font-family:inherit;background:#fff7f2;border-radius:16px;padding:16px">${esc(body)}</pre>
  <p style="color:#888;font-size:13px">Muna Club · collares hechos a mano 🐾</p></div>`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { type, order_id } = await req.json()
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
      await send(cfg.sender, 'Prueba de Muna Club ✔', 'Si te llegó este mail, los avisos automáticos funcionan.', page('¡Funciona!', 'Si te llegó este mail, los avisos automáticos de la web están listos.', ''))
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

    if (type === 'order_created' && cfg.on_new_order) {
      // once per order, right after it was made (calling it again sends nothing)
      if (order.mailed_at || Date.now() - new Date(order.created_at).getTime() > 15 * 60e3) return reply('ya avisado')
      const { data: claimed } = await admin.from('orders').update({ mailed_at: new Date().toISOString() }).eq('id', order.id).is('mailed_at', null).select('id')
      if (!claimed?.length) return reply('ya avisado')
      const shop = cfg.notify_to || cfg.sender
      await send(shop, `🐾 Pedido nuevo ${code}: collar para ${order.pet_snapshot?.name ?? 'una mascota'}`, text, page(`Pedido nuevo ${code}`, 'Entró un pedido desde la web:', text))
      if (customer) await send(customer, `Recibimos tu pedido ${code} 🐾`, text, page('¡Recibimos tu pedido!', `Gracias por elegir Muna Club. Tu pedido ${code} ya está con nosotras; te escribimos para confirmarlo. Este es el detalle:`, text))
      return reply('sent')
    }
    if (type === 'status_changed' && cfg.on_status) {
      if (!isAdmin) return reply('Solo admins', 403)
      if (!customer) return reply('el cliente no tiene email')
      const { data: st } = await admin.from('site_content').select('value').eq('key', 'order_statuses').maybeSingle()
      const label = ((st?.value as { key: string; label: string }[] | undefined) ?? []).find((s) => s.key === order.status)?.label ?? order.status
      await send(customer, `Tu pedido ${code}: ${label}`, `Tu pedido ${code} ahora está: ${label}.`, page(`Tu pedido ${code}`, `Novedades de tu collar${order.pet_snapshot?.name ? ` para ${order.pet_snapshot.name}` : ''}: ahora está "${label}".`, text))
      return reply('sent')
    }
    return reply('nada para mandar')
  } catch (e) {
    return reply(String(e), 500)
  }
})
