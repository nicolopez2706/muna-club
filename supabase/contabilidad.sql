-- =====================================================================
-- Muna Club · Ventas y costos (contabilidad)
-- Pegalo entero en Supabase > SQL Editor > Run. Se puede correr más de una vez.
-- Crea la tabla de movimientos (facturas de compra, gastos y otros ingresos)
-- y una carpeta privada para guardar fotos o PDF de los comprobantes.
-- Solo los admins pueden ver o tocar todo esto.
-- =====================================================================

create table if not exists public.movements (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'egreso' check (kind in ('egreso', 'ingreso')),
  date date not null default current_date,
  supplier text,                 -- proveedor (o de quién entró la plata)
  category text not null default 'Otros',
  description text,
  amount numeric(12, 2) not null check (amount > 0),
  payment_method text,           -- efectivo, transferencia, tarjeta, Mercado Pago...
  invoice_number text,           -- número de factura o ticket
  receipt_path text,             -- archivo en la carpeta privada "receipts"
  created_at timestamptz not null default now(),
  constraint movements_text_len check (
    char_length(coalesce(supplier, '')) <= 120 and char_length(category) <= 60 and
    char_length(coalesce(description, '')) <= 500 and char_length(coalesce(payment_method, '')) <= 40 and
    char_length(coalesce(invoice_number, '')) <= 60)
);
create index if not exists movements_date_idx on public.movements (date desc);

alter table public.movements enable row level security;
drop policy if exists "movements admin" on public.movements;
create policy "movements admin" on public.movements for all using (public.is_admin()) with check (public.is_admin());

revoke all on public.movements from anon;
grant select, insert, update, delete on public.movements to authenticated;

-- Carpeta privada para comprobantes (fotos o PDF, hasta 10 MB). No es pública: se abre con un link temporal.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 10 * 1024 * 1024,
        array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "receipts admin read" on storage.objects;
drop policy if exists "receipts admin write" on storage.objects;
drop policy if exists "receipts admin delete" on storage.objects;
create policy "receipts admin read" on storage.objects for select to authenticated using (bucket_id = 'receipts' and public.is_admin());
create policy "receipts admin write" on storage.objects for insert to authenticated with check (bucket_id = 'receipts' and public.is_admin());
create policy "receipts admin delete" on storage.objects for delete to authenticated using (bucket_id = 'receipts' and public.is_admin());
