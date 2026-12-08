import { Link } from 'react-router-dom'
import { useApp } from '../store/app'
import Logo, { MarkM } from './Logo'

export default function Footer() {
  const c = useApp((s) => s.site.contact)
  return (
    <footer className="relative mt-24 overflow-hidden border-t-2 border-ink/10 bg-blue text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-14 md:grid-cols-3 md:px-8">
        <div>
          <Logo height={40} />
          <p className="mt-4 max-w-xs text-white/80">Collares hechos a mano, cuenta por cuenta, para mascotas con mucha personalidad.</p>
        </div>
        <div className="space-y-2">
          <h3 className="font-extrabold text-xl text-yellow">Hablemos</h3>
          <a className="block hover:underline" href={`https://wa.me/${String(c.whatsapp).replace(/\D/g, '')}?text=${encodeURIComponent('¡Hola! Te escribo desde la página de Muna Club 🐾 Quería consultarte por un collar.')}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <a className="block hover:underline" href={`mailto:${c.email}?subject=${encodeURIComponent('Consulta desde la web de Muna Club')}&body=${encodeURIComponent('¡Hola! Te escribo desde la página de Muna Club. Quería consultarte por un collar.\n\n')}`}>Escribinos por email</a>
          {c.instagram && <a className="block hover:underline" href={`https://instagram.com/${c.instagram.replace('@', '')}`} target="_blank" rel="noreferrer">@{c.instagram.replace('@', '')}</a>}
          <p className="text-white/70">{c.city}</p>
        </div>
        <div className="flex items-end md:justify-end">
          <MarkM color="var(--color-yellow)" className="size-32 animate-wiggle md:size-44" />
        </div>
      </div>
      <div className="border-t border-white/20 px-6 py-4 text-center text-sm text-white/60">© {new Date().getFullYear()} Muna Club · Hecho con amor en Córdoba ·{' '}
        <Link to="/privacidad" className="underline hover:text-white">
          Privacidad y condiciones
        </Link>
      </div>
    </footer>
  )
}
