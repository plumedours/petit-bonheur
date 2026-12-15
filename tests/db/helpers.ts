import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
export const MIGRATIONS = '../../supabase/migrations/';

export async function createDatabase() {
  const db = new PGlite();
  await db.exec(read('./supabase-stub.sql'));
  for (const file of readdirSync(new URL(MIGRATIONS, import.meta.url)).sort()) {
    await db.exec(read(MIGRATIONS + file));
  }

  /** Exécute une requête comme le ferait l'API Supabase pour cet utilisateur (null : non connecté). */
  async function as<T = Record<string, unknown>>(
    user: string | null,
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    return db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user ?? '']);
      await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
      return (await tx.query<T>(sql, params)).rows;
    });
  }

  /** Comme la fonction « notifications », avec la clé secrète du serveur. */
  async function asServer<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    return db.transaction(async (tx) => {
      await tx.exec(`set local role service_role`);
      return (await tx.query<T>(sql, params)).rows;
    });
  }

  async function admin<T = Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<T[]> {
    return (await db.query<T>(sql, params)).rows;
  }

  /** Autorisé à créer des bocaux, sauf mention contraire. */
  async function createUser(name: string, canCreate = true): Promise<string> {
    const [row] = await admin<{ id: string }>(
      `insert into auth.users (raw_user_meta_data) values ($1) returning id`,
      [{ full_name: name }],
    );
    await admin(`update profiles set can_create_jars = $2 where id = $1`, [row!.id, canCreate]);
    return row!.id;
  }

  async function createJar(owner: string, start = '-1 day', opening = '30 days'): Promise<string> {
    const id = crypto.randomUUID();
    await as(
      owner,
      `select create_jar($1, 'Notre année', now() + $2::interval, now() + $3::interval)`,
      [id, start, opening],
    );
    return id;
  }

  async function join(jar: string, owner: string, user: string): Promise<void> {
    const [invitation] = await as<{ token: string }>(owner, `select * from create_invitation($1)`, [
      jar,
    ]);
    await as(user, `select accept_invitation($1)`, [invitation!.token]);
  }

  /** Simule le passage du temps : recule les dates du bocal jusqu'après son ouverture. */
  async function reachOpening(jar: string): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.exec(`set local session_replication_role = replica`);
      await tx.query(
        `update jars set start_at = now() - interval '2 days',
           opening_at = now() - interval '1 second' where id = $1`,
        [jar],
      );
    });
  }

  async function addText(user: string, jar: string, content: string): Promise<string> {
    const id = crypto.randomUUID();
    await as(user, `select begin_memory($1, $2, $3)`, [id, jar, content]);
    return id;
  }

  async function beginPhotos(
    user: string,
    jar: string,
    { id = crypto.randomUUID() as string, count = 1, size = 200_000 } = {},
  ) {
    const photos = Array.from({ length: count }, () => ({
      id: crypto.randomUUID(),
      mime_type: 'image/webp',
      width: 1600,
      height: 1200,
      size_bytes: size,
    }));
    const begin = async () => {
      const [row] = await as<{ r: { state: string; uploads: { path: string }[] } }>(
        user,
        `select begin_memory(p_id => $1, p_jar => $2, p_attachments => $3) as r`,
        [id, jar, JSON.stringify(photos)],
      );
      return row!.r;
    };
    const { uploads } = await begin();
    return { id, paths: uploads.map((u) => u.path), retry: begin };
  }

  async function upload(user: string | null, path: string, size = 200_000, mime = 'image/webp') {
    await as(
      user,
      `insert into storage.objects (bucket_id, name, metadata) values ('memory-photos', $1, $2)`,
      [path, { size, mimetype: mime }],
    );
  }

  async function addPhotoMemory(user: string, jar: string) {
    const memory = await beginPhotos(user, jar);
    for (const path of memory.paths) await upload(user, path);
    await as(user, `select finalize_memory($1)`, [memory.id]);
    return memory;
  }

  const stats = async (user: string, jar: string) =>
    (await as(user, `select * from jar_stats where jar_id = $1`, [jar]))[0];

  return {
    db,
    as,
    asServer,
    admin,
    createUser,
    createJar,
    join,
    reachOpening,
    addText,
    beginPhotos,
    upload,
    addPhotoMemory,
    stats,
  };
}

export type TestDatabase = Awaited<ReturnType<typeof createDatabase>>;
