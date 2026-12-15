import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDatabase, type TestDatabase } from './helpers';

// A (propriétaire) et B sont dans le même bocal. C est extérieur.
let t: TestDatabase;
let a: string, b: string, c: string, jar: string;

beforeAll(async () => {
  t = await createDatabase();
  [a, b, c] = [
    await t.createUser('Alice'),
    await t.createUser('Bruno'),
    await t.createUser('Chloé'),
  ];
}, 60_000);

beforeEach(async () => {
  await t.admin(`truncate jars, storage_cleanup cascade`);
  await t.admin(`delete from storage.objects`);
  jar = await t.createJar(a);
  await t.join(jar, a, b);
});

const memories = (user: string) => t.as(user, `select * from memories`);
const photos = (user: string | null) => t.as(user, `select * from storage.objects`);

describe('avant l’ouverture', () => {
  it('personne ne lit un souvenir scellé, pas même son auteur ou le propriétaire', async () => {
    await t.addText(a, jar, 'secret de A');
    await t.addText(b, jar, 'secret de B');
    for (const user of [a, b, c]) expect(await memories(user)).toEqual([]);
  });

  it('personne ne voit ni ne peut signer une photo scellée', async () => {
    const { paths } = await t.addPhotoMemory(b, jar);
    for (const user of [a, b, c, null]) expect(await photos(user)).toEqual([]);
    for (const user of [a, b, c]) {
      expect(await t.as(user, `select * from memory_attachments`)).toEqual([]);
      await t.as(user, `delete from storage.objects where name = $1`, [paths[0]]);
    }
    expect(await t.admin(`select 1 from storage.objects`)).toHaveLength(1);
  });

  it('les membres voient les compteurs, pas les extérieurs', async () => {
    await t.addText(a, jar, 'un');
    await t.addPhotoMemory(b, jar);
    expect(await t.stats(b, jar)).toMatchObject({
      memory_count: 2,
      photo_count: 1,
      storage_bytes: 200_000,
      member_count: 2,
    });
    expect(await t.stats(c, jar)).toBeUndefined();
    for (const table of ['jars', 'jar_members', 'jar_invitations', 'jar_stats']) {
      const column = table === 'jar_stats' ? 'jar_id' : 'id';
      expect(await t.as(c, `select ${column} from ${table}`)).toEqual([]);
    }
  });

  it('les compteurs donnent les couleurs des papiers, rien d’autre', async () => {
    for (const color of ['rose', 'creme', 'lavande']) {
      await t.as(b, `select begin_memory($1, $2, 'secret', $3)`, [crypto.randomUUID(), jar, color]);
    }
    const row = await t.stats(a, jar);
    expect(row).toMatchObject({ recent_colors: ['rose', 'creme', 'lavande'] });
    expect(Object.keys(row!).sort()).toEqual([
      'jar_id',
      'member_count',
      'memory_count',
      'photo_count',
      'recent_colors',
      'storage_bytes',
      'updated_at',
    ]);
    for (let i = 0; i < 40; i++) await t.addText(b, jar, 'x');
    expect((await t.stats(a, jar))!.recent_colors).toHaveLength(36);
  });

  it('my_deposits liste ses dépôts sans contenu', async () => {
    await t.addText(a, jar, 'secret de A');
    await t.addText(b, jar, 'secret de B');
    const rows = await t.as(a, `select * from my_deposits($1)`, [jar]);
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain('secret');
    expect(await t.as(c, `select * from my_deposits($1)`, [jar])).toEqual([]);
  });

  it('le propriétaire ne peut ni avancer la date, ni ouvrir, ni détruire', async () => {
    await t.addText(b, jar, 'secret de B');
    const update = (opening: string) =>
      t.as(
        a,
        `select update_jar($1,'Nom','','sauge',now() - interval '1 day',now() + $2::interval,'America/Toronto')`,
        [jar, opening],
      );
    await expect(update('1 hour')).rejects.toThrow('opening_locked');
    await expect(update('-1 hour')).rejects.toThrow('opening_in_past');
    await update('60 days');
    await expect(t.as(a, `select open_jar($1)`, [jar])).rejects.toThrow('jar_not_open');
    await expect(t.as(a, `select delete_jar($1)`, [jar])).rejects.toThrow(
      'jar_has_sealed_memories',
    );
    await expect(t.as(a, `update jars set opening_at = now()`)).rejects.toThrow(
      /permission denied/,
    );
    await expect(t.as(a, `update memories set content = 'x'`)).rejects.toThrow(/permission denied/);
  });

  it('la date reste modifiable tant que le bocal est vide', async () => {
    await t.as(
      a,
      `select update_jar($1,'Nom','','sauge',now() - interval '1 day',now() + interval '1 hour','America/Toronto')`,
      [jar],
    );
  });

  it('marquer comme lu ne révèle pas un souvenir scellé', async () => {
    const id = await t.addText(b, jar, 'secret');
    await expect(t.as(a, `insert into memory_reads (memory_id) values ($1)`, [id])).rejects.toThrow(
      /row-level security/,
    );
  });
});

describe('après l’ouverture', () => {
  it('A et B lisent tout, C ne voit toujours rien', async () => {
    const id = await t.addText(a, jar, 'Été 🌻\ndeuxième ligne');
    await t.addPhotoMemory(b, jar);
    await t.reachOpening(jar);
    for (const user of [a, b]) {
      expect(await memories(user)).toHaveLength(2);
      expect(await photos(user)).toHaveLength(1);
      await t.as(user, `insert into memory_reads (memory_id) values ($1)`, [id]);
      expect(await t.as(user, `select * from memory_reads`)).toHaveLength(1);
    }
    expect(await t.as(a, `select content from memories where id = $1`, [id])).toEqual([
      { content: 'Été 🌻\ndeuxième ligne' },
    ]);
    expect(await memories(c)).toEqual([]);
    expect(await photos(c)).toEqual([]);
  });

  it('un dépôt inachevé reste invisible', async () => {
    const { paths } = await t.beginPhotos(b, jar);
    await t.upload(b, paths[0]!);
    await t.reachOpening(jar);
    expect(await memories(a)).toEqual([]);
    expect(await photos(a)).toEqual([]);
  });

  it('on ne dépose plus et on ne referme plus', async () => {
    await t.reachOpening(jar);
    await expect(t.addText(b, jar, 'trop tard')).rejects.toThrow('jar_closed');
    await expect(
      t.as(
        a,
        `select update_jar($1,'Nom','','sauge',now(),now() + interval '9 days','America/Toronto')`,
        [jar],
      ),
    ).rejects.toThrow('jar_already_due');
  });

  it('suit les états du bocal', async () => {
    const status = async () =>
      (await t.as(a, `select effective_status(j) as s from jars j where id = $1`, [jar]))[0]!.s;
    expect(await status()).toBe('filling');
    await expect(t.as(a, `select set_jar_archived($1, true)`, [jar])).rejects.toThrow(
      'jar_not_open',
    );
    await t.reachOpening(jar);
    expect(await status()).toBe('ready');
    await expect(t.as(c, `select open_jar($1)`, [jar])).rejects.toThrow('not_allowed');
    await t.as(b, `select open_jar($1)`, [jar]);
    expect(await status()).toBe('opened');
    await expect(t.as(b, `select set_jar_archived($1, true)`, [jar])).rejects.toThrow(
      'not_allowed',
    );
    await t.as(a, `select set_jar_archived($1, true)`, [jar]);
    expect(await status()).toBe('archived');
    expect(
      await t.as(a, `select effective_status(j) as s from jars j where id = $1`, [
        await t.createJar(a, '1 day'),
      ]),
    ).toEqual([{ s: 'upcoming' }]);
  });

  it('un membre retiré perd l’accès', async () => {
    await t.addText(a, jar, 'souvenir');
    await t.as(a, `select remove_member($1, $2)`, [jar, b]);
    await t.reachOpening(jar);
    expect(await memories(b)).toEqual([]);
    expect(await t.stats(a, jar)).toMatchObject({ member_count: 1 });
  });
});

describe('invitations', () => {
  const invite = async (hours = 24, uses = 1) =>
    (
      await t.as<{ token: string; invitation_id: string }>(
        a,
        `select * from create_invitation($1, $2, $3)`,
        [jar, hours, uses],
      )
    )[0]!;
  const accept = (user: string, token: string) =>
    t.as(user, `select accept_invitation($1)`, [token]);

  it('fonctionne une fois, sans consommer deux places pour la même personne', async () => {
    const { token } = await invite();
    expect(
      await t.as(c, `select jar_name, invited_by from preview_invitation($1)`, [token]),
    ).toEqual([{ jar_name: 'Notre année', invited_by: 'Alice' }]);
    await accept(c, token);
    await accept(c, token);
    const d = await t.createUser('Dora');
    await expect(accept(d, token)).rejects.toThrow('invitation_invalid');
  });

  it('refuse un lien expiré, révoqué ou inventé', async () => {
    const expired = await invite();
    await t.admin(
      `update jar_invitations set expires_at = now() - interval '1 second' where id = $1`,
      [expired.invitation_id],
    );
    const revoked = await invite();
    await t.as(a, `select revoke_invitation($1)`, [revoked.invitation_id]);
    for (const token of [expired.token, revoked.token, 'inventé']) {
      await expect(accept(c, token)).rejects.toThrow('invitation_invalid');
      expect(await t.as(c, `select * from preview_invitation($1)`, [token])).toEqual([]);
    }
  });

  it('seul le propriétaire invite et révoque ; l’empreinte reste cachée', async () => {
    const { invitation_id, token } = await invite();
    await expect(t.as(b, `select * from create_invitation($1)`, [jar])).rejects.toThrow(
      'not_allowed',
    );
    await expect(t.as(b, `select revoke_invitation($1)`, [invitation_id])).rejects.toThrow(
      'not_allowed',
    );
    expect(await t.as(b, `select id from jar_invitations`)).toEqual([]);
    await expect(t.as(a, `select token_hash from jar_invitations`)).rejects.toThrow(
      /permission denied/,
    );
    expect(JSON.stringify(await t.admin(`select * from jar_invitations`))).not.toContain(token);
  });
});

describe('création de bocaux', () => {
  it('est réservée aux personnes invitées, sans moyen de se l’accorder', async () => {
    const d = await t.createUser('Dora', false);
    await expect(t.createJar(d)).rejects.toThrow('creation_not_allowed');
    await expect(t.as(d, `update profiles set can_create_jars = true`)).rejects.toThrow(
      /permission denied/,
    );
    await t.join(jar, a, d);
    await t.createJar(d);
  });
});

describe('dépôts et photos', () => {
  it('une nouvelle tentative ne crée pas de doublon', async () => {
    const id = crypto.randomUUID();
    for (let i = 0; i < 2; i++) await t.as(a, `select begin_memory($1, $2, 'un')`, [id, jar]);
    const photo = await t.beginPhotos(a, jar, { count: 2 });
    expect((await photo.retry()).uploads.map((u) => u.path)).toEqual(photo.paths);
    for (const path of photo.paths) await t.upload(a, path);
    for (let i = 0; i < 2; i++) await t.as(a, `select finalize_memory($1)`, [photo.id]);
    expect(await t.stats(a, jar)).toMatchObject({ memory_count: 2, photo_count: 2 });
  });

  it('refuse un souvenir vide, trop long, ou d’un extérieur', async () => {
    await expect(t.addText(a, jar, ' \n ')).rejects.toThrow('memory_empty');
    await expect(t.addText(a, jar, 'x'.repeat(5001))).rejects.toThrow(/check constraint/);
    await expect(t.addText(c, jar, 'intrus')).rejects.toThrow('not_allowed');
    await expect(t.beginPhotos(a, jar, { count: 6 })).rejects.toThrow('too_many_photos');
    await expect(t.beginPhotos(a, jar, { size: 512_001 })).rejects.toThrow(/check constraint/);
    const future = await t.createJar(a, '1 day');
    await expect(t.addText(a, future, 'trop tôt')).rejects.toThrow('jar_not_started');
  });

  it('n’accepte un fichier que de l’auteur, au chemin réservé, avant scellement', async () => {
    const { id, paths } = await t.beginPhotos(a, jar);
    const path = paths[0]!;
    for (const user of [b, c, null])
      await expect(t.upload(user, path)).rejects.toThrow(/row-level security/);
    await expect(t.upload(a, `${jar}/${id}/autre.webp`)).rejects.toThrow(/row-level security/);
    await expect(t.as(b, `select finalize_memory($1)`, [id])).rejects.toThrow('not_allowed');
    await t.upload(a, path);
    await t.as(a, `select finalize_memory($1)`, [id]);
    await t.admin(`delete from storage.objects`);
    await expect(t.upload(a, path)).rejects.toThrow(/row-level security/);
  });

  it('ne scelle pas un envoi partiel ou un fichier non conforme', async () => {
    const partial = await t.beginPhotos(a, jar, { count: 2 });
    await t.upload(a, partial.paths[0]!);
    const finalize = (id: string) => t.as(a, `select finalize_memory($1)`, [id]);
    await expect(finalize(partial.id)).rejects.toThrow('photos_missing');
    const heavier = await t.beginPhotos(a, jar, { size: 1000 });
    await t.upload(a, heavier.paths[0]!, 400_000);
    await expect(finalize(heavier.id)).rejects.toThrow('photos_invalid');
    const wrongType = await t.beginPhotos(a, jar);
    await t.upload(a, wrongType.paths[0]!, 1000, 'text/html');
    await expect(finalize(wrongType.id)).rejects.toThrow('photos_invalid');
    expect(await t.stats(a, jar)).toMatchObject({ memory_count: 0 });
  });

  it('bloque les photos quand le stockage est plein, réservations comprises, pas le texte', async () => {
    await t.admin(
      `update app_settings set storage_warning_bytes = 1, storage_critical_bytes = 1, storage_block_bytes = 500000`,
    );
    await t.beginPhotos(a, jar);
    await t.beginPhotos(b, jar);
    await expect(t.beginPhotos(b, jar)).rejects.toThrow('storage_full');
    await t.addText(b, jar, 'le texte passe');
    const [usage] = await t.as(b, `select * from storage_usage()`);
    expect(usage).toMatchObject({ photo_count: 0, used_bytes: 400_000, block_bytes: 500_000 });
    await t.admin(
      `update app_settings set storage_warning_bytes = default, storage_critical_bytes = default, storage_block_bytes = default`,
    );
  });

  it('l’auteur supprime son souvenir scellé, puis son fichier, sans toucher au reste', async () => {
    const { id, paths } = await t.addPhotoMemory(b, jar);
    await t.addPhotoMemory(a, jar);
    await expect(t.as(a, `select delete_memory($1)`, [id])).rejects.toThrow('not_allowed');
    await t.as(b, `select delete_memory($1)`, [id]);
    expect(await t.as(b, `select * from start_storage_cleanup()`)).toEqual([
      { start_storage_cleanup: paths[0] },
    ]);
    expect(await t.as(b, `select finish_storage_cleanup() as n`)).toEqual([{ n: 1 }]);
    expect(await photos(a)).toEqual([]);
    expect(await photos(b)).toHaveLength(1);
    await t.as(b, `delete from storage.objects`);
    expect(await t.as(b, `select finish_storage_cleanup() as n`)).toEqual([{ n: 0 }]);
    expect(await t.admin(`select 1 from storage.objects`)).toHaveLength(1);
    expect(await t.stats(b, jar)).toMatchObject({ memory_count: 1, photo_count: 1 });
  });

  it('un dépôt abandonné devient nettoyable après 24 h', async () => {
    const { id, paths } = await t.beginPhotos(a, jar, { count: 2 });
    await t.upload(a, paths[0]!);
    expect(await t.as(a, `select * from start_storage_cleanup()`)).toEqual([]);
    await t.admin(`update memories set created_at = now() - interval '25 hours'`);
    await expect(t.as(a, `select finalize_memory($1)`, [id])).rejects.toThrow('memory_expired');
    expect(await t.as(a, `select * from start_storage_cleanup()`)).toHaveLength(2);
    await t.as(a, `delete from storage.objects`);
    expect(await t.admin(`select 1 from storage.objects`)).toEqual([]);
  });
});

describe('comptes', () => {
  it('crée un profil sans jamais révéler d’e-mail', async () => {
    const [row] = await t.admin<{ id: string }>(
      `insert into auth.users (raw_user_meta_data) values ('{"email":"x@y.z"}') returning id`,
    );
    expect(await t.as(row!.id, `select display_name from profiles`)).toEqual([
      { display_name: 'Nouveau membre' },
    ]);
  });

  it('ne montre que les profils de ses bocaux et protège celui des autres', async () => {
    const names = async (user: string) =>
      (await t.as<{ n: string }>(user, `select display_name as n from profiles order by 1`)).map(
        (r) => r.n,
      );
    expect(await names(a)).toEqual(['Alice', 'Bruno']);
    expect(await names(c)).toEqual(['Chloé']);
    await t.as(a, `update profiles set display_name = 'Pirate' where id = $1`, [b]);
    expect(await names(b)).toEqual(['Alice', 'Bruno']);
    await expect(t.as(a, `update profiles set id = $1`, [c])).rejects.toThrow(/permission denied/);
  });

  it('supprimer un compte garde les souvenirs, sans auteur', async () => {
    const d = await t.createUser('Dora');
    await t.join(jar, a, d);
    await t.addText(d, jar, 'souvenir de Dora');
    await t.admin(`delete from auth.users where id = $1`, [d]);
    await expect(t.admin(`delete from auth.users where id = $1`, [a])).rejects.toThrow(
      /foreign key/,
    );
    await t.reachOpening(jar);
    expect(await t.as(a, `select author_id, content from memories`)).toEqual([
      { author_id: null, content: 'souvenir de Dora' },
    ]);
  });
});

describe('suppression de son compte', () => {
  const prepare = (user: string, erase: boolean) =>
    t.as(user, `select prepare_account_deletion($1)`, [erase]);
  const remove = (user: string) => t.as(user, `select delete_account()`);

  it('transmet le bocal, garde les souvenirs et ne donne aucun accès anticipé', async () => {
    const d = await t.createUser('Dora');
    await t.join(jar, a, d);
    const own = await t.createJar(d);
    await t.join(own, d, b);
    await t.addText(d, own, 'souvenir de Dora');
    const { paths } = await t.beginPhotos(d, own);
    await t.upload(d, paths[0]!);

    await expect(remove(d)).rejects.toThrow('account_not_prepared');
    await prepare(d, false);
    await expect(remove(d)).rejects.toThrow('cleanup_pending');
    await t.as(d, `delete from storage.objects`);
    await prepare(d, false);
    await remove(d);

    expect(await t.admin(`select 1 from auth.users where id = $1`, [d])).toEqual([]);
    expect(await t.as(b, `select owner_id from jars where id = $1`, [own])).toEqual([
      { owner_id: b },
    ]);
    expect(await t.as(b, `select role from jar_members where jar_id = $1`, [own])).toEqual([
      { role: 'owner' },
    ]);
    expect(await memories(b)).toEqual([]);
    expect(await t.stats(b, own)).toMatchObject({ member_count: 1, memory_count: 1 });
    expect(await t.stats(a, jar)).toMatchObject({ member_count: 2 });
  });

  it('efface ses souvenirs sur demande, pas ceux des autres', async () => {
    const d = await t.createUser('Dora');
    await t.join(jar, a, d);
    await t.addPhotoMemory(d, jar);
    await t.addText(a, jar, 'souvenir de A');
    const alone = await t.createJar(d);
    await t.addText(d, alone, 'seule');
    await prepare(d, true);
    await t.as(d, `delete from storage.objects`);
    await remove(d);
    expect(await t.admin(`select content from memories`)).toEqual([{ content: 'souvenir de A' }]);
    expect(await t.admin(`select 1 from jars where id = $1`, [alone])).toEqual([]);
    expect(await t.stats(a, jar)).toMatchObject({ memory_count: 1, photo_count: 0 });
  });

  it('exige une connexion', async () => {
    await expect(t.as(null, `select delete_account()`)).rejects.toThrow(/permission denied/);
  });
});

describe('surface exposée', () => {
  it('RLS est actif partout et rien n’est ouvert sans connexion', async () => {
    expect(
      await t.admin(
        `select tablename from pg_tables where schemaname = 'public' and not rowsecurity`,
      ),
    ).toEqual([]);
    expect(
      await t.admin(`select relname from pg_class where relnamespace = 'public'::regnamespace
        and relkind in ('r', 'v') and has_table_privilege('anon', oid, 'select,insert,update,delete')`),
    ).toEqual([]);
    expect(
      await t.admin(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
        and has_function_privilege('anon', oid, 'execute')`),
    ).toEqual([]);
  });

  it('toute fonction privilégiée fixe son search_path', async () => {
    expect(
      await t.admin(`select proname from pg_proc where pronamespace in ('public'::regnamespace, 'private'::regnamespace)
        and not coalesce(proconfig, '{}') @> array['search_path=""']`),
    ).toEqual([]);
  });

  it('les écritures directes se limitent au profil et à la lecture', async () => {
    const rows = await t.admin<{
      x: string;
    }>(`select distinct table_name || ':' || privilege_type as x
      from information_schema.column_privileges
      where grantee = 'authenticated' and table_schema = 'public' and privilege_type <> 'SELECT' order by 1`);
    expect(rows.map((r) => r.x)).toEqual(['memory_reads:INSERT', 'profiles:UPDATE']);
  });

  it('le temps réel ne diffuse que les compteurs', async () => {
    expect(
      await t.admin(
        `select tablename from pg_publication_tables where pubname = 'supabase_realtime'`,
      ),
    ).toEqual([{ tablename: 'jar_stats' }]);
  });
});
