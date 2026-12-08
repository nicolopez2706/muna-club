-- =====================================================================
-- Muna Club · base de datos
-- Pegá todo este archivo en Supabase > SQL Editor > New query > Run.
-- Se puede correr más de una vez sin romper nada.
-- Después corré admin-v2.sql, permisos.sql y seguridad.sql (en ese orden).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- contenido editable de la web ----------
create table if not exists public.site_content (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Admins iniciales. Para sumar a alguien más: Panel admin > Admins.
insert into public.site_content (key, value)
values ('admins', '["guadacevedo@gmail.com", "nicolopez27060@gmail.com"]'::jsonb)
on conflict (key) do update
  -- si ya existía la lista, suma a los dos sin borrar a nadie
  set value = (select jsonb_agg(distinct e) from jsonb_array_elements(public.site_content.value || excluded.value) as t(e));

-- ---------- perfiles ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  full_name text,
  phone text,
  city text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from auth.users u
    where u.id = auth.uid() and u.email_confirmed_at is not null and (
      coalesce((select p.is_admin from public.profiles p where p.id = u.id), false)
      or exists (
        select 1 from public.site_content c, jsonb_array_elements_text(c.value) e
        where c.key = 'admins' and lower(e) = lower(u.email)
      )
    )
  );
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (new.id, new.email, new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'phone')
  on conflict (id) do nothing;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- catálogo de piezas ----------
create table if not exists public.catalog_items (
  id text primary key default gen_random_uuid()::text,
  category text not null check (category in ('cuenta', 'pase', 'pasante')),
  name text not null,
  color text not null default '#FF87EB',
  color2 text,
  finish text,
  shape text,
  size_mm numeric,
  price numeric not null default 0,
  image_url text,
  description text,
  active boolean not null default true,
  sort integer not null default 0
);

-- ---------- mascotas ----------
create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null,
  species text not null default 'perro',
  breed text,
  size text,
  neck_cm numeric,
  weight_kg numeric,
  birthday date,
  personality text[],
  favorite_color text,
  notes text,
  photo_url text,
  created_at timestamptz not null default now()
);
create index if not exists pets_owner_idx on public.pets (owner_id);

-- ---------- pedidos ----------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  pet_id uuid references public.pets on delete set null,
  pet_snapshot jsonb,
  customer_snapshot jsonb,
  design jsonb not null,
  summary text not null,
  total numeric not null default 0,
  status text not null default 'nuevo' check (status in ('nuevo', 'confirmado', 'en_produccion', 'listo', 'entregado', 'cancelado')),
  created_at timestamptz not null default now()
);
create index if not exists orders_user_idx on public.orders (user_id);

-- ---------- seguridad (RLS) ----------
alter table public.site_content enable row level security;
alter table public.profiles enable row level security;
alter table public.catalog_items enable row level security;
alter table public.pets enable row level security;
alter table public.orders enable row level security;

drop policy if exists "content read" on public.site_content;
drop policy if exists "content admin" on public.site_content;
create policy "content read" on public.site_content for select using (key <> 'admins' or public.is_admin());
create policy "content admin" on public.site_content for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "profile read" on public.profiles;
drop policy if exists "profile update" on public.profiles;
create policy "profile read" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "profile update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- nadie puede darse permisos de admin a sí mismo
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, city) on public.profiles to authenticated;

drop policy if exists "catalog read" on public.catalog_items;
drop policy if exists "catalog admin" on public.catalog_items;
create policy "catalog read" on public.catalog_items for select using (true);
create policy "catalog admin" on public.catalog_items for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "pets own" on public.pets;
drop policy if exists "pets admin read" on public.pets;
create policy "pets own" on public.pets for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "pets admin read" on public.pets for select using (public.is_admin());

drop policy if exists "orders insert own" on public.orders;
drop policy if exists "orders read" on public.orders;
drop policy if exists "orders admin update" on public.orders;
create policy "orders insert own" on public.orders for insert with check (user_id = auth.uid() and status = 'nuevo');
create policy "orders read" on public.orders for select using (user_id = auth.uid() or public.is_admin());
create policy "orders admin update" on public.orders for update using (public.is_admin()) with check (public.is_admin());

-- ---------- fotos (Storage) ----------
insert into storage.buckets (id, name, public)
values ('media', 'media', true)
on conflict (id) do nothing;

drop policy if exists "media read" on storage.objects;
drop policy if exists "media pets upload" on storage.objects;
drop policy if exists "media admin" on storage.objects;
create policy "media read" on storage.objects for select using (bucket_id = 'media');
create policy "media pets upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'pets');
create policy "media admin" on storage.objects for all to authenticated
  using (bucket_id = 'media' and public.is_admin()) with check (bucket_id = 'media' and public.is_admin());
