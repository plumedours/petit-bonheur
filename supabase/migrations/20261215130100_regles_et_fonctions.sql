-- Petit Bonheur : règles d'accès et opérations sensibles.
--
-- Principe : le navigateur ne fait que lire les tables. Presque toutes les écritures passent par
-- une fonction qui vérifie l'utilisateur, l'heure du serveur et les limites.
-- Les erreurs sont des codes stables (ex. « jar_not_open »), traduits par l'application.

-- Vérifications utilisées par les politiques ----------------------------------------------------
-- SECURITY DEFINER évite les politiques récursives (jar_members qui se relit elle-même).

create function private.is_member(p_jar uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.jar_members m where m.jar_id = p_jar and m.user_id = auth.uid()
  )
$$;

create function private.is_owner(p_jar uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jars j where j.id = p_jar and j.owner_id = auth.uid())
$$;

create function private.shares_jar_with(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.jar_members mine
    join public.jar_members theirs on theirs.jar_id = mine.jar_id
    where mine.user_id = auth.uid() and theirs.user_id = p_user
  )
$$;

-- LA règle de scellement : être membre ET avoir atteint la date d'ouverture, heure du serveur.
-- Le propriétaire et l'auteur n'ont aucune exception.
create function private.can_read_jar_content(p_jar uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_member(p_jar)
    and exists (select 1 from public.jars j where j.id = p_jar and j.opening_at <= now())
$$;

create function private.can_read_memory(p_memory uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memories m
    where m.id = p_memory and m.state = 'sealed' and private.can_read_jar_content(m.jar_id)
  )
$$;

-- Outils internes -------------------------------------------------------------------------------

create function private.require_user() returns uuid
language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  return auth.uid();
end $$;

create function private.check_timezone(p_timezone text) returns void
language plpgsql stable set search_path = '' as $$
begin
  if p_timezone is null
    or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = p_timezone) then
    raise exception 'invalid_timezone';
  end if;
end $$;

-- Recalcule les compteurs. Le verrou est pris avant le calcul : deux dépôts simultanés
-- passent l'un après l'autre, et le second voit le premier.
create function private.refresh_jar_stats(p_jar uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.jar_stats s where s.jar_id = p_jar for update;
  update public.jar_stats s set
    memory_count = (
      select count(*) from public.memories m where m.jar_id = p_jar and m.state = 'sealed'
    ),
    (photo_count, storage_bytes) = (
      select count(*), coalesce(sum(a.size_bytes), 0)
      from public.memory_attachments a join public.memories m on m.id = a.memory_id
      where m.jar_id = p_jar and m.state = 'sealed'
    ),
    member_count = (select count(*) from public.jar_members jm where jm.jar_id = p_jar),
    updated_at = now()
  where s.jar_id = p_jar;
end $$;

create function private.on_member_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.refresh_jar_stats(coalesce(new.jar_id, old.jar_id));
  return null;
end $$;
create trigger jar_members_stats after insert or delete on public.jar_members
  for each row execute function private.on_member_change();

-- Protège les dates d'un bocal, quelle que soit la voie de modification.
create function private.guard_jar_dates() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.opening_at is distinct from old.opening_at then
    -- Un bocal arrivé à échéance ne peut pas être refermé.
    if old.opening_at <= now() then raise exception 'jar_already_due'; end if;
    if new.opening_at <= now() then raise exception 'opening_in_past'; end if;
    if new.opening_at < old.opening_at
      and exists (select 1 from public.memories m where m.jar_id = old.id) then
      raise exception 'opening_locked';
    end if;
  end if;
  return new;
end $$;
create trigger jars_guard_dates before update on public.jars
  for each row execute function private.guard_jar_dates();

-- Octets occupés par les photos, plus ceux réservés par les envois en cours.
create function private.storage_committed_bytes() returns bigint
language sql stable security definer set search_path = '' as $$
  select
    coalesce((
      select sum(coalesce((o.metadata ->> 'size')::bigint, 512000))
      from storage.objects o where o.bucket_id = 'memory-photos'
    ), 0)::bigint
    + coalesce((
      select sum(a.size_bytes)
      from public.memory_attachments a join public.memories m on m.id = a.memory_id
      where m.state = 'pending' and m.created_at > now() - interval '24 hours'
        and not exists (
          select 1 from storage.objects o
          where o.bucket_id = 'memory-photos' and o.name = a.storage_path
        )
    ), 0)::bigint
$$;

-- Retire un souvenir et inscrit ses photos à effacer par p_user.
create function private.remove_memory(p_memory uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.storage_cleanup (storage_path, user_id)
  select a.storage_path, p_user from public.memory_attachments a where a.memory_id = p_memory
  on conflict (storage_path) do nothing;
  delete from public.memories m where m.id = p_memory;
end $$;

-- Bocaux ----------------------------------------------------------------------------------------

-- État calculé, jamais stocké. Utilisable côté API : select=*,effective_status
create function public.effective_status(j public.jars) returns text
language sql stable set search_path = '' as $$
  select case
    when j.archived_at is not null then 'archived'
    when j.opened_at is not null then 'opened'
    when now() >= j.opening_at then 'ready'
    when now() >= j.start_at then 'filling'
    else 'upcoming'
  end
$$;

-- Permet au compte à rebours de suivre l'heure du serveur plutôt que celle du téléphone.
create function public.server_time() returns timestamptz
language sql stable set search_path = '' as $$ select now() $$;

create function public.create_jar(
  p_id uuid,
  p_name text,
  p_start_at timestamptz,
  p_opening_at timestamptz,
  p_description text default '',
  p_theme text default 'sauge',
  p_timezone text default 'America/Toronto'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
begin
  -- Un seul passage à la fois par personne : double clic et limite fiables.
  perform pg_advisory_xact_lock(hashtextextended('create_jar:' || v_user, 0));
  if exists (select 1 from public.jars j where j.id = p_id and j.owner_id = v_user) then
    return p_id;
  end if;
  if (select count(*) from public.jars j where j.owner_id = v_user) >= 50 then
    raise exception 'too_many_jars';
  end if;
  perform private.check_timezone(p_timezone);
  if p_opening_at <= now() then raise exception 'opening_in_past'; end if;

  insert into public.jars (id, owner_id, name, description, theme, start_at, opening_at, timezone)
  values (p_id, v_user, btrim(p_name), btrim(coalesce(p_description, '')), p_theme,
          p_start_at, p_opening_at, p_timezone);
  insert into public.jar_stats (jar_id) values (p_id);
  insert into public.jar_members (jar_id, user_id, role) values (p_id, v_user, 'owner');
  return p_id;
end $$;

create function public.update_jar(
  p_jar uuid,
  p_name text,
  p_description text,
  p_theme text,
  p_start_at timestamptz,
  p_opening_at timestamptz,
  p_timezone text
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  -- Bloque les dépôts pendant la vérification des dates.
  perform 1 from public.jars j where j.id = p_jar and j.owner_id = auth.uid() for update;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform private.check_timezone(p_timezone);
  update public.jars j set
    name = btrim(p_name), description = btrim(coalesce(p_description, '')), theme = p_theme,
    start_at = p_start_at, opening_at = p_opening_at, timezone = p_timezone
  where j.id = p_jar;
end $$;

create function public.open_jar(p_jar uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  v_opened timestamptz;
begin
  perform private.require_user();
  if not private.is_member(p_jar) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.jars j set opened_at = coalesce(j.opened_at, now())
  where j.id = p_jar and j.opening_at <= now()
  returning j.opened_at into v_opened;
  if v_opened is null then raise exception 'jar_not_open'; end if;
  return v_opened;
end $$;

create function public.set_jar_archived(p_jar uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if not private.is_owner(p_jar) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.jars j
  set archived_at = case when p_archived then coalesce(j.archived_at, now()) end
  where j.id = p_jar and j.opened_at is not null;
  if not found then raise exception 'jar_not_open'; end if;
end $$;

-- Avant l'ouverture, impossible de détruire les souvenirs des autres.
create function public.delete_jar(p_jar uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_opening timestamptz;
begin
  perform private.require_user();
  select j.opening_at into v_opening from public.jars j
  where j.id = p_jar and j.owner_id = auth.uid() for update;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  if v_opening > now() and exists (
    select 1 from public.memories m
    where m.jar_id = p_jar and m.author_id is distinct from auth.uid()
  ) then
    raise exception 'jar_has_sealed_memories';
  end if;
  insert into public.storage_cleanup (storage_path, user_id)
  select a.storage_path, auth.uid()
  from public.memory_attachments a join public.memories m on m.id = a.memory_id
  where m.jar_id = p_jar
  on conflict (storage_path) do nothing;
  delete from public.jars j where j.id = p_jar;
end $$;

-- Quitter un bocal, ou en retirer quelqu'un si on est propriétaire. Les souvenirs restent.
create function public.remove_member(p_jar uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  if p_user is distinct from auth.uid() and not private.is_owner(p_jar) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.jars j where j.id = p_jar and j.owner_id = p_user) then
    raise exception 'owner_cannot_leave';
  end if;
  delete from public.jar_members m where m.jar_id = p_jar and m.user_id = p_user;
end $$;

-- Invitations -----------------------------------------------------------------------------------

-- Renvoie le jeton une seule fois. La base n'en garde que l'empreinte.
create function public.create_invitation(
  p_jar uuid, p_valid_hours integer default 168, p_max_uses integer default 5
) returns table (invitation_id uuid, token text, expires_at timestamptz)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  -- Deux UUID aléatoires : 244 bits issus du générateur cryptographique de PostgreSQL.
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_id uuid := gen_random_uuid();
  v_expires timestamptz;
begin
  perform private.require_user();
  perform 1 from public.jars j where j.id = p_jar and j.owner_id = auth.uid() for update;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_valid_hours is null or p_valid_hours not between 1 and 720 then
    raise exception 'invalid_duration';
  end if;
  if (
    select count(*) from public.jar_invitations i
    where i.jar_id = p_jar and i.revoked_at is null and i.expires_at > now()
      and i.use_count < i.max_uses
  ) >= 10 then
    raise exception 'too_many_invitations';
  end if;
  v_expires := now() + make_interval(hours => p_valid_hours);
  insert into public.jar_invitations (id, jar_id, created_by, token_hash, expires_at, max_uses)
  values (v_id, p_jar, auth.uid(), sha256(convert_to(v_token, 'UTF8')), v_expires, p_max_uses);
  return query select v_id, v_token, v_expires;
end $$;

create function public.revoke_invitation(p_invitation uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  update public.jar_invitations i set revoked_at = coalesce(i.revoked_at, now())
  where i.id = p_invitation and private.is_owner(i.jar_id);
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;

-- Ce que voit une personne invitée avant d'accepter. Vide si le lien n'est pas valable.
create function public.preview_invitation(p_token text)
returns table (jar_name text, invited_by text, opening_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_user();
  return query
    select j.name, p.display_name, j.opening_at
    from public.jar_invitations i
    join public.jars j on j.id = i.jar_id
    left join public.profiles p on p.id = i.created_by
    where i.token_hash = sha256(convert_to(p_token, 'UTF8'))
      and i.revoked_at is null and i.expires_at > now() and i.use_count < i.max_uses;
end $$;

create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
  v_invitation public.jar_invitations;
begin
  select i.* into v_invitation from public.jar_invitations i
  where i.token_hash = sha256(convert_to(p_token, 'UTF8')) for update;
  if not found then raise exception 'invitation_invalid'; end if;

  -- Accepter deux fois ne consomme pas deux places.
  if private.is_member(v_invitation.jar_id) then return v_invitation.jar_id; end if;

  if v_invitation.revoked_at is not null or v_invitation.expires_at <= now()
    or v_invitation.use_count >= v_invitation.max_uses then
    raise exception 'invitation_invalid';
  end if;

  perform 1 from public.jars j where j.id = v_invitation.jar_id for update;
  if (select count(*) from public.jar_members m where m.jar_id = v_invitation.jar_id) >= 30 then
    raise exception 'jar_full';
  end if;
  insert into public.jar_members (jar_id, user_id) values (v_invitation.jar_id, v_user);
  update public.jar_invitations i set use_count = i.use_count + 1 where i.id = v_invitation.id;
  return v_invitation.jar_id;
end $$;

-- Souvenirs -------------------------------------------------------------------------------------

-- Étape 1 d'un dépôt. Sans photo, le souvenir est scellé tout de suite.
-- Avec photos, réserve l'espace et renvoie les chemins où les envoyer.
-- p_attachments : [{ "id", "mime_type", "width", "height", "size_bytes" }], dans l'ordre voulu.
create function public.begin_memory(
  p_id uuid,
  p_jar uuid,
  p_content text default '',
  p_paper_color text default 'creme',
  p_memory_date date default null,
  p_attachments jsonb default '[]'
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
  v_jar public.jars;
  v_existing public.memories;
  v_content text := btrim(coalesce(p_content, ''), E' \t\r\n');
  v_count integer;
  v_bytes bigint;
  v_date date;
begin
  if p_id is null or jsonb_typeof(p_attachments) is distinct from 'array' then
    raise exception 'invalid_request';
  end if;
  v_count := jsonb_array_length(p_attachments);
  if v_count > 5 then raise exception 'too_many_photos'; end if;
  if v_content = '' and v_count = 0 then raise exception 'memory_empty'; end if;

  -- Verrou partagé : la date d'ouverture ne peut pas changer pendant le dépôt.
  select j.* into v_jar from public.jars j where j.id = p_jar for share;
  if not found or not private.is_member(p_jar) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('begin_memory:' || v_user, 0));

  select m.* into v_existing from public.memories m where m.id = p_id;
  if found then
    -- Nouvelle tentative du même dépôt. L'identifiant d'un autre ne révèle rien.
    if v_existing.author_id is distinct from v_user or v_existing.jar_id <> p_jar then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    if v_existing.state = 'sealed' then
      return jsonb_build_object('state', 'sealed', 'uploads', '[]'::jsonb);
    end if;
    if (select coalesce(array_agg(a.id order by a.id), '{}') from public.memory_attachments a
        where a.memory_id = p_id)
      is distinct from
       (select coalesce(array_agg((x ->> 'id')::uuid order by (x ->> 'id')::uuid), '{}')
        from jsonb_array_elements(p_attachments) x) then
      raise exception 'attachments_changed';
    end if;
  end if;

  if now() < v_jar.start_at then raise exception 'jar_not_started'; end if;
  if now() >= v_jar.opening_at then raise exception 'jar_closed'; end if;

  v_date := coalesce(p_memory_date, (now() at time zone v_jar.timezone)::date);
  -- Un jour de marge : le téléphone peut être dans un fuseau en avance sur celui du bocal.
  if v_date > (now() at time zone v_jar.timezone)::date + 1 or v_date < date '1900-01-01' then
    raise exception 'invalid_date';
  end if;

  if v_existing.id is not null then
    update public.memories m
    set content = v_content, paper_color = p_paper_color, memory_date = v_date where m.id = p_id;
  else
    if (select count(*) from public.memories m
        where m.author_id = v_user and m.created_at > now() - interval '24 hours') >= 200
      or (select count(*) from public.memories m
          where m.author_id = v_user and m.state = 'pending'
            and m.created_at > now() - interval '24 hours') >= 10 then
      raise exception 'too_many_memories';
    end if;

    if v_count > 0 then
      -- Un seul passage à la fois pour tout le projet : deux envois simultanés ne peuvent pas
      -- franchir ensemble la limite de stockage.
      perform pg_advisory_xact_lock(hashtextextended('petit_bonheur:storage_quota', 0));
      select sum((x ->> 'size_bytes')::bigint) into v_bytes
      from jsonb_array_elements(p_attachments) x;
      if private.storage_committed_bytes() + v_bytes
        > (select s.storage_block_bytes from public.app_settings s) then
        raise exception 'storage_full';
      end if;
    end if;

    insert into public.memories (id, jar_id, author_id, content, paper_color, memory_date, state, sealed_at)
    values (p_id, p_jar, v_user, v_content, p_paper_color, v_date,
            case when v_count = 0 then 'sealed' else 'pending' end,
            case when v_count = 0 then now() end);

    insert into public.memory_attachments
      (id, memory_id, storage_path, mime_type, width, height, size_bytes, sort_order)
    select (x ->> 'id')::uuid, p_id,
      p_jar || '/' || p_id || '/' || (x ->> 'id')::uuid
        || case x ->> 'mime_type' when 'image/webp' then '.webp' else '.jpg' end,
      x ->> 'mime_type', (x ->> 'width')::integer, (x ->> 'height')::integer,
      (x ->> 'size_bytes')::integer, n - 1
    from jsonb_array_elements(p_attachments) with ordinality as t (x, n);

    if v_count = 0 then
      perform private.refresh_jar_stats(p_jar);
      return jsonb_build_object('state', 'sealed', 'uploads', '[]'::jsonb);
    end if;
  end if;

  return jsonb_build_object('state', 'pending', 'uploads', (
    select jsonb_agg(jsonb_build_object(
      'id', a.id,
      'path', a.storage_path,
      'uploaded', exists (
        select 1 from storage.objects o
        where o.bucket_id = 'memory-photos' and o.name = a.storage_path
      )
    ) order by a.sort_order)
    from public.memory_attachments a where a.memory_id = p_id
  ));
end $$;

-- Étape 2 : vérifie les fichiers réellement reçus, puis scelle.
create function public.finalize_memory(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
  v_memory public.memories;
begin
  select m.* into v_memory from public.memories m
  where m.id = p_id and m.author_id = v_user for update;
  if not found or not private.is_member(v_memory.jar_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_memory.state = 'sealed' then return 'sealed'; end if;
  if v_memory.created_at <= now() - interval '24 hours' then raise exception 'memory_expired'; end if;

  if exists (
    select 1 from public.memory_attachments a
    left join storage.objects o on o.bucket_id = 'memory-photos' and o.name = a.storage_path
    where a.memory_id = p_id and o.id is null
  ) then
    raise exception 'photos_missing';
  end if;
  if exists (
    select 1 from public.memory_attachments a
    join storage.objects o on o.bucket_id = 'memory-photos' and o.name = a.storage_path
    where a.memory_id = p_id and (
      coalesce((o.metadata ->> 'size')::bigint, 0) not between 1 and a.size_bytes
      or o.metadata ->> 'mimetype' is distinct from a.mime_type
    )
  ) then
    raise exception 'photos_invalid';
  end if;

  update public.memories m set state = 'sealed', sealed_at = now() where m.id = p_id;
  perform private.refresh_jar_stats(v_memory.jar_id);
  return 'sealed';
end $$;

-- Ses propres dépôts, sans leur contenu : de quoi en retirer un sans rien dévoiler.
create function public.my_deposits(p_jar uuid)
returns table (
  id uuid, state text, memory_date date, created_at timestamptz, photo_count bigint
)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.require_user();
  return query
    select m.id, m.state, m.memory_date, m.created_at,
      (select count(*) from public.memory_attachments a where a.memory_id = m.id)
    from public.memories m
    where m.jar_id = p_jar and m.author_id = auth.uid() and private.is_member(p_jar)
    order by m.created_at desc;
end $$;

-- Suppression par l'auteur, avant ou après l'ouverture. L'application efface ensuite les
-- fichiers listés dans storage_cleanup, puis appelle finish_storage_cleanup.
create function public.delete_memory(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_jar uuid;
begin
  perform private.require_user();
  select m.jar_id into v_jar from public.memories m
  where m.id = p_id and m.author_id = auth.uid() for update;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform private.remove_memory(p_id, auth.uid());
  perform private.refresh_jar_stats(v_jar);
end $$;

-- Abandonne ses dépôts inachevés de plus de 24 h, puis renvoie les fichiers à effacer.
create function public.start_storage_cleanup() returns setof text
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform private.require_user();
  for v_id in
    select m.id from public.memories m
    where m.author_id = auth.uid() and m.state = 'pending'
      and m.created_at <= now() - interval '24 hours'
    for update skip locked
  loop
    perform private.remove_memory(v_id, auth.uid());
  end loop;
  return query select c.storage_path from public.storage_cleanup c where c.user_id = auth.uid();
end $$;

-- Oublie les fichiers effectivement disparus du stockage. Renvoie le nombre restant.
create function public.finish_storage_cleanup() returns integer
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  delete from public.storage_cleanup c
  where c.user_id = auth.uid() and not exists (
    select 1 from storage.objects o
    where o.bucket_id = 'memory-photos' and o.name = c.storage_path
  );
  return (select count(*) from public.storage_cleanup c where c.user_id = auth.uid());
end $$;

-- Totaux du projet. Estimation de l'application, pas une mesure de facturation Supabase.
create function public.storage_usage()
returns table (
  photo_count bigint, used_bytes bigint, warning_bytes bigint, critical_bytes bigint,
  block_bytes bigint
)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_user();
  return query
    select (select count(*) from storage.objects o where o.bucket_id = 'memory-photos'),
      private.storage_committed_bytes(),
      s.storage_warning_bytes, s.storage_critical_bytes, s.storage_block_bytes
    from public.app_settings s;
end $$;

-- Droits ----------------------------------------------------------------------------------------
-- On repart de zéro, puis on n'ouvre que le nécessaire. « anon » (non connecté) n'a rien.

revoke all on all tables in schema public from public, anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;

grant usage on schema public, private to authenticated;
grant execute on function
  private.is_member(uuid), private.is_owner(uuid), private.shares_jar_with(uuid),
  private.can_read_jar_content(uuid), private.can_read_memory(uuid)
  to authenticated;

grant select on public.profiles, public.jars, public.jar_members, public.memories,
  public.memory_attachments, public.memory_reads, public.jar_stats, public.app_settings
  to authenticated;
grant update (display_name, preferred_language) on public.profiles to authenticated;
grant insert (memory_id) on public.memory_reads to authenticated;
-- Tout sauf token_hash.
grant select (id, jar_id, created_by, expires_at, max_uses, use_count, revoked_at, created_at)
  on public.jar_invitations to authenticated;

grant execute on function
  public.effective_status(public.jars),
  public.server_time(),
  public.create_jar(uuid, text, timestamptz, timestamptz, text, text, text),
  public.update_jar(uuid, text, text, text, timestamptz, timestamptz, text),
  public.open_jar(uuid),
  public.set_jar_archived(uuid, boolean),
  public.delete_jar(uuid),
  public.remove_member(uuid, uuid),
  public.create_invitation(uuid, integer, integer),
  public.revoke_invitation(uuid),
  public.preview_invitation(text),
  public.accept_invitation(text),
  public.begin_memory(uuid, uuid, text, text, date, jsonb),
  public.finalize_memory(uuid),
  public.my_deposits(uuid),
  public.delete_memory(uuid),
  public.start_storage_cleanup(),
  public.finish_storage_cleanup(),
  public.storage_usage()
  to authenticated;

-- Politiques de lecture -------------------------------------------------------------------------

create policy "Son profil et ceux de ses bocaux" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_jar_with(id));
create policy "Modifier son profil" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Ses bocaux" on public.jars for select to authenticated
  using (private.is_member(id));
create policy "Membres de ses bocaux" on public.jar_members for select to authenticated
  using (private.is_member(jar_id));
create policy "Compteurs de ses bocaux" on public.jar_stats for select to authenticated
  using (private.is_member(jar_id));
create policy "Invitations, par le propriétaire" on public.jar_invitations for select to authenticated
  using (private.is_owner(jar_id));

create policy "Souvenirs après l'ouverture" on public.memories for select to authenticated
  using (state = 'sealed' and private.can_read_jar_content(jar_id));
create policy "Photos après l'ouverture" on public.memory_attachments for select to authenticated
  using (private.can_read_memory(memory_id));

create policy "Sa progression" on public.memory_reads for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Marquer comme lu" on public.memory_reads for insert to authenticated
  with check (user_id = (select auth.uid()) and private.can_read_memory(memory_id));

create policy "Seuils de stockage" on public.app_settings for select to authenticated using (true);

-- Temps réel : uniquement les compteurs, jamais les souvenirs.
do $$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.jar_stats;
  end if;
end $$;
