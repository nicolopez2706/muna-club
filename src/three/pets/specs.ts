/**
 * Anatomy + coat of every breed, as numbers. Units: half the torso length is ~0.5.
 * Tweak a breed here and the 3D animal is rebuilt from it.
 */
import type { Species } from '../../lib/types'

export type EarType = 'erect' | 'semi' | 'flop' | 'long' | 'bat' | 'rose' | 'button' | 'cat'
export type TailType = 'otter' | 'sabre' | 'curl' | 'whip' | 'up' | 'stub' | 'cat'
export type Pattern = 'solid' | 'blackTan' | 'saddle' | 'tricolor' | 'tuxedo' | 'husky' | 'mask' | 'boston' | 'urajiro' | 'pied' | 'yorkie' | 'shihtzu' | 'schnauzer' | 'colorpoint' | 'tabby'

export interface PetSpec {
  species: Species
  legLen: number
  L: number
  D: number
  W: number
  tuck: number
  rump: number
  slope: number
  legT: number
  neckLen: number
  neckT: number
  tilt: number
  head: number
  skullW: number
  skullH: number
  dome: number
  snout: number
  snoutW: number
  drop: number
  jowl: number
  brow: number
  wrinkles: number
  eye: number
  ear: { type: EarType; size: number; w: number }
  tail: { type: TailType; len: number; t: number }
  fur: { len: number; density: number; droop: number; curl: number; skirt: number; feather: number; beard: number; ruff: number; topknot: number }
  coat: { pattern: Pattern; a: string; b: string; c: string; nose: string; eye: string; whiteChest: boolean; whiteFeet: boolean; lightBelly: number }
}

type Over = Partial<Omit<PetSpec, 'ear' | 'tail' | 'fur' | 'coat'>> & {
  ear?: Partial<PetSpec['ear']>
  tail?: Partial<PetSpec['tail']>
  fur?: Partial<PetSpec['fur']>
  coat?: Partial<PetSpec['coat']>
}

const DOG: PetSpec = {
  species: 'perro',
  legLen: 0.4,
  L: 0.48,
  D: 0.19,
  W: 0.14,
  tuck: 0.35,
  rump: 1,
  slope: 0,
  legT: 0.042,
  neckLen: 0.2,
  neckT: 0.085,
  tilt: 0.75,
  head: 0.12,
  skullW: 0.85,
  skullH: 0.8,
  dome: 0,
  snout: 0.14,
  snoutW: 0.056,
  drop: 0.01,
  jowl: 0.2,
  brow: 0.4,
  wrinkles: 0,
  eye: 1,
  ear: { type: 'semi', size: 0.13, w: 0.05 },
  tail: { type: 'sabre', len: 0.55, t: 0.034 },
  fur: { len: 0.014, density: 420, droop: 0.2, curl: 0, skirt: 0, feather: 0, beard: 0, ruff: 0, topknot: 0 },
  coat: { pattern: 'solid', a: '#b07a45', b: '#1e1814', c: '#f2ece2', nose: '#1d1715', eye: '#3a2210', whiteChest: false, whiteFeet: false, lightBelly: 0.3 },
}

const CAT: PetSpec = {
  ...DOG,
  species: 'gato',
  legLen: 0.32,
  L: 0.42,
  D: 0.15,
  W: 0.11,
  tuck: 0.5,
  legT: 0.03,
  neckLen: 0.1,
  neckT: 0.07,
  tilt: 0.45,
  head: 0.11,
  skullW: 1,
  skullH: 0.9,
  dome: 0.2,
  snout: 0.035,
  snoutW: 0.042,
  drop: 0,
  jowl: 0,
  brow: 0.1,
  eye: 1.35,
  ear: { type: 'cat', size: 0.09, w: 0.055 },
  tail: { type: 'cat', len: 0.9, t: 0.028 },
  fur: { ...DOG.fur, len: 0.012 },
  coat: { ...DOG.coat, nose: '#c98585', eye: '#a8b84a', lightBelly: 0.2 },
}

const mk = (base: PetSpec, o: Over): PetSpec => ({
  ...base,
  ...o,
  ear: { ...base.ear, ...o.ear },
  tail: { ...base.tail, ...o.tail },
  fur: { ...base.fur, ...o.fur },
  coat: { ...base.coat, ...o.coat },
})
const dog = (o: Over) => mk(DOG, o)
const cat = (o: Over) => mk(CAT, o)

const BLACK = '#1c1815'
const TAN = '#b06f36'
const WHITE = '#f3eee6'

export const SPECS: Record<string, PetSpec> = {
  mestizo: dog({ coat: { whiteChest: true, lightBelly: 0.5 } }),
  caniche: dog({ legLen: 0.45, L: 0.4, D: 0.17, W: 0.12, tuck: 0.45, legT: 0.034, neckLen: 0.24, tilt: 0.5, head: 0.11, snout: 0.15, snoutW: 0.04, jowl: 0, ear: { type: 'long', size: 0.18, w: 0.06 }, tail: { type: 'up', len: 0.32, t: 0.03 }, fur: { len: 0.03, density: 300, curl: 1, topknot: 1, droop: 0 }, coat: { a: '#d99858', lightBelly: 0 } }),
  labrador: dog({ legLen: 0.4, L: 0.5, D: 0.21, W: 0.16, tuck: 0.25, legT: 0.048, neckLen: 0.2, neckT: 0.095, tilt: 0.85, head: 0.135, skullW: 0.9, snout: 0.15, snoutW: 0.066, jowl: 0.35, ear: { type: 'flop', size: 0.14, w: 0.055 }, tail: { type: 'otter', len: 0.6, t: 0.05 }, fur: { len: 0.009 }, coat: { a: '#d6a967', lightBelly: 0.2 } }),
  golden: dog({ legLen: 0.41, L: 0.5, D: 0.21, W: 0.15, tuck: 0.3, legT: 0.046, neckLen: 0.21, neckT: 0.095, tilt: 0.8, head: 0.13, skullW: 0.9, snout: 0.145, snoutW: 0.062, jowl: 0.3, ear: { type: 'flop', size: 0.14, w: 0.056 }, tail: { type: 'sabre', len: 0.65, t: 0.04 }, fur: { len: 0.03, droop: 0.6, feather: 1, ruff: 0.4 }, coat: { a: '#c98a3e', lightBelly: 0.4 } }),
  'ovejero-aleman': dog({ legLen: 0.44, L: 0.52, D: 0.21, W: 0.14, slope: 0.6, tuck: 0.4, legT: 0.046, neckLen: 0.25, tilt: 0.65, head: 0.13, skullW: 0.8, snout: 0.19, snoutW: 0.056, jowl: 0.1, ear: { type: 'erect', size: 0.17, w: 0.07 }, tail: { type: 'sabre', len: 0.75, t: 0.045 }, fur: { len: 0.02, ruff: 0.4, feather: 0.3 }, coat: { pattern: 'saddle', a: BLACK, b: '#b5773b' } }),
  'bulldog-frances': dog({ legLen: 0.26, L: 0.4, D: 0.2, W: 0.17, tuck: 0.45, legT: 0.05, neckLen: 0.1, neckT: 0.11, tilt: 0.55, head: 0.15, skullW: 1.05, skullH: 0.92, dome: 0.3, snout: 0.045, snoutW: 0.07, drop: 0, jowl: 0.45, brow: 0.6, wrinkles: 0.6, eye: 1.15, ear: { type: 'bat', size: 0.14, w: 0.075 }, tail: { type: 'stub', len: 0.12, t: 0.04 }, fur: { len: 0.005 }, coat: { pattern: 'mask', a: '#d1ab78', b: BLACK, lightBelly: 0.3 } }),
  'bulldog-ingles': dog({ legLen: 0.24, L: 0.45, D: 0.24, W: 0.22, tuck: 0.25, legT: 0.065, neckLen: 0.08, neckT: 0.14, tilt: 0.9, head: 0.17, skullW: 1.15, skullH: 0.85, snout: 0.035, snoutW: 0.085, drop: -0.01, jowl: 1, brow: 0.7, wrinkles: 0.9, ear: { type: 'rose', size: 0.09, w: 0.05 }, tail: { type: 'stub', len: 0.1, t: 0.04 }, fur: { len: 0.005 }, coat: { pattern: 'pied', a: WHITE, b: '#c58f5a' } }),
  pug: dog({ legLen: 0.27, L: 0.4, D: 0.19, W: 0.16, tuck: 0.25, legT: 0.045, neckLen: 0.08, neckT: 0.11, tilt: 0.6, head: 0.14, skullW: 1.05, skullH: 0.95, dome: 0.4, snout: 0.03, snoutW: 0.065, drop: 0, jowl: 0.5, brow: 0.5, wrinkles: 0.8, eye: 1.25, ear: { type: 'button', size: 0.08, w: 0.05 }, tail: { type: 'curl', len: 0.28, t: 0.035 }, fur: { len: 0.008 }, coat: { pattern: 'mask', a: '#d6b88c', b: '#1f1915', lightBelly: 0.2 } }),
  beagle: dog({ legLen: 0.36, L: 0.45, D: 0.19, W: 0.14, legT: 0.045, neckLen: 0.17, head: 0.125, snout: 0.13, snoutW: 0.058, jowl: 0.35, ear: { type: 'long', size: 0.19, w: 0.065 }, tail: { type: 'up', len: 0.55, t: 0.032 }, fur: { len: 0.01 }, coat: { pattern: 'tricolor', a: BLACK, b: TAN, c: WHITE } }),
  salchicha: dog({ legLen: 0.16, L: 0.6, D: 0.17, W: 0.12, tuck: 0.12, legT: 0.045, neckLen: 0.18, tilt: 0.75, head: 0.11, snout: 0.17, snoutW: 0.045, jowl: 0.1, ear: { type: 'long', size: 0.15, w: 0.06 }, tail: { type: 'sabre', len: 0.5, t: 0.03 }, fur: { len: 0.006 }, coat: { a: '#9e5025', lightBelly: 0.1 } }),
  chihuahua: dog({ legLen: 0.36, L: 0.38, D: 0.17, W: 0.13, tuck: 0.5, legT: 0.03, neckLen: 0.16, tilt: 0.5, head: 0.14, skullW: 1, skullH: 1, dome: 0.7, snout: 0.06, snoutW: 0.036, jowl: 0, brow: 0.2, eye: 1.35, ear: { type: 'erect', size: 0.19, w: 0.085 }, tail: { type: 'curl', len: 0.45, t: 0.024 }, fur: { len: 0.006 }, coat: { a: '#d6a76d', lightBelly: 0.5 } }),
  yorkshire: dog({ legLen: 0.3, L: 0.4, D: 0.16, W: 0.12, legT: 0.032, neckLen: 0.16, tilt: 0.5, head: 0.11, dome: 0.3, snout: 0.09, snoutW: 0.038, jowl: 0, ear: { type: 'erect', size: 0.1, w: 0.045 }, tail: { type: 'up', len: 0.4, t: 0.028 }, fur: { len: 0.03, skirt: 0.85, droop: 1, beard: 0.5, density: 360 }, coat: { pattern: 'yorkie', a: '#4f5663', b: '#c58a4a' } }),
  'shih-tzu': dog({ legLen: 0.26, L: 0.44, D: 0.18, W: 0.15, legT: 0.045, neckLen: 0.12, tilt: 0.5, head: 0.14, skullW: 1, dome: 0.5, snout: 0.04, snoutW: 0.05, jowl: 0, eye: 1.2, ear: { type: 'long', size: 0.17, w: 0.08 }, tail: { type: 'curl', len: 0.45, t: 0.04 }, fur: { len: 0.035, skirt: 1, droop: 1, beard: 0.9, feather: 1, topknot: 0.6 }, coat: { pattern: 'shihtzu', a: WHITE, b: '#c99760' } }),
  maltes: dog({ legLen: 0.28, L: 0.42, D: 0.17, W: 0.14, legT: 0.04, neckLen: 0.13, tilt: 0.5, head: 0.12, dome: 0.4, snout: 0.07, snoutW: 0.042, jowl: 0, eye: 1.15, ear: { type: 'long', size: 0.17, w: 0.07 }, tail: { type: 'curl', len: 0.45, t: 0.04 }, fur: { len: 0.035, skirt: 1, droop: 1, beard: 0.7, feather: 1 }, coat: { a: '#f6f2ea', lightBelly: 0, eye: '#120c08' } }),
  schnauzer: dog({ legLen: 0.38, L: 0.42, D: 0.18, W: 0.13, legT: 0.04, neckLen: 0.18, tilt: 0.55, head: 0.12, skullW: 0.78, skullH: 0.78, snout: 0.16, snoutW: 0.055, drop: 0, jowl: 0, brow: 1, ear: { type: 'button', size: 0.09, w: 0.05 }, tail: { type: 'up', len: 0.22, t: 0.035 }, fur: { len: 0.012, beard: 1, feather: 0.6 }, coat: { pattern: 'schnauzer', a: '#76767a', b: '#cfcdc7' } }),
  'border-collie': dog({ legLen: 0.4, L: 0.48, D: 0.19, W: 0.13, tuck: 0.45, neckLen: 0.2, head: 0.12, snout: 0.14, snoutW: 0.05, jowl: 0.1, ear: { type: 'semi', size: 0.12, w: 0.055 }, tail: { type: 'sabre', len: 0.65, t: 0.036 }, fur: { len: 0.028, ruff: 0.7, feather: 0.7, droop: 0.4 }, coat: { pattern: 'tuxedo', a: BLACK, c: WHITE } }),
  boxer: dog({ legLen: 0.45, L: 0.46, D: 0.22, W: 0.15, tuck: 0.5, legT: 0.045, neckLen: 0.22, neckT: 0.095, tilt: 0.6, head: 0.14, skullW: 0.85, skullH: 0.9, snout: 0.06, snoutW: 0.075, drop: -0.01, jowl: 0.85, brow: 0.6, wrinkles: 0.3, ear: { type: 'flop', size: 0.1, w: 0.05 }, tail: { type: 'stub', len: 0.14, t: 0.035 }, fur: { len: 0.004 }, coat: { pattern: 'mask', a: '#c27a3e', b: BLACK, whiteChest: true, whiteFeet: true, lightBelly: 0 } }),
  pitbull: dog({ legLen: 0.38, L: 0.46, D: 0.22, W: 0.17, tuck: 0.45, legT: 0.05, neckLen: 0.17, neckT: 0.11, tilt: 0.7, head: 0.15, skullW: 1.05, snout: 0.1, snoutW: 0.07, jowl: 0.3, brow: 0.5, ear: { type: 'rose', size: 0.09, w: 0.05 }, tail: { type: 'whip', len: 0.45, t: 0.035 }, fur: { len: 0.004 }, coat: { a: '#6f7377', whiteChest: true, nose: '#3d3a3a', eye: '#7a5a2a', lightBelly: 0 } }),
  'dogo-argentino': dog({ legLen: 0.44, L: 0.5, D: 0.22, W: 0.16, tuck: 0.4, legT: 0.05, neckLen: 0.2, neckT: 0.11, head: 0.155, skullW: 1, snout: 0.13, snoutW: 0.075, jowl: 0.45, ear: { type: 'flop', size: 0.1, w: 0.05 }, tail: { type: 'sabre', len: 0.55, t: 0.04 }, fur: { len: 0.004 }, coat: { a: '#f4efe8', lightBelly: 0 } }),
  rottweiler: dog({ legLen: 0.42, L: 0.5, D: 0.24, W: 0.17, tuck: 0.3, legT: 0.055, neckLen: 0.18, neckT: 0.12, head: 0.16, skullW: 1, snout: 0.11, snoutW: 0.07, jowl: 0.45, ear: { type: 'flop', size: 0.1, w: 0.05 }, tail: { type: 'otter', len: 0.5, t: 0.04 }, fur: { len: 0.008 }, coat: { pattern: 'blackTan', a: BLACK, b: '#9e5a2a' } }),
  husky: dog({ legLen: 0.42, L: 0.48, D: 0.2, W: 0.14, tuck: 0.4, neckLen: 0.2, tilt: 0.7, head: 0.12, snout: 0.14, snoutW: 0.052, jowl: 0, ear: { type: 'erect', size: 0.12, w: 0.06 }, tail: { type: 'curl', len: 0.6, t: 0.045 }, fur: { len: 0.03, ruff: 0.6, feather: 0.4, density: 400 }, coat: { pattern: 'husky', a: '#585a62', c: WHITE, eye: '#6fb6e8' } }),
  'boston-terrier': dog({ legLen: 0.36, L: 0.4, D: 0.18, W: 0.14, tuck: 0.45, legT: 0.038, neckLen: 0.15, tilt: 0.55, head: 0.135, skullW: 1, skullH: 0.95, dome: 0.3, snout: 0.04, snoutW: 0.055, drop: 0, jowl: 0.2, eye: 1.25, ear: { type: 'bat', size: 0.13, w: 0.065 }, tail: { type: 'stub', len: 0.1, t: 0.03 }, fur: { len: 0.004 }, coat: { pattern: 'boston', a: BLACK, c: WHITE } }),
  cocker: dog({ legLen: 0.33, L: 0.44, D: 0.2, W: 0.14, neckLen: 0.17, head: 0.13, dome: 0.4, snout: 0.1, snoutW: 0.055, jowl: 0.3, ear: { type: 'long', size: 0.2, w: 0.075 }, tail: { type: 'up', len: 0.3, t: 0.035 }, fur: { len: 0.026, feather: 1, droop: 0.7, skirt: 0.35 }, coat: { a: '#b8742f', lightBelly: 0.2 } }),
  galgo: dog({ legLen: 0.56, L: 0.5, D: 0.2, W: 0.1, tuck: 0.9, legT: 0.03, neckLen: 0.3, neckT: 0.065, tilt: 0.7, head: 0.1, skullW: 0.65, skullH: 0.65, snout: 0.2, snoutW: 0.04, jowl: 0, brow: 0.2, ear: { type: 'rose', size: 0.08, w: 0.04 }, tail: { type: 'whip', len: 0.9, t: 0.022 }, fur: { len: 0.003 }, coat: { a: '#b98d62', lightBelly: 0.4 } }),
  shiba: dog({ legLen: 0.36, L: 0.42, D: 0.19, W: 0.14, neckLen: 0.17, tilt: 0.6, head: 0.125, skullW: 0.95, snout: 0.1, snoutW: 0.05, jowl: 0, ear: { type: 'erect', size: 0.1, w: 0.06 }, tail: { type: 'curl', len: 0.55, t: 0.05 }, fur: { len: 0.02, ruff: 0.3 }, coat: { pattern: 'urajiro', a: '#c4662a', c: '#f4e7d4' } }),
  pomerania: dog({ legLen: 0.26, L: 0.34, D: 0.19, W: 0.15, tuck: 0.2, neckLen: 0.1, tilt: 0.5, head: 0.12, skullW: 1, dome: 0.5, snout: 0.06, snoutW: 0.035, jowl: 0, eye: 1.2, ear: { type: 'erect', size: 0.07, w: 0.04 }, tail: { type: 'curl', len: 0.45, t: 0.05 }, fur: { len: 0.055, ruff: 1, droop: 0.2, density: 340, feather: 0.6 }, coat: { a: '#d88a3c', lightBelly: 0.3 } }),
  'gato-comun': cat({ coat: { pattern: 'tabby', a: '#8a7155', b: '#2e2620', whiteChest: true } }),
  siames: cat({ L: 0.42, W: 0.1, head: 0.1, skullW: 0.85, snout: 0.06, snoutW: 0.036, ear: { size: 0.115, w: 0.06 }, fur: { len: 0.006 }, coat: { pattern: 'colorpoint', a: '#efe3cb', b: '#4a3428', eye: '#5ea6e6', lightBelly: 0 } }),
  persa: cat({ legLen: 0.24, L: 0.4, D: 0.18, W: 0.15, head: 0.13, skullW: 1.15, skullH: 1, dome: 0.3, snout: 0.012, snoutW: 0.05, ear: { size: 0.06, w: 0.045 }, tail: { len: 0.6, t: 0.04 }, fur: { len: 0.05, density: 340, droop: 0.4, ruff: 0.8, feather: 0.5 }, coat: { a: '#f1ede6', eye: '#d78a2b', lightBelly: 0 } }),
  'maine-coon': cat({ legLen: 0.36, L: 0.5, D: 0.19, W: 0.14, head: 0.13, snout: 0.05, snoutW: 0.05, ear: { size: 0.12, w: 0.065 }, tail: { len: 0.9, t: 0.04 }, fur: { len: 0.035, ruff: 0.8, feather: 0.6, droop: 0.3 }, coat: { pattern: 'tabby', a: '#7b6250', b: '#2b221c', whiteChest: true, eye: '#b5a33a' } }),
}
