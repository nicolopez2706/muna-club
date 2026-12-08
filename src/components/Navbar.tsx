import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { DEMO_MODE } from '../lib/supabase'
import { useApp } from '../store/app'
import { useDesign } from '../store/design'

// "Diseñar collar" always starts a new, empty design
const fresh = () => useDesign.getState().reset()
import Logo from './Logo'

export default function Navbar() {
  const user = useApp((s) => s.user)
  const isAdmin = useApp((s) => s.isAdmin())
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 12)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])

  const links = [
    { to: '/#como', label: 'Cómo funciona' },
    { to: '/#piezas', label: 'Piezas' },
    { to: '/#nosotros', label: 'Nosotros' },
    { to: '/#faq', label: 'Preguntas' },
  ]
  return (
    <>
      {DEMO_MODE && (
        <div className="bg-ink px-4 py-1.5 text-center text-xs font-semibold text-white">
          Modo demo: los datos se guardan solo en este navegador hasta conectar Supabase.
        </div>
      )}
      <header className={`sticky top-0 z-50 transition-all ${scrolled ? 'bg-cream/85 shadow-[0_6px_20px_-12px_rgba(43,24,56,.25)] backdrop-blur-md' : 'bg-transparent'}`}>
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-8">
          <Logo />
          <div className="hidden items-center gap-6 font-semibold lg:flex">
            {links.map((l) => (
              <Link key={l.to} to={l.to} className="relative after:absolute after:-bottom-1 after:left-0 after:h-1 after:w-0 after:rounded-full after:bg-pink after:transition-all hover:after:w-full">
                {l.label}
              </Link>
            ))}
          </div>
          <div className="hidden items-center gap-3 md:flex">
            {isAdmin && (
              <NavLink to="/admin" className="btn btn-ghost btn-sm">
                Admin
              </NavLink>
            )}
            <NavLink to={user ? '/cuenta' : '/ingresar'} className="btn btn-ghost btn-sm">
              {user ? 'Mi cuenta' : 'Ingresar'}
            </NavLink>
            <Link to="/disenar" onClick={fresh} className="btn btn-primary btn-sm">
              Diseñar collar
            </Link>
          </div>
          <button className="grid size-11 place-items-center rounded-full border-2 border-ink/10 bg-white md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menú" aria-expanded={open}>
            <div className="flex w-5 flex-col gap-1">
              <span className={`h-0.5 rounded bg-ink transition ${open ? 'translate-y-1.5 rotate-45' : ''}`} />
              <span className={`h-0.5 rounded bg-ink transition ${open ? 'opacity-0' : ''}`} />
              <span className={`h-0.5 rounded bg-ink transition ${open ? '-translate-y-1.5 -rotate-45' : ''}`} />
            </div>
          </button>
        </nav>
        <AnimatePresence>
          {open && (
            <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-b-2 border-ink/10 bg-pink md:hidden">
              <div className="flex flex-col gap-1 px-6 py-6 font-extrabold text-2xl">
                {links.map((l, i) => (
                  <motion.div key={l.to} onClick={() => setOpen(false)} initial={{ x: -20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.05 }} className="py-1.5">
                    <Link to={l.to}>{l.label}</Link>
                  </motion.div>
                ))}
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link to="/disenar" onClick={fresh} className="btn btn-yellow">Diseñar collar</Link>
                  <Link to={user ? '/cuenta' : '/ingresar'} className="btn btn-ghost">{user ? 'Mi cuenta' : 'Ingresar'}</Link>
                  {isAdmin && <Link to="/admin" className="btn btn-ghost">Admin</Link>}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  )
}
