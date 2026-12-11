import type { StatusMessages } from './mailTemplate'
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
  /** units left; null/undefined = no limit */
  stock?: number | null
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

export type GlitterKind = 'fino' | 'escamas' | 'estrellas' | 'corazones' | 'petalos'
/** glitter or little shapes poured into the dije's resin */
export interface DijeGlitter {
  kind: GlitterKind
  /** keys from GLITTER_COLORS (max 3) */
  colors: string[]
  /** 1 = un toque, 2 = medio, 3 = bien cargado */
  amount: 1 | 2 | 3
}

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
  /** null/undefined = plain resin */
  dije_glitter?: DijeGlitter | null
  /** anything else the customer wants on the dije, in their words */
  dije_notes?: string
  /** the customer set the neck size on purpose (required for the braided collar, which has a fixed buckle) */
  neck_set?: boolean
  /** pasantes placed at the front of the collar (0-3) */
  feature_ids: string[]
  engraving: string
  notes: string
}

/** status keys are set by the admin (site_content.order_statuses); 'nuevo' is always the first one */
export type OrderStatus = string

export interface StatusDef extends StatusMessages {
  key: string
  label: string
  /** tailwind background class or a hex colour */
  color: string
  /** a cancelled-type status: doesn't count as a sale */
  cancel?: boolean
}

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
  /** short code shown to the customer and in the WhatsApp message, e.g. OC-7K2QD */
  code?: string | null
  source?: 'web' | 'manual' | 'whatsapp'
  deleted_at?: string | null
  admin_note?: string | null
  /** discount code used on the order (the database checks it and fills discount/subtotal) */
  discount_code?: string | null
  /** price before the discount */
  subtotal?: number | null
  /** amount taken off by the code */
  discount?: number | null
}

/** a discount code the admins create: a % or a fixed amount, optionally from a minimum purchase */
export interface DiscountCode {
  id: string
  code: string
  kind: 'percent' | 'fixed'
  value: number
  /** minimum purchase for it to apply (0 = every purchase) */
  min_total: number
  active: boolean
  starts_at?: string | null // yyyy-mm-dd
  ends_at?: string | null
  /** how many orders can use it in total (null = no limit) */
  max_uses?: number | null
  once_per_customer: boolean
  note?: string | null
  created_at: string
  /** orders that used it (filled by the admin list) */
  uses?: number
}

/** answer of the code check at checkout */
export type DiscountCheck = { ok: true; code: string; discount: number; total: number; message: string } | { ok: false; message: string }

/** a money movement that isn't a web order: purchase invoices, expenses, other income */
export interface Movement {
  id: string
  kind: 'egreso' | 'ingreso'
  date: string // yyyy-mm-dd
  supplier?: string | null
  category: string
  description?: string | null
  amount: number
  payment_method?: string | null
  invoice_number?: string | null
  receipt_path?: string | null
  created_at: string
}

export interface StockAlert {
  id: string
  item_id: string
  email: string
  user_id?: string | null
  created_at: string
  notified_at?: string | null
}

export interface Review {
  id: string
  order_id: string
  user_id: string
  rating: number
  text: string
  author_name?: string | null
  pet_name?: string | null
  product?: string | null
  approved: boolean
  created_at: string
}

export interface MailSettings {
  enabled: boolean
  /** Gmail (or any SMTP) account that sends the emails */
  sender: string
  /** account that logs in to the mail server, when it is not the sender (Gmail "send mail as" alias) */
  login?: string
  /** app password of that account */
  password: string
  host: string
  port: number
  /** where new-order notices for the shop go */
  notify_to: string
  on_new_order: boolean
  on_status: boolean
}

/** Editable site text/settings, stored as key -> json */
export interface SiteContent {
  hero: { kicker: string; title: string; highlight: string; subtitle: string; cta: string }
  marquee: string[]
  /** home photo collage (max 5); the second one is the big one in the middle and shows its caption */
  gallery: { url: string; alt: string; caption?: string }[]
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
  order_statuses: StatusDef[]
  tracking: { ga_id: string; pixel_id: string }
  /** things without a count that ran out, as "kind:value" (see lib/availability) */
  availability: { off: string[] }
}
