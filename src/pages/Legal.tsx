import { useApp } from '../store/app'

/** Privacy policy + terms (needed by Google sign-in and good for customers). */
export default function Legal() {
  const c = useApp((s) => s.site.contact)
  const H = ({ children }: { children: string }) => <h2 className="mt-10 text-2xl font-extrabold">{children}</h2>
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 leading-relaxed text-ink/80 md:px-8">
      <h1 className="h-display text-4xl font-bold text-ink md:text-5xl">
        Privacidad y <span className="text-pink">condiciones</span>
      </h1>
      <p className="mt-3 text-sm">Última actualización: diciembre de 2026</p>

      <H>Qué datos guardamos</H>
      <p className="mt-3">Cuando creás una cuenta en Muna Club guardamos tu email, tu nombre, tu WhatsApp y tu ciudad si los cargás, los datos de tus mascotas (nombre, raza, medida del cuello, foto si la subís) y los pedidos que hacés. Si entrás con Google, Google nos comparte solo tu nombre y tu email.</p>

      <H>Para qué los usamos</H>
      <p className="mt-3">Solo para armar y entregar tus collares: confirmar el pedido, escribirte por WhatsApp o email, imprimir el teléfono dentro del dije si lo pedís y avisarte cuando vuelve una pieza sin stock. No vendemos ni compartimos tus datos con nadie.</p>

      <H>Dónde se guardan</H>
      <p className="mt-3">Los datos se guardan en Supabase, con acceso protegido: cada persona ve solo lo suyo y únicamente el equipo de Muna Club ve los pedidos. Si la tienda activa estadísticas (Google Analytics o Meta Pixel), se miden visitas de forma anónima.</p>

      <H>Tus derechos</H>
      <p className="mt-3">Podés ver y corregir tus datos desde "Mi cuenta". Si querés que borremos tu cuenta y todo lo asociado, escribinos {c.email ? <>a <a className="font-semibold text-blue underline" href={`mailto:${c.email}`}>{c.email}</a></> : 'por WhatsApp'} y lo hacemos.</p>

      <H>Condiciones de compra</H>
      <ul className="mt-3 list-disc space-y-2 pl-5">
        <li>Cada collar se hace a mano después de confirmar el pedido. La demora es de 10 días hábiles.</li>
        <li>El pedido queda confirmado cuando te escribimos y acordamos el pago y la entrega.</li>
        <li>Los colores de las piezas pueden variar un poco respecto de la pantalla.</li>
        <li>El collar es un accesorio: usalo siempre con supervisión y revisalo seguido.</li>
      </ul>
    </div>
  )
}
