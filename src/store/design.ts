import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_DESIGN } from '../lib/defaults'
import type { CollarDesign } from '../lib/types'

interface DesignState {
  design: CollarDesign
  petId: string | null
  step: number
  set: (patch: Partial<CollarDesign>) => void
  setPet: (id: string | null) => void
  setStep: (n: number) => void
  reset: () => void
}

export const useDesign = create<DesignState>()(
  persist(
    (set) => ({
      design: DEFAULT_DESIGN,
      petId: null,
      step: 0,
      set: (patch) => set((s) => ({ design: { ...s.design, ...patch } })),
      setPet: (petId) => set({ petId }),
      setStep: (step) => set({ step }),
      reset: () => set({ design: DEFAULT_DESIGN, petId: null, step: 0 }),
    }),
    {
      name: 'muna-design',
      // designs saved by older versions miss new fields or have too many beads
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<DesignState>
        const design = { ...DEFAULT_DESIGN, ...(p.design ?? {}) }
        design.pattern = design.pattern.slice(0, 10)
        design.braid_colors = design.braid_colors.slice(0, 2)
        return { ...current, ...p, design }
      },
    },
  ),
)
