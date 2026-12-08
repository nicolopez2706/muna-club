-- =====================================================================
-- Muna Club · refuerzos de seguridad
-- Correlo DESPUÉS de admin-v2.sql y permisos.sql: SQL Editor > New query > Run.
-- Se puede correr más de una vez. No borra datos.
-- =====================================================================

-- 1) Solo es admin quien CONFIRMÓ su mail. Antes alcanzaba con crear una cuenta con un mail
--    de la lista (si la confirmación de mail estaba apagada, cualquiera podía hacerlo).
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
grant execute on function public.is_admin() to anon, authenticated;

-- 2) La lista de mails de los admins deja de ser pública (antes cualquiera podía leerla).
drop policy if exists "content read" on public.site_content;
create policy "content read" on public.site_content for select using (key <> 'admins' or public.is_admin());

-- 3) Pedidos de la web: el precio lo calcula la base, no el navegador (nadie puede pagar menos
--    cambiando el total), máximo 10 piezas y máximo 5 pedidos por hora por cuenta.
alter table public.orders add column if not exists mailed_at timestamptz;

create or replace function public.check_web_order() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  p jsonb;
  dije boolean;
  pieces integer;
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
    if dije and coalesce((p ->> 'regulable_con_pronto')::boolean, false) then
      raise exception 'El regulable con dije todavía no está disponible';
    end if;
    new.total := case when dije then coalesce((p ->> 'regulable_con')::numeric, 12000) else coalesce((p ->> 'regulable_sin')::numeric, 9500) end;
  end if;
  return new;
end;
$$;
drop trigger if exists orders_check_web on public.orders;
create trigger orders_check_web before insert on public.orders for each row execute function public.check_web_order();

-- 4) Fotos: solo imágenes y hasta 8 MB.
update storage.buckets
set file_size_limit = 8 * 1024 * 1024,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']
where id = 'media';

-- 5) Largo máximo de textos que escriben los clientes.
alter table public.reviews drop constraint if exists reviews_text_len;
alter table public.reviews add constraint reviews_text_len check (char_length(text) <= 1500) not valid;
alter table public.stock_alerts drop constraint if exists stock_alerts_email_len;
alter table public.stock_alerts add constraint stock_alerts_email_len check (char_length(email) <= 200 and char_length(item_id) <= 100) not valid;
