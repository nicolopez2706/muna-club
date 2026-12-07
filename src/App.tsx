import { lazy, Suspense, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Footer from './components/Footer'
import Loader from './components/Loader'
import Navbar from './components/Navbar'
import { RequireAuth } from './components/RequireAuth'
import { Toaster } from './components/Toast'
import Home from './pages/Home'
import { useApp } from './store/app'

const Login = lazy(() => import('./pages/Login'))
const Account = lazy(() => import('./pages/Account'))
const Builder = lazy(() => import('./pages/Builder'))
const OrderDone = lazy(() => import('./pages/OrderDone'))
const Admin = lazy(() => import('./pages/admin/Admin'))
const Breeds = lazy(() => import('./pages/Breeds'))

function ScrollManager() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      const el = document.querySelector(hash)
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
            <Route path="/pedido/:id" element={<RequireAuth><OrderDone /></RequireAuth>} />
            <Route path="/admin/*" element={<RequireAuth admin><Admin /></RequireAuth>} />
            <Route path="*" element={<div className="py-32 text-center"><h1 className="h-display text-5xl">Ups, acá no hay nada</h1></div>} />
          </Routes>
        </Suspense>
      </main>
      {!bare && <Footer />}
      <Toaster />
    </>
  )
}
