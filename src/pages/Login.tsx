import { motion } from 'framer-motion'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Blobs from '../components/Blobs'
import { toast } from '../components/Toast'
import { auth } from '../lib/api'
import { DEMO_MODE } from '../lib/supabase'
import { useApp } from '../store/app'

export default function Login() {
  const [mode, setMode] = useState<'in' | 'up'>('up')
  const [form, setForm] = useState({ email: '', password: '', name: '', phone: '' })
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const user = useApp((s) => s.user)
  const nav = useNavigate()
  const [params] = useSearchParams()
  const raw = params.get('next') || ''
  // only paths inside this site (no //other-site.com)
  const next = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/cuenta'
  const [google, setGoogle] = useState(false)
  useEffect(() => {
    auth.googleEnabled().then(setGoogle)
  }, [])

  useEffect(() => {
    if (user) nav(next, { replace: true })
  }, [user, nav, next])

  const on = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      if (mode === 'up') {
        const r = await auth.signUp(form.email, form.password, form.name, form.phone)
        if (r.needsConfirmation) setSent(true)
      } else await auth.signIn(form.email, form.password)
    } catch (err) {
      toast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function forgot() {
    if (!form.email) return toast('Escribí tu email primero', 'error')
    try {
      await auth.resetPassword(form.email)
      toast('Te mandamos un link para cambiar la contraseña')
    } catch (err) {
      toast((err as Error).message, 'error')
    }
  }

  return (
    <section className="relative min-h-[calc(100vh-80px)] overflow-hidden px-4 py-12">
      <Blobs />
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card relative mx-auto max-w-md p-6 md:p-10">
        {sent ? (
          <div className="py-6 text-center">
            <div className="text-6xl">💌</div>
            <h1 className="h-display mt-4 text-4xl">¡Revisá tu email!</h1>
            <p className="mt-3 text-ink/70">Te mandamos un link a <b>{form.email}</b> para confirmar tu cuenta. Después volvés acá y empezamos.</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 rounded-full border-2 border-ink/10 p-1">
              {(['up', 'in'] as const).map((m) => (
                <button key={m} onClick={() => setMode(m)} className={`relative rounded-full py-2 font-extrabold text-lg transition ${mode === m ? 'text-ink' : 'text-ink/50'}`}>
                  {mode === m && <motion.span layoutId="authtab" className="absolute inset-0 rounded-full bg-pink" />}
                  <span className="relative">{m === 'up' ? 'Crear cuenta' : 'Ingresar'}</span>
                </button>
              ))}
            </div>
            <h1 className="h-display mt-8 text-4xl">{mode === 'up' ? 'Sumate al club' : '¡Hola de nuevo!'}</h1>
            <p className="mt-2 text-ink/65">{mode === 'up' ? 'Con tu cuenta guardás a tus mascotas y sus diseños.' : 'Ingresá para seguir con tu collar.'}</p>
            <form onSubmit={submit} className="mt-6 space-y-4">
              {mode === 'up' && (
                <>
                  <div>
                    <label className="label" htmlFor="name">Tu nombre</label>
                    <input id="name" className="input" required value={form.name} onChange={on('name')} autoComplete="name" />
                  </div>
                  <div>
                    <label className="label" htmlFor="phone">WhatsApp (va atrás del dije)</label>
                    <input id="phone" className="input" type="tel" placeholder="351 123 4567" value={form.phone} onChange={on('phone')} autoComplete="tel" />
                  </div>
                </>
              )}
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" className="input" type="email" required value={form.email} onChange={on('email')} autoComplete="email" />
              </div>
              <div>
                <label className="label" htmlFor="pw">Contraseña</label>
                <input id="pw" className="input" type="password" required minLength={6} value={form.password} onChange={on('password')} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} />
              </div>
              <button className="btn btn-primary w-full text-lg" disabled={busy}>
                {busy ? 'Un segundo…' : mode === 'up' ? 'Crear mi cuenta' : 'Ingresar'}
              </button>
            </form>
            {google && (
              <button onClick={() => auth.signInWithGoogle(next).catch((e) => toast(e.message, 'error'))} className="btn btn-ghost mt-3 w-full">
                <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
                Seguir con Google
              </button>
            )}
            {mode === 'in' && !DEMO_MODE && (
              <button onClick={forgot} className="mt-4 w-full text-center text-sm font-semibold text-blue hover:underline">
                Me olvidé la contraseña
              </button>
            )}
          </>
        )}
      </motion.div>
    </section>
  )
}
