-- =====================================================================
-- Muna Club · códigos de descuento
-- Correlo DESPUÉS de seguridad.sql: SQL Editor > New query > Run.
-- Se puede correr más de una vez. No borra datos.
-- =====================================================================

-- 1) Los códigos. Solo los admins pueden verlos y editarlos; los clientes
--    los validan con la función check_discount (no pueden listarlos).
create table if not exists public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  kind text not null default 'percent' check (kind in ('percent', 'fixed')),
  value numeric not null check (value > 0),
  -- compra mínima para que aplique (0 = todas las compras)
  min_total numeric not null default 0 check (min_total >= 0),
  active boolean not null default true,
  starts_at date,
  ends_at date,
  -- cuántos pedidos pueden usarlo en total (vacío = sin límite)
  max_uses integer check (max_uses is null or max_uses > 0),
  once_per_customer boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  constraint discount_percent_max check (kind <> 'percent' or value <= 100)
);
create unique index if not exists discount_codes_code_idx on public.discount_codes (upper(code));

alter table public.discount_codes enable row level security;
drop policy if exists "discounts admin" on public.discount_codes;
create policy "discounts admin" on public.discount_codes for all using (public.is_admin()) with check (public.is_admin());
grant select, insert, update, delete on public.discount_codes to authenticated;
grant all on public.discount_codes to service_role;

-- 2) Los pedidos guardan qué código se usó, el precio sin descuento y cuánto se descontó.
alter table public.orders add column if not exists discount_code text;
alter table public.orders add column if not exists subtotal numeric;
alter table public.orders add column if not exists discount numeric not null default 0;

-- 3) Valida un código para un monto. Devuelve { ok, code, discount, total, message }.
create or replace function public.check_discount(p_code text, p_total numeric)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  d public.discount_codes;
  used integer;
  amount_off numeric;
begin
  select * into d from public.discount_codes where upper(code) = upper(trim(coalesce(p_code, ''))) limit 1;
  if not found or not d.active then
    return jsonb_build_object('ok', false, 'message', 'Ese código no existe o ya no está activo');
  end if;
  if d.starts_at is not null and current_date < d.starts_at then
    return jsonb_build_object('ok', false, 'message', 'Ese código todavía no está vigente');
  end if;
  if d.ends_at is not null and current_date > d.ends_at then
    return jsonb_build_object('ok', false, 'message', 'Ese código ya venció');
  end if;
  if coalesce(p_total, 0) < d.min_total then
    return jsonb_build_object('ok', false, 'message', 'Este código es para compras desde $' || replace(to_char(d.min_total, 'FM999,999,999'), ',', '.'));
  end if;
  if d.max_uses is not null then
    select count(*) into used from public.orders o where upper(o.discount_code) = upper(d.code) and o.deleted_at is null;
    if used >= d.max_uses then
      return jsonb_build_object('ok', false, 'message', 'Ese código ya se usó todas las veces posibles');
    end if;
  end if;
  if d.once_per_customer and auth.uid() is not null and exists (
    select 1 from public.orders o where o.user_id = auth.uid() and upper(o.discount_code) = upper(d.code) and o.deleted_at is null
  ) then
    return jsonb_build_object('ok', false, 'message', 'Ya usaste este código en otro pedido');
  end if;

  amount_off := case when d.kind = 'percent' then round(p_total * d.value / 100) else d.value end;
  amount_off := least(amount_off, p_total);
  return jsonb_build_object(
    'ok', true, 'code', upper(d.code), 'kind', d.kind, 'value', d.value,
    'discount', amount_off, 'total', p_total - amount_off,
    'message', case when d.kind = 'percent' then d.value || '% de descuento' else '$' || replace(to_char(d.value, 'FM999,999,999'), ',', '.') || ' de descuento' end
  );
end;
$$;
grant execute on function public.check_discount(text, numeric) to anon, authenticated;

-- 4) Mismo control de pedidos web de seguridad.sql, ahora aplicando el código.
--    El descuento lo calcula la base: nadie puede inventarse uno desde el navegador.
create or replace function public.check_web_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb;
  dije boolean;
  pieces integer;
  r jsonb;
begin
  if public.is_admin() then return new; end if; -- ventas manuales del panel

  new.user_id := auth.uid();
  new.source := 'web';
  new.status := 'nuevo';
  new.deleted_at := null;
  new.admin_note := null;
  new.mailed_at := null;
  if new.design is null then raise exception 'Falta el diseño del collar'; end if;

  if (select count(*) from public.orders o where o.user_id = auth.uid() and o.created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Hiciste varios pedidos seguidos. Si necesitás más, escribinos por WhatsApp.';
  end if;

  pieces := coalesce(jsonb_array_length(new.design -> 'pattern'), 0) + coalesce(jsonb_array_length(new.design -> 'feature_ids'), 0);
  if pieces > 10 then raise exception 'Máximo 10 piezas por collar'; end if;

  p := coalesce((select value from public.site_content where key = 'pricing'), '{}'::jsonb);
  dije := coalesce((new.design ->> 'dije')::boolean, false);
  if new.design ->> 'style' = 'trenzado' then
    new.total := case when dije then coalesce((p ->> 'trenzado_con')::numeric, 18000) else coalesce((p ->> 'trenzado_sin')::numeric, 14000) end;
  else
    new.total := case when dije then coalesce((p ->> 'regulable_con')::numeric, 12000) else coalesce((p ->> 'regulable_sin')::numeric, 9500) end;
  end if;

  new.subtotal := new.total;
  new.discount := 0;
  if nullif(trim(coalesce(new.discount_code, '')), '') is null then
    new.discount_code := null;
  else
    r := public.check_discount(new.discount_code, new.total);
    if not (r ->> 'ok')::boolean then raise exception '%', r ->> 'message'; end if;
    new.discount_code := r ->> 'code';
    new.discount := (r ->> 'discount')::numeric;
    new.total := (r ->> 'total')::numeric;
  end if;
  return new;
end;
$$;
drop trigger if exists orders_check_web on public.orders;
create trigger orders_check_web before insert on public.orders for each row execute function public.check_web_order();
