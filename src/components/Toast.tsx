import { AnimatePresence, motion } from 'framer-motion'
import { create } from 'zustand'

interface ToastState {
  msg: { id: number; text: string; tone: 'ok' | 'error' } | null
  show: (text: string, tone?: 'ok' | 'error') => void
}
export const useToast = create<ToastState>((set) => ({
  msg: null,
  show: (text, tone = 'ok') => {
    const id = Date.now()
    set({ msg: { id, text, tone } })
    setTimeout(() => set((s) => (s.msg?.id === id ? { msg: null } : s)), 3600)
  },
}))
export const toast = (t: string, tone?: 'ok' | 'error') => useToast.getState().show(t, tone)

export function Toaster() {
  const msg = useToast((s) => s.msg)
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex justify-center px-4" aria-live="polite">
      <AnimatePresence>
        {msg && (
          <motion.div
            key={msg.id}
            initial={{ y: 40, opacity: 0, scale: 0.9 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0 }}
            className={`card px-5 py-3 font-semibold ${msg.tone === 'error' ? 'bg-orange text-white' : 'bg-yellow'}`}
          >
            {msg.text}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
