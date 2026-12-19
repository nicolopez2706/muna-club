/**
 * Data layer. Every screen talks to this file only.
 * With Supabase configured it uses the real backend; otherwise it keeps data in localStorage (demo mode)
 * so the site can be previewed and tested before the backend exists.
 */
import { supabase } from './supabase'
import { DEFAULT_CATALOG, DEFAULT_CONTENT } from './defaults'
import type { CatalogItem, DiscountCheck, DiscountCode, MailSettings, Movement, Order, OrderStatus, Pet, Profile, Review, SiteContent, StockAlert } from './types'

/**
 * A real UUID v4 everywhere. Some phone browsers (in-app ones like Instagram's, older iOS) have no
 * crypto.randomUUID, and the database only takes proper UUIDs, so build one from random bytes.
 */
export function uid(): string {
  const c = globalThis.crypto
  if (c?.randomUUID) {
    try {
      return c.randomUUID()
    } catch {
      /* not a secure context: fall through */
    }
  }
  const b = new Uint8Array(16)
  if (c?.getRandomValues) c.getRandomValues(b)
  else for (let i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256)
  b[6] = (b[6] & 0x0f) | 0x40 // version 4
  b[8] = (b[8] & 0x3f) | 0x80 // variant
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/* ---------------- demo storage ---------------- */
const LS = 'muna-demo-v1'
interface DemoDB {
  content: Partial<SiteContent>
  catalog: CatalogItem[]
  pets: Pet[]
  orders: Order[]
  profiles: Profile[]
  session: string | null
  alerts?: StockAlert[]
  reviews?: Review[]
  movements?: Movement[]
  discounts?: DiscountCode[]
  drafts?: Record<string, unknown>
  private?: Record<string, unknown>
}
const demo = {
  read(): DemoDB {
    try {
      const raw = localStorage.getItem(LS)
      if (raw) return JSON.parse(raw)
    } catch {
      /* ignore */
    }
    return { content: {}, catalog: DEFAULT_CATALOG, pets: [], orders: [], profiles: [], session: null }
  },
  write(db: DemoDB) {
    localStorage.setItem(LS, JSON.stringify(db))
  },
  update(fn: (db: DemoDB) => void) {
    const db = demo.read()
    fn(db)
    demo.write(db)
    return db
  },
}

const authListeners = new Set<(p: Profile | null) => void>()
const emitAuth = (p: Profile | null) => authListeners.forEach((l) => l(p))

function mergeContent(partial: Partial<SiteContent> | null | undefined): SiteContent {
  const out = structuredClone(DEFAULT_CONTENT) as unknown as Record<string, unknown>
  for (const [k, v] of Object.entries(partial ?? {})) {
    const base = out[k]
    out[k] = base && typeof base === 'object' && !Array.isArray(base) && v && typeof v === 'object' && !Array.isArray(v) ? { ...base, ...v } : v
  }
  return out as unknown as SiteContent
}

function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(friendlyDbError(res.error.message))
  return res.data as T
}

/** errors that mean a SQL file was not run yet in Supabase */
function friendlyDbError(msg: string) {
  if (/discount/i.test(msg) && /does not exist|schema cache|could not find/i.test(msg)) return 'Falta correr descuentos.sql en Supabase (SQL Editor).'
  if (/movements|bucket not found/i.test(msg)) return 'Falta correr contabilidad.sql en Supabase (SQL Editor).'
  if (/permission denied for table/i.test(msg)) return 'Falta correr permisos.sql en Supabase (SQL Editor).'
  if (/does not exist|could not find the table|schema cache/i.test(msg)) return 'Falta correr admin-v2.sql en Supabase (SQL Editor).'
  return msg
}

/* ---------------- auth ---------------- */
export const auth = {
  async current(): Promise<Profile | null> {
    if (!supabase) {
      const db = demo.read()
      return db.profiles.find((p) => p.id === db.session) ?? null
    }
    const { data } = await supabase.auth.getUser()
    if (!data.user) return null
    return loadProfile(data.user.id, data.user.email ?? '')
  },

  onChange(cb: (p: Profile | null) => void) {
    authListeners.add(cb)
    let unsub = () => {}
    if (supabase) {
      // never await supabase calls inside this callback: it holds the auth lock and every later request would hang
      const { data } = supabase.auth.onAuthStateChange((_e, session) => {
        setTimeout(async () => cb(session?.user ? await loadProfile(session.user.id, session.user.email ?? '') : null), 0)
      })
      unsub = () => data.subscription.unsubscribe()
    }
    return () => {
      authListeners.delete(cb)
      unsub()
    }
  },

  async signUp(email: string, password: string, full_name: string, phone: string) {
    email = email.trim().toLowerCase()
    if (!supabase) {
      const db = demo.update((db) => {
        let p = db.profiles.find((x) => x.email === email)
        if (!p) {
          p = { id: uid(), email, full_name, phone, is_admin: true }
          db.profiles.push(p)
        }
        db.session = p.id
      })
      emitAuth(db.profiles.find((p) => p.id === db.session) ?? null)
      return { needsConfirmation: false }
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name, phone }, emailRedirectTo: `${location.origin}/cuenta` },
    })
    if (error) throw new Error(translateAuthError(error.message))
    // Supabase answers "ok" for an email that already has an account, but with no identities
    if (data.user && !data.session && (data.user.identities?.length ?? 0) === 0) throw new Error('Ya existe una cuenta con ese email. Probá iniciar sesión o recuperar la contraseña.')
    return { needsConfirmation: !data.session }
  },

  async signIn(email: string, password: string) {
    email = email.trim().toLowerCase()
    if (!supabase) {
      const db = demo.update((db) => {
        let p = db.profiles.find((x) => x.email === email)
        if (!p) {
          p = { id: uid(), email, full_name: email.split('@')[0], is_admin: true }
          db.profiles.push(p)
        }
        db.session = p.id
      })
      emitAuth(db.profiles.find((p) => p.id === db.session) ?? null)
      return
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(translateAuthError(error.message))
  },

  /** true when Google sign-in is turned on in Supabase (Authentication > Providers) */
  async googleEnabled() {
    if (!supabase) return false
    try {
      const url = import.meta.env.VITE_SUPABASE_URL as string
      const r = await fetch(`${url.replace(/\/+$/, '')}/auth/v1/settings`, { headers: { apikey: import.meta.env.VITE_SUPABASE_ANON_KEY as string } })
      return !!(await r.json())?.external?.google
    } catch {
      return false
    }
  },

  async signInWithGoogle(next = '/cuenta') {
    if (!supabase) throw new Error('Google se activa cuando conectemos Supabase.')
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}${next.startsWith('/') && !next.startsWith('//') ? next : '/cuenta'}` } })
    if (error) throw new Error(error.message)
  },

  async resetPassword(email: string) {
    if (!supabase) return
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/cuenta` })
    if (error) throw new Error(translateAuthError(error.message))
  },

  async updatePassword(password: string) {
    if (!supabase) return
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw new Error(translateAuthError(error.message))
  },

  async signOut() {
    if (!supabase) {
      demo.update((db) => (db.session = null))
      emitAuth(null)
      return
    }
    await supabase.auth.signOut()
  },

  async updateProfile(patch: Partial<Profile>) {
    const me = await auth.current()
    if (!me) throw new Error('Iniciá sesión')
    const clean = Object.fromEntries(Object.entries({ full_name: patch.full_name, phone: patch.phone, city: patch.city }).filter(([, v]) => v !== undefined))
    if (!supabase) {
      const db = demo.update((db) => Object.assign(db.profiles.find((p) => p.id === me.id)!, clean))
      emitAuth(db.profiles.find((p) => p.id === me.id) ?? null)
      return
    }
    must(await supabase.from('profiles').update(clean).eq('id', me.id))
    emitAuth(await auth.current())
  },
}

async function loadProfile(id: string, email: string): Promise<Profile> {
  const [{ data }, admin] = await Promise.all([
    supabase!.from('profiles').select('*').eq('id', id).maybeSingle(),
    supabase!.rpc('is_admin').then((r) => r.data === true, () => false),
  ])
  // the database decides who is admin (the list of admin emails is not public)
  return { id, email, ...(data ?? {}), is_admin: admin }
}

function translateAuthError(msg: string) {
  if (/invalid login/i.test(msg)) return 'Email o contraseña incorrectos.'
  if (/already registered/i.test(msg)) return 'Ya existe una cuenta con ese email. Probá iniciar sesión.'
  if (/password should be/i.test(msg)) return 'La contraseña tiene que tener al menos 6 caracteres.'
  if (/email not confirmed/i.test(msg)) return 'Confirmá tu email con el link que te mandamos.'
  if (/different from the old/i.test(msg)) return 'Elegí una contraseña distinta a la anterior.'
  if (/rate limit|security purposes/i.test(msg)) return 'Esperá un minuto antes de pedir otro link.'
  return msg
}

/* ---------------- site content ---------------- */
export const content = {
  async get(): Promise<SiteContent> {
    if (!supabase) return mergeContent(demo.read().content)
    const { data } = await supabase.from('site_content').select('key,value')
    const partial = Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]))
    return mergeContent(partial)
  },
  async save<K extends keyof SiteContent>(key: K, value: SiteContent[K]) {
    if (!supabase) {
      demo.update((db) => (db.content[key] = value))
      return
    }
    must(await supabase.from('site_content').upsert({ key, value, updated_at: new Date().toISOString() }))
  },
}

/* ---------------- catalogue ---------------- */
export const catalog = {
  async list(includeInactive = false): Promise<CatalogItem[]> {
    let items: CatalogItem[]
    if (!supabase) items = demo.read().catalog
    else items = must(await supabase.from('catalog_items').select('*').order('sort')) ?? []
    if (supabase && items.length === 0) items = DEFAULT_CATALOG // empty DB: show seed so the site never looks broken
    return items.filter((i) => includeInactive || i.active).sort((a, b) => a.sort - b.sort)
  },
  async upsert(item: Partial<CatalogItem>): Promise<CatalogItem> {
    const row = { ...item, id: item.id ?? uid() } as CatalogItem
    if (supabase) {
      // first edit ever: store the whole seed catalogue so no piece disappears from the site
      const { count } = await supabase.from('catalog_items').select('id', { count: 'exact', head: true })
      if (!count) must(await supabase.from('catalog_items').upsert(DEFAULT_CATALOG))
    }
    if (!supabase) {
      demo.update((db) => {
        const i = db.catalog.findIndex((c) => c.id === row.id)
        if (i >= 0) db.catalog[i] = { ...db.catalog[i], ...row }
        else db.catalog.push(row)
      })
      return row
    }
    return must(await supabase.from('catalog_items').upsert(row).select().single())
  },
  async remove(id: string) {
    if (!supabase) {
      demo.update((db) => (db.catalog = db.catalog.filter((c) => c.id !== id)))
      return
    }
    must(await supabase.from('catalog_items').delete().eq('id', id))
  },
  /** stock is live right away (it's not part of the drafts); null = no limit */
  async setStock(id: string, stock: number | null) {
    if (!supabase) {
      demo.update((db) => {
        const it = db.catalog.find((c) => c.id === id)
        if (it) it.stock = stock
      })
      return
    }
    must(await supabase.from('catalog_items').update({ stock }).eq('id', id))
  },
  /** copies the seed list into the database (admin, first run) */
  async importDefaults() {
    if (!supabase) {
      demo.update((db) => (db.catalog = DEFAULT_CATALOG))
      return
    }
    must(await supabase.from('catalog_items').upsert(DEFAULT_CATALOG))
  },
}

/* ---------------- pets ---------------- */
export const pets = {
  /** admin: every customer's pets */
  async all(): Promise<Pet[]> {
    if (!supabase) return demo.read().pets
    return must(await supabase.from('pets').select('*').order('created_at', { ascending: false })) ?? []
  },
  async mine(): Promise<Pet[]> {
    const me = await auth.current()
    if (!me) return []
    if (!supabase) return demo.read().pets.filter((p) => p.owner_id === me.id)
    return must(await supabase.from('pets').select('*').eq('owner_id', me.id).order('created_at')) ?? []
  },
  async save(pet: Partial<Pet>): Promise<Pet> {
    const me = await auth.current()
    if (!me) throw new Error('Iniciá sesión para guardar a tu mascota')
    const row = { ...pet, id: pet.id ?? uid(), owner_id: me.id } as Pet
    if (!supabase) {
      demo.update((db) => {
        const i = db.pets.findIndex((p) => p.id === row.id)
        if (i >= 0) db.pets[i] = row
        else db.pets.push({ ...row, created_at: new Date().toISOString() })
      })
      return row
    }
    return must(await supabase.from('pets').upsert(row).select().single())
  },
  async remove(id: string) {
    if (!supabase) {
      demo.update((db) => (db.pets = db.pets.filter((p) => p.id !== id)))
      return
    }
    must(await supabase.from('pets').delete().eq('id', id))
  },
}

/* ---------------- orders ---------------- */
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** short, readable order code: OC-7K2QD */
export const newOrderCode = () => 'OC-' + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('')

/** asks the mail function (if the shop set it up) to send the automatic emails; never blocks the UI */
/** sends a mail through the function and says in plain words what happened (shown to the admin) */
async function mailOutcome(body: Record<string, unknown>): Promise<string | null> {
  if (!supabase) return null
  const { data, error } = await supabase.functions.invoke('notify', { body: { ...body, site_url: location.origin } })
  if (error) {
    const ctx = (error as { context?: Response }).context
    const detail = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null
    if (typeof detail === 'string') return `No se mandó el mail: ${/Invalid login|535|Username and Password/i.test(detail) ? 'Gmail no aceptó la clave de aplicación' : detail}`
    return 'No se mandó el mail: no respondió la función "notify" de Supabase'
  }
  const r = String(data ?? '')
  if (r === 'sent') return '✉️ Mail enviado al cliente'
  if (r.startsWith('sent:')) return `✉️ Mail enviado a ${r.slice(5)}`
  if (r === 'mails apagados') return 'Sin mail: "Mandar mails automáticos" está apagado en Ajustes'
  if (r === 'nada para mandar') return 'Sin mail: el aviso de cambio de estado está apagado en Ajustes'
  if (r === 'el cliente no tiene email') return 'Sin mail: este pedido no tiene email del cliente'
  if (r === 'este estado no manda mail') return null
  return r ? `Mail: ${r}` : null
}

function notify(body: Record<string, unknown>) {
  if (!supabase) return
  supabase.functions.invoke('notify', { body: { ...body, site_url: location.origin } }).catch(() => {})
}

export const orders = {
  async create(o: Omit<Order, 'id' | 'user_id' | 'status' | 'created_at'>): Promise<Order> {
    const me = await auth.current()
    if (!me) throw new Error('Iniciá sesión para enviar tu pedido')
    const row: Order = { ...o, code: o.code ?? newOrderCode(), source: 'web', id: uid(), user_id: me.id, status: 'nuevo', created_at: new Date().toISOString() }
    // the database checks the code and sets subtotal/discount/total itself; without a code the column isn't sent
    if (!row.discount_code) delete row.discount_code
    delete row.subtotal
    delete row.discount
    if (!supabase) {
      if (row.discount_code) {
        const r = discountCheck(row.discount_code, row.total, demo.read(), me.id)
        if (!r.ok) throw new Error(r.message)
        Object.assign(row, { discount_code: r.code, subtotal: row.total, discount: r.discount, total: r.total })
      }
      demo.update((db) => {
        db.orders.unshift(row)
        // same as the database trigger: each web order takes its pieces from stock
        for (const id of [...(row.design?.pattern ?? []), ...(row.design?.feature_ids ?? [])]) {
          const it = db.catalog.find((c) => c.id === id)
          if (it && it.stock != null) it.stock = Math.max(0, it.stock - 1)
        }
      })
      return row
    }
    const saved = must<Order>(await supabase.from('orders').insert(row).select().single())
    notify({ type: 'order_created', order_id: row.id })
    return saved
  },
  async mine(): Promise<Order[]> {
    const me = await auth.current()
    if (!me) return []
    if (!supabase) return demo.read().orders.filter((o) => o.user_id === me.id && !o.deleted_at)
    return must(await supabase.from('orders').select('*').eq('user_id', me.id).is('deleted_at', null).order('created_at', { ascending: false })) ?? []
  },
  /** every order, the trash included (filter by deleted_at) */
  async all(): Promise<Order[]> {
    if (!supabase) return demo.read().orders
    return must(await supabase.from('orders').select('*').order('created_at', { ascending: false })) ?? []
  },
  async setStatus(id: string, status: OrderStatus) {
    if (!supabase) {
      demo.update((db) => {
        const o = db.orders.find((x) => x.id === id)
        if (o) o.status = status
      })
      return
    }
    must(await supabase.from('orders').update({ status }).eq('id', id))
    return mailOutcome({ type: 'status_changed', order_id: id })
  },
  async update(id: string, patch: Partial<Order>) {
    if (!supabase) {
      demo.update((db) => Object.assign(db.orders.find((x) => x.id === id) ?? {}, patch))
      return
    }
    must(await supabase.from('orders').update(patch).eq('id', id))
  },
  /** admin: a sale made outside the web (in person, Instagram, WhatsApp) */
  async createManual(o: Partial<Order>): Promise<Order> {
    const row = { status: 'nuevo', source: 'manual', summary: '', total: 0, pet_id: null, pet_snapshot: null, customer_snapshot: null, user_id: null, ...o, code: o.code || newOrderCode(), id: uid(), created_at: o.created_at ?? new Date().toISOString() } as unknown as Order
    if (!supabase) {
      demo.update((db) => db.orders.unshift(row))
      return row
    }
    return must<Order>(await supabase.from('orders').insert(row).select().single())
  },
  trash: (id: string) => orders.update(id, { deleted_at: new Date().toISOString() }),
  restore: (id: string) => orders.update(id, { deleted_at: null }),
  async destroy(id: string) {
    if (!supabase) {
      demo.update((db) => (db.orders = db.orders.filter((o) => o.id !== id)))
      return
    }
    must(await supabase.from('orders').delete().eq('id', id))
  },
}

/* ---------------- customers (admin) ---------------- */
export const customers = {
  async all(): Promise<Profile[]> {
    if (!supabase) return demo.read().profiles
    return must(await supabase.from('profiles').select('*').order('created_at', { ascending: false })) ?? []
  },
}

/* ---------------- "avisame cuando vuelva" ---------------- */
export const stockAlerts = {
  async add(item_id: string, email: string) {
    email = email.trim().toLowerCase()
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Revisá el email')
    if (!supabase) {
      demo.update((db) => {
        db.alerts ??= []
        if (!db.alerts.some((a) => a.item_id === item_id && a.email === email && !a.notified_at)) db.alerts.push({ id: uid(), item_id, email, created_at: new Date().toISOString() })
      })
      return
    }
    const { error } = await supabase.from('stock_alerts').insert({ item_id, email })
    // already on the list: that's fine
    if (error && !/duplicate|unique/i.test(error.message)) throw new Error(error.message)
  },
  async all(): Promise<StockAlert[]> {
    if (!supabase) return demo.read().alerts ?? []
    return must(await supabase.from('stock_alerts').select('*').order('created_at', { ascending: false })) ?? []
  },
  async markNotified(ids: string[]) {
    const at = new Date().toISOString()
    if (!supabase) {
      demo.update((db) => (db.alerts ?? []).forEach((a) => ids.includes(a.id) && (a.notified_at = at)))
      return
    }
    must(await supabase.from('stock_alerts').update({ notified_at: at }).in('id', ids))
  },
  async remove(id: string) {
    if (!supabase) {
      demo.update((db) => (db.alerts = (db.alerts ?? []).filter((a) => a.id !== id)))
      return
    }
    must(await supabase.from('stock_alerts').delete().eq('id', id))
  },
}

/* ---------------- reviews ---------------- */
export const reviews = {
  async published(): Promise<Review[]> {
    if (!supabase) return (demo.read().reviews ?? []).filter((r) => r.approved)
    return must(await supabase.from('reviews').select('*').eq('approved', true).order('created_at', { ascending: false }).limit(12)) ?? []
  },
  async mine(): Promise<Review[]> {
    const me = await auth.current()
    if (!me) return []
    if (!supabase) return (demo.read().reviews ?? []).filter((r) => r.user_id === me.id)
    return must(await supabase.from('reviews').select('*').eq('user_id', me.id)) ?? []
  },
  async add(r: Pick<Review, 'order_id' | 'rating' | 'text' | 'author_name' | 'pet_name' | 'product'>) {
    const me = await auth.current()
    if (!me) throw new Error('Iniciá sesión')
    const row = { ...r, id: uid(), user_id: me.id, approved: false, created_at: new Date().toISOString() }
    if (!supabase) {
      demo.update((db) => (db.reviews ??= []).push(row))
      return
    }
    const { error } = await supabase.from('reviews').insert(row)
    if (error) throw new Error(/duplicate|unique/i.test(error.message) ? 'Ya dejaste tu opinión de este pedido' : /row-level|policy/i.test(error.message) ? 'Solo quien compró puede opinar sobre este pedido' : error.message)
  },
  async all(): Promise<Review[]> {
    if (!supabase) return demo.read().reviews ?? []
    return must(await supabase.from('reviews').select('*').order('created_at', { ascending: false })) ?? []
  },
  async setApproved(id: string, approved: boolean) {
    if (!supabase) {
      demo.update((db) => (db.reviews ?? []).forEach((r) => r.id === id && (r.approved = approved)))
      return
    }
    must(await supabase.from('reviews').update({ approved }).eq('id', id))
  },
  async remove(id: string) {
    if (!supabase) {
      demo.update((db) => (db.reviews = (db.reviews ?? []).filter((r) => r.id !== id)))
      return
    }
    must(await supabase.from('reviews').delete().eq('id', id))
  },
}

/* ---------------- discount codes ---------------- */
const today = () => new Date().toLocaleDateString('en-CA') // yyyy-mm-dd, local time
const usedBy = (list: Order[], code: string) => list.filter((o) => !o.deleted_at && o.discount_code?.toUpperCase() === code.toUpperCase())
const fmt = (n: number) => '$' + new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 }).format(n)

/** demo-mode twin of the check_discount function in descuentos.sql */
function discountCheck(raw: string, total: number, db: DemoDB, userId?: string): DiscountCheck {
  const d = (db.discounts ?? []).find((x) => x.code.toUpperCase() === raw.trim().toUpperCase())
  if (!d || !d.active) return { ok: false, message: 'Ese código no existe o ya no está activo' }
  if (d.starts_at && today() < d.starts_at) return { ok: false, message: 'Ese código todavía no está vigente' }
  if (d.ends_at && today() > d.ends_at) return { ok: false, message: 'Ese código ya venció' }
  if (total < d.min_total) return { ok: false, message: `Este código es para compras desde ${fmt(d.min_total)}` }
  const used = usedBy(db.orders, d.code)
  if (d.max_uses != null && used.length >= d.max_uses) return { ok: false, message: 'Ese código ya se usó todas las veces posibles' }
  if (d.once_per_customer && userId && used.some((o) => o.user_id === userId)) return { ok: false, message: 'Ya usaste este código en otro pedido' }
  const off = Math.min(total, d.kind === 'percent' ? Math.round((total * d.value) / 100) : d.value)
  return { ok: true, code: d.code.toUpperCase(), discount: off, total: total - off, message: d.kind === 'percent' ? `${d.value}% de descuento` : `${fmt(d.value)} de descuento` }
}

const numDiscount = (d: DiscountCode): DiscountCode => ({ ...d, value: Number(d.value), min_total: Number(d.min_total) })
export type DiscountInput = Omit<DiscountCode, 'id' | 'created_at' | 'uses'>

export const discounts = {
  /** every code with how many (not trashed) orders used it; admin only */
  async all(): Promise<DiscountCode[]> {
    if (!supabase) {
      const db = demo.read()
      return (db.discounts ?? []).map((d) => ({ ...d, uses: usedBy(db.orders, d.code).length })).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    }
    const list = (must(await supabase.from('discount_codes').select('*').order('created_at', { ascending: false })) ?? []) as DiscountCode[]
    const used = (must(await supabase.from('orders').select('discount_code').not('discount_code', 'is', null).is('deleted_at', null)) ?? []) as { discount_code: string }[]
    return list.map((d) => ({ ...numDiscount(d), uses: used.filter((o) => o.discount_code.toUpperCase() === d.code.toUpperCase()).length }))
  },
  async save(d: DiscountInput, id?: string): Promise<DiscountCode> {
    const clean = { ...d, code: d.code.trim().toUpperCase() }
    if (!supabase) {
      let out!: DiscountCode
      demo.update((db) => {
        db.discounts ??= []
        if (db.discounts.some((x) => x.id !== id && x.code.toUpperCase() === clean.code)) throw new Error('Ya existe un código con ese nombre')
        const old = id ? db.discounts.find((x) => x.id === id) : undefined
        out = { ...clean, id: old?.id ?? uid(), created_at: old?.created_at ?? new Date().toISOString() }
        db.discounts = [...db.discounts.filter((x) => x.id !== out.id), out]
      })
      return out
    }
    const q = id ? supabase.from('discount_codes').update(clean).eq('id', id) : supabase.from('discount_codes').insert(clean)
    const res = await q.select().single()
    if (res.error && /duplicate key|unique/i.test(res.error.message)) throw new Error('Ya existe un código con ese nombre')
    return numDiscount(must(res) as DiscountCode)
  },
  async remove(id: string) {
    if (!supabase) {
      demo.update((db) => (db.discounts = (db.discounts ?? []).filter((x) => x.id !== id)))
      return
    }
    must(await supabase.from('discount_codes').delete().eq('id', id))
  },
  /** checks a code for a purchase amount (used at checkout) */
  async check(code: string, total: number): Promise<DiscountCheck> {
    if (!code.trim()) return { ok: false, message: 'Escribí un código' }
    if (!supabase) return discountCheck(code, total, demo.read(), (await auth.current())?.id)
    const { data, error } = await supabase.rpc('check_discount', { p_code: code.trim(), p_total: total })
    if (error) throw new Error(/check_discount|schema cache|does not exist/i.test(error.message) ? 'Los códigos de descuento todavía no están activos' : error.message)
    const r = data as DiscountCheck
    return r.ok ? { ...r, discount: Number(r.discount), total: Number(r.total) } : r
  },
}

/* ---------------- movements: purchase invoices, expenses and other income (admin only) ---------------- */
export type MovementInput = Omit<Movement, 'id' | 'created_at'>
const byDate = (a: Movement, b: Movement) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.created_at < b.created_at ? 1 : -1)
export const movements = {
  async all(): Promise<Movement[]> {
    if (!supabase) return [...(demo.read().movements ?? [])].sort(byDate)
    const { data, error } = await supabase.from('movements').select('*').order('date', { ascending: false }).order('created_at', { ascending: false })
    if (error) throw new Error(/does not exist|schema cache|movements/i.test(error.message) ? 'Falta correr contabilidad.sql en Supabase (SQL Editor).' : friendlyDbError(error.message))
    return (data ?? []).map((m) => ({ ...m, amount: Number(m.amount) }))
  },
  async save(m: MovementInput, id?: string): Promise<Movement> {
    if (!supabase) {
      let out!: Movement
      demo.update((db) => {
        db.movements ??= []
        const old = id ? db.movements.find((x) => x.id === id) : undefined
        out = { ...m, id: old?.id ?? uid(), created_at: old?.created_at ?? new Date().toISOString() }
        db.movements = [...db.movements.filter((x) => x.id !== out.id), out]
      })
      return out
    }
    const q = id ? supabase.from('movements').update(m).eq('id', id) : supabase.from('movements').insert(m)
    const row = must(await q.select().single()) as Movement
    return { ...row, amount: Number(row.amount) }
  },
  async remove(m: Movement) {
    if (!supabase) {
      demo.update((db) => (db.movements = (db.movements ?? []).filter((x) => x.id !== m.id)))
      return
    }
    must(await supabase.from('movements').delete().eq('id', m.id))
    if (m.receipt_path && !m.receipt_path.startsWith('data:')) await supabase.storage.from('receipts').remove([m.receipt_path])
  },
  /** stores a receipt (photo or PDF) in the private folder; returns the path to save on the movement */
  async uploadReceipt(file: File): Promise<string> {
    if (!supabase) return await uploadImage(file, 'site')
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '')
    const d = new Date()
    const path = `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${uid()}.${ext}`
    must(await supabase.storage.from('receipts').upload(path, file, { upsert: false, contentType: file.type || undefined }))
    return path
  },
  /** a link that works for one hour (the folder is private) */
  async receiptUrl(path: string): Promise<string> {
    if (!supabase || path.startsWith('data:')) return path
    const { data, error } = await supabase.storage.from('receipts').createSignedUrl(path, 3600)
    if (error) throw new Error(error.message)
    return data.signedUrl
  },
}

/* ---------------- drafts: admin changes that aren't public yet ---------------- */
export interface DraftState {
  content: Partial<SiteContent>
  catalog: CatalogItem[] | null
}
export const drafts = {
  async get(): Promise<DraftState> {
    let rows: { key: string; value: unknown }[]
    if (!supabase) rows = Object.entries(demo.read().drafts ?? {}).map(([key, value]) => ({ key, value }))
    else rows = must(await supabase.from('drafts').select('key,value')) ?? []
    const out: DraftState = { content: {}, catalog: null }
    for (const r of rows) {
      if (r.key === 'catalog') out.catalog = r.value as CatalogItem[]
      else if (r.key.startsWith('content.')) (out.content as Record<string, unknown>)[r.key.slice(8)] = r.value
    }
    return out
  },
  async save(key: string, value: unknown) {
    if (!supabase) {
      demo.update((db) => ((db.drafts ??= {})[key] = value))
      return
    }
    must(await supabase.from('drafts').upsert({ key, value, updated_at: new Date().toISOString() }))
  },
  async discard() {
    if (!supabase) {
      demo.update((db) => (db.drafts = {}))
      return
    }
    must(await supabase.from('drafts').delete().neq('key', ''))
  },
  /** one click: every pending change goes live */
  async publish() {
    const d = await drafts.get()
    for (const [k, v] of Object.entries(d.content)) await content.save(k as keyof SiteContent, v as never)
    if (d.catalog) {
      // stock is managed live (orders take from it), so publishing never touches it
      const next = d.catalog.map(({ stock: _s, ...rest }) => rest)
      if (!supabase)
        demo.update((db) => {
          const old = Object.fromEntries(db.catalog.map((c) => [c.id, c.stock]))
          db.catalog = next.map((n) => ({ ...n, stock: old[n.id] ?? null }))
        })
      else {
        const live = must<{ id: string }[]>(await supabase.from('catalog_items').select('id')) ?? []
        if (next.length) must(await supabase.from('catalog_items').upsert(next))
        const gone = live.map((r) => r.id).filter((id) => !next.some((n) => n.id === id))
        if (gone.length) must(await supabase.from('catalog_items').delete().in('id', gone))
      }
    }
    await drafts.discard()
  },
}

/* ---------------- private settings (mail password): admins only ---------------- */
export const privateSettings = {
  async getMail(): Promise<MailSettings | null> {
    if (!supabase) return (demo.read().private?.mail as MailSettings) ?? null
    const { data } = await supabase.from('private_settings').select('value').eq('key', 'mail').maybeSingle()
    return (data?.value as MailSettings) ?? null
  },
  async saveMail(v: MailSettings) {
    if (!supabase) {
      demo.update((db) => ((db.private ??= {}).mail = v))
      return
    }
    must(await supabase.from('private_settings').upsert({ key: 'mail', value: v, updated_at: new Date().toISOString() }))
  },
  /** sends a test email to the shop's own address */
  async testMail(): Promise<string> {
    if (!supabase) throw new Error('Los mails funcionan con Supabase conectado')
    const { data, error } = await supabase.functions.invoke('notify', { body: { type: 'test' } })
    if (error) {
      const ctx = (error as { context?: Response }).context
      const detail = ctx && typeof ctx.json === 'function' ? await ctx.json().catch(() => null) : null
      if (typeof detail === 'string') throw new Error(/Invalid login|535|Username and Password/i.test(detail) ? 'Gmail no aceptó la clave: revisá que sea una clave de aplicación' : detail)
      throw new Error('No respondió la función de mails. ¿Creaste la función "notify" en Supabase?')
    }
    return typeof data === 'string' ? data : JSON.stringify(data)
  },
}

/* ---------------- files ---------------- */
export async function uploadImage(file: File, folder: 'catalog' | 'pets' | 'site'): Promise<string> {
  if (!supabase) {
    // demo: keep a small data URL
    return await new Promise((res, rej) => {
      const r = new FileReader()
      r.onload = () => res(r.result as string)
      r.onerror = rej
      r.readAsDataURL(file)
    })
  }
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  // customers' pet photos go in their own folder: pets/<user id>/...
  let path = `${folder}/${uid()}.${ext}`
  if (folder === 'pets') {
    const { data } = await supabase.auth.getUser()
    if (!data.user) throw new Error('Iniciá sesión para subir la foto')
    path = `pets/${data.user.id}/${uid()}.${ext}`
  }
  const { error } = await supabase.storage.from('media').upload(path, file, { cacheControl: '31536000', upsert: false, contentType: file.type || undefined })
  if (error) throw new Error(/row-level|policy|unauthorized|403/i.test(error.message) ? 'No pudimos guardar la foto: falta un permiso en el servidor. Ya nos avisaste, lo arreglamos 🙏' : /mime|type/i.test(error.message) ? 'Ese formato de foto no va. Probá con una JPG o PNG.' : /size|large/i.test(error.message) ? 'La foto es muy pesada' : error.message)
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}
