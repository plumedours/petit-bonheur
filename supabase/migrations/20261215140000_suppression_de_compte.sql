-- Petit Bonheur : suppression de son propre compte, en deux temps.
--
-- 1. prepare_account_deletion règle le sort des bocaux et des souvenirs.
-- 2. L'application efface les fichiers par l'API Storage (impossible en SQL).
-- 3. delete_account supprime le compte, seulement si tout est propre.
-- Chaque étape peut être relancée sans risque après une coupure.

create function public.prepare_account_deletion(p_erase_memories boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
  v_jar uuid;
  v_heir uuid;
  v_memory uuid;
begin
  if p_erase_memories is null then raise exception 'invalid_request'; end if;

  -- Bocaux dont on est propriétaire : transmis au plus ancien membre, sinon supprimés.
  for v_jar in select j.id from public.jars j where j.owner_id = v_user order by j.id for update
  loop
    select m.user_id into v_heir from public.jar_members m
    where m.jar_id = v_jar and m.user_id <> v_user order by m.joined_at, m.id limit 1;
    if v_heir is null then
      insert into public.storage_cleanup (storage_path, user_id)
      select a.storage_path, v_user
      from public.memory_attachments a join public.memories m on m.id = a.memory_id
      where m.jar_id = v_jar
      on conflict (storage_path) do nothing;
      delete from public.jars j where j.id = v_jar;
    else
      delete from public.jar_members m where m.jar_id = v_jar and m.user_id = v_user;
      update public.jar_members m set role = 'owner' where m.jar_id = v_jar and m.user_id = v_heir;
      update public.jars j set owner_id = v_heir where j.id = v_jar;
    end if;
  end loop;

  -- Les dépôts inachevés partent toujours ; les souvenirs scellés, seulement sur demande.
  for v_memory, v_jar in
    select m.id, m.jar_id from public.memories m
    where m.author_id = v_user and (p_erase_memories or m.state = 'pending')
    order by m.id for update
  loop
    perform private.remove_memory(v_memory, v_user);
    perform private.refresh_jar_stats(v_jar);
  end loop;

  delete from public.jar_members m where m.user_id = v_user;
end $$;

create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
begin
  if exists (select 1 from public.jars j where j.owner_id = v_user)
    or exists (select 1 from public.jar_members m where m.user_id = v_user) then
    raise exception 'account_not_prepared';
  end if;
  if exists (
    select 1 from public.storage_cleanup c
    join storage.objects o on o.bucket_id = 'memory-photos' and o.name = c.storage_path
    where c.user_id = v_user
  ) then
    raise exception 'cleanup_pending';
  end if;
  -- Le profil suit (cascade). Les souvenirs gardés perdent leur auteur.
  delete from auth.users u where u.id = v_user;
end $$;

revoke execute on function public.prepare_account_deletion(boolean), public.delete_account()
  from public, anon;
grant execute on function public.prepare_account_deletion(boolean), public.delete_account()
  to authenticated;
