import { motion } from 'framer-motion'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { DEMO_MODE } from '../../lib/supabase'
import AdminCatalog from './AdminCatalog'
import AdminContent from './AdminContent'
import AdminOrders from './AdminOrders'
import AdminSettings from './AdminSettings'
import AdminTeam from './AdminTeam'

const TABS = [
  { to: 'pedidos', label: 'Pedidos', emoji: '📦' },
  { to: 'catalogo', label: 'Piezas', emoji: '📿' },
  { to: 'textos', label: 'Textos de la web', emoji: '✏️' },
  { to: 'ajustes', label: 'Precios y contacto', emoji: '⚙️' },
  { to: 'equipo', label: 'Admins', emoji: '👥' },
]

export default function Admin() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-bold text-pink">Panel de administración</p>
          <h1 className="h-display text-4xl font-bold md:text-5xl">Todo Muna Club, sin tocar código</h1>
        </div>
        {DEMO_MODE && <span className="rounded-full bg-orange px-3 py-1 text-sm font-bold text-white">Modo demo: los cambios quedan en este navegador</span>}
      </div>
      <nav className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2">
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} className={({ isActive }) => `relative shrink-0 rounded-full border-2 px-4 py-2 font-extrabold transition ${isActive ? 'border-ink/10' : 'border-ink/15 hover:border-ink/40'}`}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="admintab" className="absolute inset-0 rounded-full bg-yellow" />}
                <span className="relative">
                  {t.emoji} {t.label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-6">
        <Routes>
          <Route index element={<Navigate to="pedidos" replace />} />
          <Route path="pedidos" element={<AdminOrders />} />
          <Route path="catalogo" element={<AdminCatalog />} />
          <Route path="textos" element={<AdminContent />} />
          <Route path="ajustes" element={<AdminSettings />} />
          <Route path="equipo" element={<AdminTeam />} />
        </Routes>
      </div>
    </div>
  )
}
