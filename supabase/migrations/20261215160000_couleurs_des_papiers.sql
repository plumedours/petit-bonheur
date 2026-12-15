-- Petit Bonheur : le bocal dessiné reprend les couleurs de papier choisies.
--
-- Les membres voient donc, avant l'ouverture, la couleur des 36 derniers papiers. Comme avec un vrai
-- bocal en verre : ni le texte, ni l'auteur, ni les photos.

alter table public.jar_stats add column recent_colors text[] not null default '{}';

create or replace function private.refresh_jar_stats(p_jar uuid) returns void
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
    recent_colors = coalesce((
      select array_agg(recent.paper_color order by recent.sealed_at, recent.id)
      from (
        select m.paper_color, m.sealed_at, m.id from public.memories m
        where m.jar_id = p_jar and m.state = 'sealed'
        order by m.sealed_at desc, m.id desc limit 36
      ) recent
    ), '{}'),
    member_count = (select count(*) from public.jar_members jm where jm.jar_id = p_jar),
    updated_at = now()
  where s.jar_id = p_jar;
end $$;

select private.refresh_jar_stats(s.jar_id) from public.jar_stats s;
