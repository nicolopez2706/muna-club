import { useEffect, type ReactNode } from 'react'
import { MemoryRouter, useLocation } from 'react-router-dom'

/**
 * Router for the hosted preview (VITE_PREVIEW=1). The preview host only keeps a plain "#name" in the URL,
 * so routes are mapped to names: #admin, #cuenta, #disenar, #ingresar. The real site uses BrowserRouter.
 */
const toPath = (hash: string) => {
  const h = hash.replace(/^#\/?/, '')
  if (!h) return '/'
  if (['admin', 'cuenta', 'disenar', 'ingresar', 'razas'].some((r) => h === r || h.startsWith(`${r}-`))) return `/${h.replace(/-/g, '/')}`
  return `/#${h}`
}

function HashSync() {
  const { pathname } = useLocation()
  useEffect(() => {
    const name = pathname.replace(/^\//, '').replace(/\//g, '-')
    try {
      history.replaceState(null, '', name ? `#${name}` : location.pathname + location.search)
    } catch {
      /* sandboxed */
    }
  }, [pathname])
  return null
}

export default function PreviewRouter({ children }: { children: ReactNode }) {
  return (
    <MemoryRouter initialEntries={[toPath(location.hash)]}>
      <HashSync />
      {children}
    </MemoryRouter>
  )
}
