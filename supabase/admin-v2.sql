-- =====================================================================
-- Muna Club · panel de admin v2
-- Pegá todo en Supabase > SQL Editor > New query > Run.
-- Se puede correr más de una vez sin romper nada (no borra datos).
-- =====================================================================

-- ---------- pedidos: código OC, origen, papelera, estados propios ----------
alter table public.orders add column if not exists code text;
alter table public.orders add column if not exists source text not null default 'web';
alter table public.orders add column if not exists deleted_at timestamptz;
alter table public.orders add column if not exists admin_note text;
alter table public.orders alter column user_id drop not null;
alter table public.orders alter column design drop not null;
alter table public.orders drop constraint if exists orders_status_check;
create unique index if not exists orders_code_idx on public.orders (code) where code is not null;
-- los pedidos viejos reciben su código
update public.orders set code = 'OC-' || upper(substr(replace(id::text, '-', ''), 1, 5)) where code is null;

drop policy if exists "orders insert own" on public.orders;
drop policy if exists "orders admin insert" on public.orders;
drop policy if exists "orders admin delete" on public.orders;
create policy "orders insert own" on public.orders for insert
  with check (user_id = auth.uid() and status = 'nuevo' and source = 'web' and deleted_at is null);
create policy "orders admin insert" on public.orders for insert with check (public.is_admin());
create policy "orders admin delete" on public.orders for delete using (public.is_admin());

-- ---------- stock por pieza ----------
alter table public.catalog_items add column if not exists stock integer; -- vacío = sin límite

-- cada pedido de la web descuenta las piezas que usa
create or replace function public.take_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid text;
begin
  if new.source <> 'web' or new.design is null then return new; end if;
  for pid in
    select jsonb_array_elements_text(coalesce(new.design -> 'pattern', '[]'::jsonb))
    union all
    select jsonb_array_elements_text(coalesce(new.design -> 'feature_ids', '[]'::jsonb))
  loop
    update public.catalog_items set stock = greatest(0, stock - 1) where id = pid and stock is not null;
  end loop;
  return new;
end;
$$;
drop trigger if exists orders_take_stock on public.orders;
create trigger orders_take_stock after insert on public.orders for each row execute function public.take_stock();

-- ---------- avisos de stock ----------
create table if not exists public.stock_alerts (
  id uuid primary key default gen_random_uuid(),
  item_id text not null,
  email text not null,
  user_id uuid default auth.uid(),
  created_at timestamptz not null default now(),
  notified_at timestamptz
);
create unique index if not exists stock_alerts_unique on public.stock_alerts (item_id, lower(email)) where notified_at is null;
alter table public.stock_alerts enable row level security;
drop policy if exists "alerts insert" on public.stock_alerts;
drop policy if exists "alerts admin" on public.stock_alerts;
create policy "alerts insert" on public.stock_alerts for insert with check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' and notified_at is null);
create policy "alerts admin" on public.stock_alerts for all using (public.is_admin()) with check (public.is_admin());
grant insert on public.stock_alerts to anon, authenticated;

-- ---------- opiniones (solo quien compró) ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  rating integer not null check (rating between 1 and 5),
  text text not null default '',
  author_name text,
  pet_name text,
  product text,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists reviews_order_idx on public.reviews (order_id);
alter table public.reviews enable row level security;
drop policy if exists "reviews public read" on public.reviews;
drop policy if exists "reviews buyer insert" on public.reviews;
drop policy if exists "reviews admin" on public.reviews;
create policy "reviews public read" on public.reviews for select using (approved or user_id = auth.uid() or public.is_admin());
create policy "reviews buyer insert" on public.reviews for insert with check (
  user_id = auth.uid() and approved = false and exists (
    select 1 from public.orders o
    where o.id = order_id and o.user_id = auth.uid() and o.deleted_at is null and o.status <> 'cancelado'
  )
);
create policy "reviews admin" on public.reviews for all using (public.is_admin()) with check (public.is_admin());

-- ---------- borradores (cambios sin publicar del panel) ----------
create table if not exists public.drafts (
  key text primary key,
  value jsonb,
  updated_at timestamptz not null default now()
);
alter table public.drafts enable row level security;
drop policy if exists "drafts admin" on public.drafts;
create policy "drafts admin" on public.drafts for all using (public.is_admin()) with check (public.is_admin());

-- ---------- ajustes privados (clave del mail): solo admins ----------
create table if not exists public.private_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.private_settings enable row level security;
drop policy if exists "private admin" on public.private_settings;
create policy "private admin" on public.private_settings for all using (public.is_admin()) with check (public.is_admin());

-- ---------- clientes: el admin ve todos los perfiles (ya estaba) ----------
