-- Petit Bonheur : notifications push, gratuites et sans service tiers payant.
--
-- 1. Toutes les 10 minutes, dispatch_notifications inscrit ce qui est dû dans une file d'attente.
-- 2. S'il y a quelque chose à envoyer, et seulement alors, elle appelle la fonction « notifications ».
-- 3. Celle-ci chiffre et envoie les messages, puis signale ceux qui sont partis.
-- Aucun message ne contient le texte, les photos ou l'auteur d'un souvenir.

do $$
begin
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron with schema pg_catalog;
  end if;
  if exists (select 1 from pg_catalog.pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end $$;

-- Un abonnement par navigateur ou application installée. L'adresse doit appartenir à un service push
-- connu : sinon, n'importe qui pourrait faire appeler une adresse de son choix par le serveur.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique check (
    char_length(endpoint) <= 1000
    and endpoint ~ '^https://(fcm\.googleapis\.com|jmt17\.google\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
  ),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  weekly_enabled boolean not null default true,
  -- 0 : dimanche, comme PostgreSQL et JavaScript.
  weekly_day smallint not null default 0 check (weekly_day between 0 and 6),
  weekly_hour smallint not null default 19 check (weekly_hour between 0 and 23),
  timezone text not null default 'America/Toronto',
  opening_enabled boolean not null default true,
  deposits_enabled boolean not null default false,
  last_weekly_on date,
  updated_at timestamptz not null default now()
);

create table private.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  jar_id uuid not null references public.jars (id) on delete cascade,
  kind text not null check (kind in ('weekly', 'opening', 'deposit')),
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  attempts smallint not null default 0,
  -- Dix dépôts d'affilée ne font qu'une notification.
  unique (user_id, jar_id, kind)
);

-- Bocaux dont l'ouverture a déjà été annoncée.
create table private.opening_notices (
  jar_id uuid primary key references public.jars (id) on delete cascade
);
insert into private.opening_notices (jar_id)
select j.id from public.jars j where j.opening_at <= now();

-- Clés d'envoi, créées par la fonction « notifications » à sa première utilisation.
create table private.push_config (
  singleton boolean primary key default true check (singleton),
  project_url text not null check (project_url ~ '^https?://'),
  public_key text not null,
  private_jwk jsonb not null,
  cron_secret text not null
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);

alter table public.push_subscriptions enable row level security;
alter table public.notification_preferences enable row level security;
alter table private.notification_outbox enable row level security;
alter table private.opening_notices enable row level security;
alter table private.push_config enable row level security;

-- Côté application ------------------------------------------------------------------------------

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := private.require_user();
begin
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (v_user, p_endpoint, p_p256dh, p_auth)
  -- Appareil partagé : l'abonnement suit la personne connectée.
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
  -- Dix appareils par personne : les plus anciens cèdent la place.
  delete from public.push_subscriptions s
  where s.user_id = v_user and s.id not in (
    select k.id from public.push_subscriptions k where k.user_id = v_user
    order by k.created_at desc, k.id limit 10
  );
  insert into public.notification_preferences (user_id) values (v_user) on conflict do nothing;
end $$;

create function public.delete_push_subscription(p_endpoint text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_user();
  delete from public.push_subscriptions s
  where s.endpoint = p_endpoint and s.user_id = auth.uid();
end $$;

create function public.save_notification_preferences(
  p_weekly_enabled boolean, p_weekly_day integer, p_weekly_hour integer, p_timezone text,
  p_opening_enabled boolean, p_deposits_enabled boolean
) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_timezone(p_timezone);
  insert into public.notification_preferences as n
    (user_id, weekly_enabled, weekly_day, weekly_hour, timezone, opening_enabled, deposits_enabled)
  values (private.require_user(), p_weekly_enabled, p_weekly_day, p_weekly_hour, p_timezone,
          p_opening_enabled, p_deposits_enabled)
  on conflict (user_id) do update set
    weekly_enabled = excluded.weekly_enabled, weekly_day = excluded.weekly_day,
    weekly_hour = excluded.weekly_hour, timezone = excluded.timezone,
    opening_enabled = excluded.opening_enabled, deposits_enabled = excluded.deposits_enabled,
    updated_at = now();
end $$;

-- File d'attente --------------------------------------------------------------------------------

create function private.on_memory_sealed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.notification_outbox (user_id, jar_id, kind)
  select m.user_id, new.jar_id, 'deposit'
  from public.jar_members m
  join public.notification_preferences n on n.user_id = m.user_id and n.deposits_enabled
  where m.jar_id = new.jar_id and m.user_id is distinct from new.author_id
  on conflict do nothing;
  return null;
end $$;
create trigger memories_notify_insert after insert on public.memories
  for each row when (new.state = 'sealed') execute function private.on_memory_sealed();
create trigger memories_notify_update after update of state on public.memories
  for each row when (new.state = 'sealed' and old.state = 'pending')
  execute function private.on_memory_sealed();

create function private.enqueue_due_notifications() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Rappel hebdomadaire, une seule fois, pour le bocal en cours qui s'ouvre le plus tôt.
  with due as (
    update public.notification_preferences n
    set last_weekly_on = (now() at time zone n.timezone)::date
    where n.weekly_enabled
      and extract(dow from now() at time zone n.timezone) = n.weekly_day
      and extract(hour from now() at time zone n.timezone) >= n.weekly_hour
      and n.last_weekly_on is distinct from (now() at time zone n.timezone)::date
    returning n.user_id
  )
  insert into private.notification_outbox (user_id, jar_id, kind)
  select distinct on (d.user_id) d.user_id, j.id, 'weekly'
  from due d
  join public.jar_members m on m.user_id = d.user_id
  join public.jars j on j.id = m.jar_id and j.start_at <= now() and j.opening_at > now()
  order by d.user_id, j.opening_at
  on conflict do nothing;

  with opened as (
    insert into private.opening_notices (jar_id)
    select j.id from public.jars j where j.opening_at <= now()
    on conflict do nothing
    returning jar_id
  )
  insert into private.notification_outbox (user_id, jar_id, kind)
  select m.user_id, o.jar_id, 'opening'
  from opened o
  join public.jars j on j.id = o.jar_id
    -- Après une longue interruption, ne pas annoncer une vieille ouverture.
    and j.opening_at > now() - interval '7 days' and j.opened_at is null
  join public.jar_members m on m.jar_id = o.jar_id
  join public.notification_preferences n on n.user_id = m.user_id and n.opening_enabled
  on conflict do nothing;

  delete from private.notification_outbox o
  where o.created_at < now() - interval '1 day' or o.attempts >= 5
    or not exists (select 1 from public.push_subscriptions s where s.user_id = o.user_id)
    or not exists (
      select 1 from public.jar_members m where m.jar_id = o.jar_id and m.user_id = o.user_id
    );
end $$;

create function private.dispatch_notifications() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_config private.push_config;
begin
  perform private.enqueue_due_notifications();
  select c.* into v_config from private.push_config c;
  if v_config.project_url is null or not exists (
    select 1 from private.notification_outbox o
    where o.claimed_at is null or o.claimed_at < now() - interval '9 minutes'
  ) then
    return;
  end if;
  perform net.http_post(
    url := v_config.project_url || '/functions/v1/notifications',
    body := '{"action":"dispatch"}'::jsonb,
    headers := jsonb_build_object(
      'Content-Type', 'application/json', 'x-cron-secret', v_config.cron_secret
    ),
    timeout_milliseconds := 30000
  );
end $$;

-- Côté fonction « notifications », avec la clé secrète du serveur seulement -----------------------

create function public.push_config_get() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'publicKey', c.public_key, 'privateJwk', c.private_jwk, 'cronSecret', c.cron_secret
  ) from private.push_config c
$$;

-- Deux premiers appels simultanés : les clés du premier sont gardées.
create function public.push_config_init(p_project_url text, p_public_key text, p_private_jwk jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into private.push_config (project_url, public_key, private_jwk)
  values (rtrim(p_project_url, '/'), p_public_key, p_private_jwk)
  on conflict do nothing;
  return public.push_config_get();
end $$;

create function public.claim_notifications() returns table (
  notification_id uuid, kind text, jar_id uuid, jar_name text,
  subscription_id uuid, endpoint text, p256dh text, auth text
)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
begin
  return query
    with claimed as (
      update private.notification_outbox o
      set claimed_at = now(), attempts = o.attempts + 1
      where o.id in (
        select w.id from private.notification_outbox w
        where (w.claimed_at is null or w.claimed_at < now() - interval '9 minutes') and w.attempts < 5
        order by w.created_at limit 100
        for update skip locked
      )
      returning o.*
    )
    select c.id, c.kind, c.jar_id, j.name, s.id, s.endpoint, s.p256dh, s.auth
    from claimed c
    join public.jars j on j.id = c.jar_id
    join public.jar_members m on m.jar_id = c.jar_id and m.user_id = c.user_id
    join public.push_subscriptions s on s.user_id = c.user_id;
end $$;

create function public.finish_notifications(p_sent uuid[], p_dead_subscriptions uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from private.notification_outbox o where o.id = any (p_sent);
  delete from public.push_subscriptions s where s.id = any (p_dead_subscriptions);
end $$;

create function public.subscriptions_of(p_user uuid)
returns table (subscription_id uuid, endpoint text, p256dh text, auth text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.endpoint, s.p256dh, s.auth
  from public.push_subscriptions s where s.user_id = p_user
$$;

-- Droits ----------------------------------------------------------------------------------------

revoke all on public.push_subscriptions, public.notification_preferences
  from public, anon, authenticated;
revoke all on private.notification_outbox, private.opening_notices, private.push_config
  from public, anon, authenticated;
revoke execute on function
  public.save_push_subscription(text, text, text),
  public.delete_push_subscription(text),
  public.save_notification_preferences(boolean, integer, integer, text, boolean, boolean),
  public.push_config_get(),
  public.push_config_init(text, text, jsonb),
  public.claim_notifications(),
  public.finish_notifications(uuid[], uuid[]),
  public.subscriptions_of(uuid),
  private.on_memory_sealed(),
  private.enqueue_due_notifications(),
  private.dispatch_notifications()
  from public, anon, authenticated;

grant select on public.notification_preferences to authenticated;
grant execute on function
  public.save_push_subscription(text, text, text),
  public.delete_push_subscription(text),
  public.save_notification_preferences(boolean, integer, integer, text, boolean, boolean)
  to authenticated;

grant usage on schema public to service_role;
grant execute on function
  public.push_config_get(),
  public.push_config_init(text, text, jsonb),
  public.claim_notifications(),
  public.finish_notifications(uuid[], uuid[]),
  public.subscriptions_of(uuid)
  to service_role;

create policy "Ses préférences" on public.notification_preferences for select to authenticated
  using (user_id = (select auth.uid()));

-- Planification ---------------------------------------------------------------------------------

select cron.schedule(
  'petit-bonheur-notifications', '*/10 * * * *', 'select private.dispatch_notifications()'
);
-- Le planificateur garde un journal sans fin : on n'en conserve que 7 jours.
select cron.schedule(
  'petit-bonheur-journal', '30 4 * * 0',
  $$delete from cron.job_run_details where end_time < now() - interval '7 days'$$
);
