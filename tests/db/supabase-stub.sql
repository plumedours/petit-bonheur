-- Imite le strict nécessaire de Supabase pour tester les migrations sans Docker.
-- Ne remplace pas la vérification finale contre le vrai projet (API Storage et Auth réelles).
create role anon nologin;
create role authenticated nologin;

create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  raw_user_meta_data jsonb not null default '{}'
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;

create schema storage;
grant usage on schema storage to anon, authenticated;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id),
  name text, metadata jsonb, unique (bucket_id, name)
);
alter table storage.objects enable row level security;
-- Comme sur Supabase : les droits sont larges, seules les politiques protègent.
grant all on storage.objects to anon, authenticated;

create publication supabase_realtime;

-- Pire cas volontaire : tout nouvel objet public serait ouvert à tous par défaut.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
