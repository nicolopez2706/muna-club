/**
 * Data layer. Every screen talks to this file only.
 * With Supabase configured it uses the real backend; otherwise it keeps data in localStorage (demo mode)
 * so the site can be previewed and tested before the backend exists.
 */
import { supabase } from './supabase'
import { DEFAULT_CATALOG, DEFAULT_CONTENT } from './defaults'
import type { CatalogItem, Order, OrderStatus, Pet, Profile, SiteContent } from './types'

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))

/* ---------------- demo storage ---------------- */
const LS = 'muna-demo-v1'
interface DemoDB {
  content: Partial<SiteContent>
  catalog: CatalogItem[]
  pets: Pet[]
  orders: Order[]
  profiles: Profile[]
  session: string | null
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
  if (res.error) throw new Error(res.error.message)
  return res.data as T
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
      const { data } = supabase.auth.onAuthStateChange(async (_e, session) => {
        cb(session?.user ? await loadProfile(session.user.id, session.user.email ?? '') : null)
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

  async signInWithGoogle() {
    if (!supabase) throw new Error('Google se activa cuando conectemos Supabase.')
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/cuenta` } })
    if (error) throw new Error(error.message)
  },

  async resetPassword(email: string) {
    if (!supabase) return
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/cuenta` })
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
  const { data } = await supabase!.from('profiles').select('*').eq('id', id).maybeSingle()
  return { id, email, ...(data ?? {}) }
}

function translateAuthError(msg: string) {
  if (/invalid login/i.test(msg)) return 'Email o contraseña incorrectos.'
  if (/already registered/i.test(msg)) return 'Ya existe una cuenta con ese email. Probá iniciar sesión.'
  if (/password should be/i.test(msg)) return 'La contraseña tiene que tener al menos 6 caracteres.'
  if (/email not confirmed/i.test(msg)) return 'Confirmá tu email con el link que te mandamos.'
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
export const orders = {
  async create(o: Omit<Order, 'id' | 'user_id' | 'status' | 'created_at'>): Promise<Order> {
    const me = await auth.current()
    if (!me) throw new Error('Iniciá sesión para enviar tu pedido')
    const row: Order = { ...o, id: uid(), user_id: me.id, status: 'nuevo', created_at: new Date().toISOString() }
    if (!supabase) {
      demo.update((db) => db.orders.unshift(row))
      return row
    }
    const saved = must<Order>(await supabase.from('orders').insert(row).select().single())
    // fire-and-forget email notification (Edge Function, optional)
    supabase.functions.invoke('notify-order', { body: { order_id: row.id } }).catch(() => {})
    return saved
  },
  async mine(): Promise<Order[]> {
    const me = await auth.current()
    if (!me) return []
    if (!supabase) return demo.read().orders.filter((o) => o.user_id === me.id)
    return must(await supabase.from('orders').select('*').eq('user_id', me.id).order('created_at', { ascending: false })) ?? []
  },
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
  const ext = file.name.split('.').pop() || 'jpg'
  const path = `${folder}/${uid()}.${ext}`
  must(await supabase.storage.from('media').upload(path, file, { cacheControl: '31536000', upsert: false }))
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl
}
