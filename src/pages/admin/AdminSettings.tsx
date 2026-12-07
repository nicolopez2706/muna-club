import { useState } from 'react'
import { content } from '../../lib/api'
import { DEMO_MODE } from '../../lib/supabase'
import type { SiteContent } from '../../lib/types'
import { useApp } from '../../store/app'
import { Field, Section } from './AdminContent'

export default function AdminSettings() {
  const site = useApp((s) => s.site)
  const [contact, setContact] = useState(site.contact)
  const [pricing, setPricing] = useState<SiteContent['pricing']>(site.pricing)
  const [admins, setAdmins] = useState(site.admins.join('\n'))

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Section title="Contacto" hint="A dónde llegan los pedidos" onSave={() => content.save('contact', contact)}>
        <Field label="WhatsApp (con código de país, sin +)" value={contact.whatsapp} onChange={(v) => setContact({ ...contact, whatsapp: v.replace(/\D/g, '') })} />
        <Field label="Email" type="email" value={contact.email} onChange={(v) => setContact({ ...contact, email: v })} />
        <Field label="Instagram (usuario)" value={contact.instagram} onChange={(v) => setContact({ ...contact, instagram: v })} />
        <Field label="Ciudad" value={contact.city} onChange={(v) => setContact({ ...contact, city: v })} />
      </Section>

      <Section title="Precios" hint="Precio final de cada collar. Las mostacillas (hasta 10) y los pasantes van incluidos." onSave={() => content.save('pricing', pricing)}>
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
        <label className="flex cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-pink" checked={pricing.regulable_con_pronto} onChange={(e) => setPricing({ ...pricing, regulable_con_pronto: e.target.checked })} />
          "Regulable con dije" se muestra como Próximamente
        </label>
      </Section>

      <Section title="Administradores" hint="Un email por línea. Estas personas ven el panel." onSave={() => content.save('admins', admins.split(/\s+/).map((a) => a.trim().toLowerCase()).filter(Boolean))}>
        <textarea className="input font-mono text-sm" rows={4} value={admins} onChange={(e) => setAdmins(e.target.value)} />
        {DEMO_MODE && <p className="text-sm text-orange">En modo demo cualquier cuenta entra al panel. Con Supabase solo estos emails.</p>}
      </Section>
    </div>
  )
}
