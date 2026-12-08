-- =====================================================================
-- Muna Club · permisos de las tablas
-- Arregla "permission denied for table ...". Pegalo en SQL Editor > Run.
-- Las reglas de quién ve qué (RLS) siguen activas: esto solo habilita el acceso.
-- =====================================================================
grant usage on schema public to anon, authenticated;

-- lo público (cualquiera puede leer; RLS filtra)
grant select on public.site_content, public.catalog_items to anon, authenticated;

-- perfiles: leer el propio y editar solo nombre, teléfono y ciudad
grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated, anon;
grant update (full_name, phone, city) on public.profiles to authenticated;

-- tablas de clientes y admins (RLS decide qué fila puede tocar cada uno)
grant select, insert, update, delete on public.site_content, public.catalog_items, public.pets, public.orders to authenticated;

-- tablas nuevas del panel (si ya corriste admin-v2.sql)
do $$
begin
  if to_regclass('public.reviews') is not null then
    grant select on public.reviews to anon;
    grant select, insert, update, delete on public.reviews to authenticated;
  end if;
  if to_regclass('public.stock_alerts') is not null then
    grant insert on public.stock_alerts to anon;
    grant select, insert, update, delete on public.stock_alerts to authenticated;
  end if;
  if to_regclass('public.drafts') is not null then
    grant select, insert, update, delete on public.drafts to authenticated;
  end if;
  if to_regclass('public.private_settings') is not null then
    grant select, insert, update, delete on public.private_settings to authenticated;
    grant select on public.private_settings to service_role;
  end if;
end $$;

grant execute on function public.is_admin() to anon, authenticated;
grant all on all tables in schema public to service_role;
