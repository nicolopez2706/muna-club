import { AnimatePresence, motion } from 'framer-motion'
import { useState } from 'react'
import { toast } from '../../components/Toast'
import { content } from '../../lib/api'
import { DEMO_MODE } from '../../lib/supabase'
import { useApp } from '../../store/app'

const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

/** Who can open this panel. Each change is saved right away. */
export default function AdminTeam() {
  const admins = useApp((s) => s.liveSite.admins)
  const me = useApp((s) => s.user?.email?.toLowerCase() ?? '')
  const refresh = useApp((s) => s.refreshSite)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async (next: string[], ok: string) => {
    setBusy(true)
    try {
      await content.save('admins', next)
      await refresh()
      toast(ok)
    } catch (e) {
      toast((e as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }
  const add = async () => {
    const e = email.trim().toLowerCase()
    if (!isEmail(e)) return toast('Ese email no parece válido', 'error')
    if (admins.includes(e)) return toast('Ya es admin')
    await save([...admins, e], `Listo: ${e} ya puede entrar al panel`)
    setEmail('')
  }
  const remove = async (e: string) => {
    if (e === me) return toast('No te podés sacar a vos', 'error')
    if (admins.length <= 1) return toast('Tiene que quedar al menos un admin', 'error')
    await save(
      admins.filter((a) => a !== e),
      `${e} ya no es admin`,
    )
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="card p-6">
        <h2 className="text-2xl font-extrabold tracking-tight">Sumar un admin</h2>
        <p className="mt-1 text-ink/60">Escribí su email. Cuando entre a la página con ese email (o se cree la cuenta), va a ver este panel.</p>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(ev) => {
            ev.preventDefault()
            add()
          }}
        >
          <input type="email" inputMode="email" autoComplete="off" className="input text-base" placeholder="nombre@gmail.com" value={email} onChange={(ev) => setEmail(ev.target.value)} />
          <button className="btn btn-primary shrink-0" disabled={busy || !email.trim()}>
            Sumar admin
          </button>
        </form>
      </div>

      <div className="card p-6">
        <h2 className="text-2xl font-extrabold tracking-tight">Admins ({admins.length})</h2>
        <ul className="mt-4 divide-y divide-ink/5">
          <AnimatePresence initial={false}>
            {admins.map((a) => (
              <motion.li key={a} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} className="flex items-center justify-between gap-3 py-3">
                <span className="flex min-w-0 items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-pink text-lg font-extrabold text-white uppercase">{a[0]}</span>
                  <span className="truncate font-semibold">
                    {a}
                    {a === me && <span className="ml-2 rounded-full bg-yellow px-2 py-0.5 text-xs font-bold">vos</span>}
                  </span>
                </span>
                {a !== me && (
                  <button onClick={() => remove(a)} disabled={busy} className="btn btn-ghost btn-sm shrink-0">
                    Quitar
                  </button>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {DEMO_MODE && <p className="mt-3 text-sm text-orange">En modo demo cualquier cuenta entra al panel. Con Supabase, solo estos emails.</p>}
      </div>
    </div>
  )
}
