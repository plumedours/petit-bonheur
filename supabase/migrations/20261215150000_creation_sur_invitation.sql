-- Petit Bonheur : créer un bocal est réservé aux personnes déjà invitées dans un bocal.
--
-- L'inscription avec Google reste ouverte : il faut un compte pour accepter une invitation. Mais un
-- inconnu ne peut ni créer de bocal, ni occuper le stockage.
-- Le droit se donne en acceptant une invitation, ou à la main dans la table profiles.

alter table public.profiles add column can_create_jars boolean not null default false;

-- Les personnes déjà présentes gardent ce qu'elles pouvaient faire.
update public.profiles p set can_create_jars = true
where exists (select 1 from public.jar_members m where m.user_id = p.id);

create or replace function public.create_jar(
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
  if not exists (
    select 1 from public.profiles p where p.id = v_user and p.can_create_jars
  ) then
    raise exception 'creation_not_allowed';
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

create or replace function public.accept_invitation(p_token text) returns uuid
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
  update public.profiles p set can_create_jars = true where p.id = v_user and not p.can_create_jars;
  return v_invitation.jar_id;
end $$;
