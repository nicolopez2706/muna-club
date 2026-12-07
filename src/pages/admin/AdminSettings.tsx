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

      <Section title="Precios" hint="El estimado = base + piezas × precio + cm × precio por cm + nombre" onSave={() => content.save('pricing', pricing)}>
        <label className="flex cursor-pointer items-center gap-3 font-semibold">
          <input type="checkbox" className="size-5 accent-pink" checked={pricing.show_prices} onChange={(e) => setPricing({ ...pricing, show_prices: e.target.checked })} />
          Mostrar precios estimados a los clientes
        </label>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Base collar de cuentas" type="number" value={pricing.base_cuentas} onChange={(v) => setPricing({ ...pricing, base_cuentas: Number(v) })} />
          <Field label="Base collar trenzado" type="number" value={pricing.base_trenzado} onChange={(v) => setPricing({ ...pricing, base_trenzado: Number(v) })} />
          <Field label="Precio por cm" type="number" value={pricing.per_cm} onChange={(v) => setPricing({ ...pricing, per_cm: Number(v) })} />
          <Field label="Nombre / texto" type="number" value={pricing.engraving} onChange={(v) => setPricing({ ...pricing, engraving: Number(v) })} />
        </div>
        <p className="text-sm text-ink/60">El precio de cada pieza se carga en la pestaña Piezas.</p>
      </Section>

      <Section title="Administradores" hint="Un email por línea. Estas personas ven el panel." onSave={() => content.save('admins', admins.split(/\s+/).map((a) => a.trim().toLowerCase()).filter(Boolean))}>
        <textarea className="input font-mono text-sm" rows={4} value={admins} onChange={(e) => setAdmins(e.target.value)} />
        {DEMO_MODE && <p className="text-sm text-orange">En modo demo cualquier cuenta entra al panel. Con Supabase solo estos emails.</p>}
      </Section>
    </div>
  )
}
