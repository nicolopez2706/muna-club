import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useApp } from '../store/app'
import Loader from './Loader'

export function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, authReady, loaded } = useApp()
  const isAdmin = useApp((s) => s.isAdmin())
  const loc = useLocation()
  if (!authReady || (admin && !loaded)) return <Loader />
  if (!user) return <Navigate to={`/ingresar?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (admin && !isAdmin)
    return (
      <div className="mx-auto max-w-lg px-6 py-24 text-center">
        <h1 className="h-display text-4xl">Zona solo para admins</h1>
        <p className="mt-4 text-ink/70">Tu cuenta no tiene acceso a esta sección.</p>
      </div>
    )
  return <>{children}</>
}
