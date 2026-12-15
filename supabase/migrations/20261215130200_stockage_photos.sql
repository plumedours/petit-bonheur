-- Petit Bonheur : bucket privé des photos et règles d'accès aux fichiers.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('memory-photos', 'memory-photos', false, 512000, array['image/webp', 'image/jpeg'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Le chemin doit être exactement celui réservé par begin_memory pour cet utilisateur.
create function private.can_upload_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.memory_attachments a join public.memories m on m.id = a.memory_id
    where a.storage_path = p_path and m.author_id = auth.uid() and m.state = 'pending'
      and m.created_at > now() - interval '24 hours' and private.is_member(m.jar_id)
  )
$$;

create function private.can_read_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memory_attachments a
    where a.storage_path = p_path and private.can_read_memory(a.memory_id)
  )
$$;

-- Vrai seulement une fois le souvenir supprimé : le fichier n'appartient plus à aucun bocal.
create function private.can_clean_photo(p_path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.storage_cleanup c
    where c.storage_path = p_path and c.user_id = auth.uid()
  )
$$;

revoke execute on function private.can_upload_photo(text), private.can_read_photo(text),
  private.can_clean_photo(text) from public, anon;
grant execute on function private.can_upload_photo(text), private.can_read_photo(text),
  private.can_clean_photo(text) to authenticated;

create policy "petit_bonheur_envoi" on storage.objects for insert to authenticated
  with check (bucket_id = 'memory-photos' and private.can_upload_photo(name));

-- Storage exige un droit de lecture pour supprimer, d'où can_clean_photo ici aussi.
create policy "petit_bonheur_lecture" on storage.objects for select to authenticated
  using (
    bucket_id = 'memory-photos' and (private.can_read_photo(name) or private.can_clean_photo(name))
  );

create policy "petit_bonheur_suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'memory-photos' and private.can_clean_photo(name));

-- Aucune politique de mise à jour : une photo envoyée ne peut pas être remplacée.
