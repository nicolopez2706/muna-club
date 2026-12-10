-- =====================================================================
-- Muna Club · arreglo: clientes que no podían subir la foto de su mascota
-- Error: "new row violates row-level security policy".
-- Pegalo entero en Supabase > SQL Editor > Run. Se puede correr más de una vez.
-- =====================================================================

-- 1) Fotos: cada cliente puede subir, cambiar y borrar fotos SOLO en su carpeta pets/<su id>/
--    (y se siguen aceptando las de la carpeta vieja pets/ para no romper nada).
drop policy if exists "media pets upload" on storage.objects;
drop policy if exists "media pets own update" on storage.objects;
drop policy if exists "media pets own delete" on storage.objects;
create policy "media pets upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'pets'
              and coalesce((storage.foldername(name))[2], auth.uid()::text) = auth.uid()::text);
create policy "media pets own update" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'pets' and (storage.foldername(name))[2] = auth.uid()::text)
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = 'pets' and (storage.foldername(name))[2] = auth.uid()::text);
create policy "media pets own delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = 'pets' and (storage.foldername(name))[2] = auth.uid()::text);

-- lectura pública de las fotos (el bucket es público; la subida necesita poder leer la fila que crea)
drop policy if exists "media read" on storage.objects;
create policy "media read" on storage.objects for select using (bucket_id = 'media');

-- 2) Mascotas: cada uno crea y edita las suyas; los admins las ven todas
alter table public.pets enable row level security;
drop policy if exists "pets own" on public.pets;
drop policy if exists "pets admin read" on public.pets;
create policy "pets own" on public.pets for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "pets admin read" on public.pets for select using (public.is_admin());
grant select, insert, update, delete on public.pets to authenticated;

-- 3) Para chequear: tiene que listar las 4 reglas de "media" y las 2 de "pets"
select policyname, tablename from pg_policies
where (schemaname = 'storage' and policyname like 'media%') or (schemaname = 'public' and tablename = 'pets')
order by tablename, policyname;
