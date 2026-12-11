import { motion } from 'framer-motion'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { DEMO_MODE } from '../../lib/supabase'
import AdminContent from './AdminContent'
import AdminOrders from './AdminOrders'
import AdminSettings from './AdminSettings'
import AdminCustomers from './AdminCustomers'
import AdminProducts from './AdminProducts'
import AdminReviews from './AdminReviews'
import AdminSales from './AdminSales'
import AdminDiscounts from './AdminDiscounts'
import { DraftBar } from './draft'
import { useEffect } from 'react'
import { useApp } from '../../store/app'

const TABS = [
  { to: 'pedidos', label: 'Pedidos', emoji: '📦' },
  { to: 'contabilidad', label: 'Contabilidad', emoji: '📈' },
  { to: 'productos', label: 'Productos y precios', emoji: '📿' },
  { to: 'descuentos', label: 'Descuentos', emoji: '🏷️' },
  { to: 'clientes', label: 'Clientes', emoji: '👥' },
  { to: 'opiniones', label: 'Opiniones', emoji: '⭐' },
  { to: 'textos', label: 'Textos y fotos', emoji: '✏️' },
  { to: 'ajustes', label: 'Ajustes', emoji: '⚙️' },
]

export default function Admin() {
  // pending (unpublished) changes of products, prices and texts
  useEffect(() => {
    useApp.getState().loadDraft()
  }, [])
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-4xl font-bold md:text-5xl">
            Panel de administración · <span className="text-pink">Muna Club</span>
          </h1>
        </div>
        {DEMO_MODE && <span className="rounded-full bg-orange px-3 py-1 text-sm font-bold text-white">Modo demo: los cambios quedan en este navegador</span>}
      </div>
      <nav className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2">
        {TABS.map((t) => (
          <NavLink key={t.to} to={`/admin/${t.to}`} className={({ isActive }) => `relative shrink-0 rounded-full border-2 px-4 py-2 font-extrabold transition ${isActive ? 'border-ink/10' : 'border-ink/15 hover:border-ink/40'}`}>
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
      <DraftBar />
      <div className="mt-6">
        <Routes>
          <Route index element={<Navigate to="/admin/pedidos" replace />} />
          <Route path="pedidos" element={<AdminOrders />} />
          <Route path="contabilidad" element={<AdminSales />} />
          <Route path="ventas" element={<Navigate to="/admin/contabilidad" replace />} />
          <Route path="productos" element={<AdminProducts />} />
          <Route path="catalogo" element={<Navigate to="/admin/productos" replace />} />
          <Route path="descuentos" element={<AdminDiscounts />} />
          <Route path="clientes" element={<AdminCustomers />} />
          <Route path="opiniones" element={<AdminReviews />} />
          <Route path="textos" element={<AdminContent />} />
          <Route path="ajustes" element={<AdminSettings />} />
          <Route path="equipo" element={<Navigate to="/admin/clientes" replace />} />
        </Routes>
      </div>
    </div>
  )
}
