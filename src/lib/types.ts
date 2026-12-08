export type Finish =
  | 'nacarada' // pearl-like, soft sheen
  | 'mora' // blackberry: cluster of tiny spheres
  | 'tornasolada' // iridescent
  | 'metalizada' // shiny metal inside a clear shell
  | 'metal' // solid gold / silver
  | 'perla'
  | 'plastica' // glossy plastic
  | 'translucida'
  | 'mate'

/** cuenta = round bead, pase = spacer piece, pasante = wide feature bead with a motif */
export type CatalogCategory = 'cuenta' | 'pase' | 'pasante'

export type CharmShape = 'estrella' | 'corazon' | 'flor' | 'hueso' | 'huella' | 'variado'

export interface CatalogItem {
  id: string
  category: CatalogCategory
  name: string
  /** main colour (hex) used to paint the 3D piece */
  color: string
  /** optional second colour, e.g. multicolor pieces */
  color2?: string | null
  finish?: Finish | null
  shape?: CharmShape | null
  size_mm?: number | null
  price: number
  image_url?: string | null
  description?: string | null
  active: boolean
  sort: number
}

export type Species = 'perro' | 'gato' | 'otro'
export type PetSize = 'mini' | 'chico' | 'mediano' | 'grande' | 'gigante'

export interface Pet {
  id: string
  owner_id: string
  name: string
  species: Species
  breed?: string | null
  size?: PetSize | null
  neck_cm?: number | null
  weight_kg?: number | null
  birthday?: string | null
  personality?: string[] | null
  favorite_color?: string | null
  notes?: string | null
  photo_url?: string | null
  created_at?: string
}

export interface Profile {
  id: string
  email: string
  full_name?: string | null
  phone?: string | null
  city?: string | null
  is_admin?: boolean
}

export type CollarStyle = 'cuentas' | 'trenzado'

export type DijeShape = 'hueso' | 'circulo' | 'flor'

export interface CollarDesign {
  style: CollarStyle
  /** circumference of the neck in cm, the collar adds comfort room */
  neck_cm: number
  /** the mostacillas, in order, sitting at the front of the collar (max 10) */
  pattern: string[]
  /** braided: two thread colours (one per side). Regulable: the first one is the cord colour */
  braid_colors: string[]
  /** with a name tag (dije) hanging at the front */
  dije: boolean
  dije_color: string
  dije_shape: DijeShape
  /** phone printed on paper inside the dije; can differ from the account phone */
  dije_phone?: string
  /** the customer set the neck size on purpose (required for the braided collar, which has a fixed buckle) */
  neck_set?: boolean
  /** pasantes placed at the front of the collar (0-3) */
  feature_ids: string[]
  engraving: string
  notes: string
}

export type OrderStatus = 'nuevo' | 'confirmado' | 'en_produccion' | 'listo' | 'entregado' | 'cancelado'

export interface Order {
  id: string
  user_id: string
  pet_id: string | null
  pet_snapshot: Partial<Pet> | null
  customer_snapshot: Partial<Profile> | null
  design: CollarDesign
  summary: string
  total: number
  status: OrderStatus
  created_at: string
}

/** Editable site text/settings, stored as key -> json */
export interface SiteContent {
  hero: { kicker: string; title: string; highlight: string; subtitle: string; cta: string }
  marquee: string[]
  steps: { title: string; text: string }[]
  about: { title: string; text: string; signature: string }
  faq: { q: string; a: string }[]
  contact: { whatsapp: string; email: string; instagram: string; city: string }
  pricing: {
    trenzado_con: number
    trenzado_sin: number
    regulable_con: number
    regulable_sin: number
    /** regulable with dije is not on sale yet */
    regulable_con_pronto: boolean
    currency: string
    show_prices: boolean
  }
  admins: string[]
}
