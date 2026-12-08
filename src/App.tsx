import { Suspense, useEffect } from 'react'
import { lazyFresh } from './lib/lazy'
import { Route, Routes, useLocation } from 'react-router-dom'
import Footer from './components/Footer'
import Loader from './components/Loader'
import Navbar from './components/Navbar'
import { RequireAuth } from './components/RequireAuth'
import { Toaster } from './components/Toast'
import Home from './pages/Home'
import { useApp } from './store/app'
import { PreviewBanner } from './pages/admin/draft'
import { startTracking, trackPage } from './lib/tracking'

const Login = lazyFresh(() => import('./pages/Login'))
const Account = lazyFresh(() => import('./pages/Account'))
const Builder = lazyFresh(() => import('./pages/Builder'))
const OrderDone = lazyFresh(() => import('./pages/OrderDone'))
const Admin = lazyFresh(() => import('./pages/admin/Admin'))
const Breeds = lazyFresh(() => import('./pages/Breeds'))
const Legal = lazyFresh(() => import('./pages/Legal'))

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    // only plain anchors (#opiniones); login links put tokens in the hash (#access_token=…)
    if (/^#[\w-]+$/.test(hash)) {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        setTimeout(() => el.scrollIntoView({ behavior: 'smooth' }), 60)
        return
      }
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])
  return null
}

export default function App() {
  const init = useApp((s) => s.init)
  const { pathname } = useLocation()
  useEffect(() => {
    init()
  }, [init])
  const tracking = useApp((s) => s.liveSite.tracking)
  // analytics only for visitors, never inside the panel
  useEffect(() => {
    if (!pathname.startsWith('/admin')) startTracking(tracking)
  }, [tracking, pathname])
  useEffect(() => {
    trackPage(pathname)
  }, [pathname])
  const bare = pathname.startsWith('/disenar')
  return (
    <>
      <ScrollManager />
      <Navbar />
      <main>
        <Suspense fallback={<Loader />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/ingresar" element={<Login />} />
            <Route path="/cuenta" element={<RequireAuth><Account /></RequireAuth>} />
            <Route path="/disenar" element={<Builder />} />
            <Route path="/razas" element={<Breeds />} />
            <Route path="/privacidad" element={<Legal />} />
            <Route path="/pedido/:id" element={<RequireAuth><OrderDone /></RequireAuth>} />
            <Route path="/admin/*" element={<RequireAuth admin><Admin /></RequireAuth>} />
            <Route path="*" element={<div className="py-32 text-center"><h1 className="h-display text-5xl">Ups, acá no hay nada</h1></div>} />
          </Routes>
        </Suspense>
      </main>
      {!bare && <Footer />}
      <PreviewBanner />
      <Toaster />
    </>
  )
}
