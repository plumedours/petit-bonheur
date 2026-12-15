-- Petit Bonheur : tables, contraintes et index.
-- Chaque table a RLS activé ici même ; les droits et politiques sont dans la migration suivante.

create schema if not exists private;
revoke all on schema private from public;

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Profils ---------------------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 60),
  avatar_path text,
  preferred_language text not null default 'fr' check (preferred_language in ('fr', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Crée le profil à l'inscription. N'utilise jamais l'adresse e-mail comme nom affiché.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(left(btrim(coalesce(
        new.raw_user_meta_data ->> 'display_name',
        new.raw_user_meta_data ->> 'full_name',
        new.raw_user_meta_data ->> 'name',
        ''
      )), 60)), ''),
      'Nouveau membre'
    )
  );
  return new;
end $$;
create trigger petit_bonheur_new_user after insert on auth.users
  for each row execute function private.handle_new_user();

-- Bocaux ----------------------------------------------------------------------------------------

create table public.jars (
  id uuid primary key default gen_random_uuid(),
  -- « restrict » : supprimer un compte ne doit jamais effacer le bocal des autres par accident.
  owner_id uuid not null references public.profiles (id) on delete restrict,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 500),
  theme text not null default 'sauge' check (theme ~ '^[a-z]{1,20}$'),
  start_at timestamptz not null,
  opening_at timestamptz not null,
  timezone text not null default 'America/Toronto',
  opened_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (opening_at > start_at),
  check (isfinite(start_at) and isfinite(opening_at)),
  check (opened_at is null or opened_at >= opening_at),
  check (archived_at is null or opened_at is not null)
);
create index jars_owner_idx on public.jars (owner_id);
create trigger jars_touch before update on public.jars
  for each row execute function private.touch_updated_at();

create table public.jar_members (
  id uuid primary key default gen_random_uuid(),
  jar_id uuid not null references public.jars (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  unique (jar_id, user_id)
);
create index jar_members_user_idx on public.jar_members (user_id);
create unique index jar_members_one_owner_idx on public.jar_members (jar_id) where role = 'owner';

create table public.jar_invitations (
  id uuid primary key default gen_random_uuid(),
  jar_id uuid not null references public.jars (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  max_uses integer not null check (max_uses between 1 and 30),
  use_count integer not null default 0,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (use_count between 0 and max_uses)
);
create index jar_invitations_jar_idx on public.jar_invitations (jar_id);

-- Souvenirs -------------------------------------------------------------------------------------

create table public.memories (
  -- Généré par le téléphone : renvoyer la même demande ne crée pas de doublon.
  id uuid primary key,
  jar_id uuid not null references public.jars (id) on delete cascade,
  -- Nul : auteur dont le compte n'existe plus.
  author_id uuid references public.profiles (id) on delete set null,
  content text not null default '' check (char_length(content) <= 5000),
  paper_color text not null default 'creme'
    check (paper_color in ('rose', 'jaune', 'lavande', 'sauge', 'creme')),
  memory_date date not null,
  state text not null default 'pending' check (state in ('pending', 'sealed')),
  sealed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((state = 'sealed') = (sealed_at is not null))
);
create index memories_jar_idx on public.memories (jar_id, memory_date, id) where state = 'sealed';
create index memories_author_idx on public.memories (author_id, created_at);
create trigger memories_touch before update on public.memories
  for each row execute function private.touch_updated_at();

create table public.memory_attachments (
  id uuid primary key,
  memory_id uuid not null references public.memories (id) on delete cascade,
  storage_path text not null unique,
  mime_type text not null check (mime_type in ('image/webp', 'image/jpeg')),
  width integer not null check (width between 1 and 1600),
  height integer not null check (height between 1 and 1600),
  size_bytes integer not null check (size_bytes between 1 and 512000),
  sort_order smallint not null check (sort_order between 0 and 4),
  created_at timestamptz not null default now(),
  unique (memory_id, sort_order)
);

create table public.memory_reads (
  memory_id uuid not null references public.memories (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (memory_id, user_id)
);
create index memory_reads_user_idx on public.memory_reads (user_id);

-- Compteurs : aucune donnée de contenu. Seule table diffusée en temps réel.
create table public.jar_stats (
  jar_id uuid primary key references public.jars (id) on delete cascade,
  memory_count integer not null default 0,
  photo_count integer not null default 0,
  storage_bytes bigint not null default 0,
  member_count integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Photos dont le souvenir a été supprimé : elles restent à effacer par l'API Storage.
create table public.storage_cleanup (
  storage_path text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index storage_cleanup_user_idx on public.storage_cleanup (user_id);

-- Réglages globaux : une seule ligne, modifiable depuis le tableau de bord Supabase seulement.
create table public.app_settings (
  singleton boolean primary key default true check (singleton),
  storage_warning_bytes bigint not null default 700000000,
  storage_critical_bytes bigint not null default 800000000,
  storage_block_bytes bigint not null default 900000000,
  check (
    0 < storage_warning_bytes
    and storage_warning_bytes <= storage_critical_bytes
    and storage_critical_bytes <= storage_block_bytes
  )
);
insert into public.app_settings default values;

alter table public.profiles enable row level security;
alter table public.jars enable row level security;
alter table public.jar_members enable row level security;
alter table public.jar_invitations enable row level security;
alter table public.memories enable row level security;
alter table public.memory_attachments enable row level security;
alter table public.memory_reads enable row level security;
alter table public.jar_stats enable row level security;
alter table public.storage_cleanup enable row level security;
alter table public.app_settings enable row level security;
