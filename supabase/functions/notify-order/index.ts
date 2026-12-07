// Supabase Edge Function: emails every new order to Muna Club.
// Optional. Deploy with:  supabase functions deploy notify-order
// Secrets needed:        supabase secrets set RESEND_API_KEY=... NOTIFY_TO=guadacevedo@gmail.com NOTIFY_FROM="Muna Club <pedidos@tudominio.com>"
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { order_id } = await req.json()
    const auth = req.headers.get('Authorization') ?? ''
    // read the order with the caller's own permissions: only the customer who made it (or an admin) can trigger the email
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
    const { data: order, error } = await db.from('orders').select('*').eq('id', order_id).single()
    if (error || !order) return new Response('not found', { status: 404, headers: cors })

    const key = Deno.env.get('RESEND_API_KEY')
    if (!key) return new Response('email disabled', { headers: cors })
    const text = String(order.summary).replace(/\*/g, '')
    const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5"><h2 style="color:#F55A32">Nuevo pedido Muna Club</h2><pre style="white-space:pre-wrap;font-family:inherit">${text.replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' })[c]!)}</pre></div>`
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: Deno.env.get('NOTIFY_FROM') ?? 'Muna Club <onboarding@resend.dev>',
        to: (Deno.env.get('NOTIFY_TO') ?? 'guadacevedo@gmail.com').split(','),
        reply_to: order.customer_snapshot?.email,
        subject: `🐾 Nuevo pedido: collar para ${order.pet_snapshot?.name ?? 'una mascota'}`,
        text,
        html,
      }),
    })
    return new Response(r.ok ? 'sent' : await r.text(), { status: r.ok ? 200 : 502, headers: cors })
  } catch (e) {
    return new Response(String(e), { status: 500, headers: cors })
  }
})
