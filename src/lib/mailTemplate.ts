// MAIL TEMPLATE START — this block is copied as-is into supabase/functions/notify/index.ts (keep it dependency-free)
export interface MailParts {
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
export function fillTemplate(t: string, vars: Record<string, string>) {
  return t.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m))
}

/** Branded, email-client-safe HTML (tables + inline styles). */
export function mailHtml(p: MailParts) {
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

export interface StatusMessages {
  mail?: { on: boolean; subject: string; title: string; text: string }
  wa?: string
  /** the mail's main button asks for a review instead of "see my order" */
  review?: boolean
}

/** Messages for the built-in statuses; the panel can change them per status. */
export const DEFAULT_STATUS_MESSAGES: Record<string, StatusMessages> = {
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
export function statusMessages(st: { key: string } & StatusMessages): StatusMessages {
  const d = DEFAULT_STATUS_MESSAGES[st.key] ?? {}
  return { mail: st.mail ?? d.mail, wa: st.wa ?? d.wa, review: st.review ?? d.review }
}
// MAIL TEMPLATE END
