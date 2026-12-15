import type { BrowserContext } from '@playwright/test';
import { createDatabase, type TestDatabase } from '../db/helpers';

/**
 * Faux Supabase pour les tests de parcours : les vraies migrations dans un PostgreSQL local, derrière
 * une imitation minimale de l'API REST. Les règles d'accès testées sont donc les vraies.
 */
export const PUSH_KEY =
  'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

// Équivalent SQL des lectures faites par l'application.
const QUERIES: Record<string, (url: URL) => [string, unknown[]]> = {
  profiles: (url) => [
    `select id, display_name, can_create_jars from profiles where id = $1`,
    [url.searchParams.get('id')!.slice(3)],
  ],
  jars: () => [
    `select j.*, effective_status(j), (select to_jsonb(s) from jar_stats s where s.jar_id = j.id) as jar_stats
     from jars j order by opening_at`,
    [],
  ],
  memories: (url) => [
    `select m.id, m.content, m.paper_color, m.memory_date::text, m.created_at, m.author_id,
       (select jsonb_build_object('display_name', p.display_name) from profiles p where p.id = m.author_id) as profiles,
       (select coalesce(jsonb_agg(to_jsonb(a)), '[]') from memory_attachments a where a.memory_id = m.id) as memory_attachments
     from memories m where jar_id = $1 order by id limit $2 offset $3`,
    [
      url.searchParams.get('jar_id')!.slice(3),
      Number(url.searchParams.get('limit')),
      Number(url.searchParams.get('offset') ?? 0),
    ],
  ],
  memory_reads: () => [`select memory_id from memory_reads order by memory_id`, []],
  notification_preferences: () => [`select * from notification_preferences`, []],
  jar_members: (url) => [
    `select user_id, role, joined_at,
       (select jsonb_build_object('display_name', p.display_name) from profiles p where p.id = m.user_id) as profiles
     from jar_members m where jar_id = $1 order by joined_at`,
    [url.searchParams.get('jar_id')!.slice(3)],
  ],
  jar_invitations: (url) => [
    `select id, expires_at, max_uses, use_count from jar_invitations
     where jar_id = $1 and revoked_at is null and expires_at > now() order by created_at desc`,
    [url.searchParams.get('jar_id')!.slice(3)],
  ],
};

/** Extrait le fichier d'un corps multipart, tel que l'envoie la bibliothèque Supabase. */
function readUpload(body: Buffer, contentType: string) {
  const boundary = /boundary=(.+)$/.exec(contentType)?.[1];
  const headerStart = body.indexOf('filename=');
  if (!boundary || headerStart < 0) throw new Error('Corps d’envoi inattendu');
  const start = body.indexOf('\r\n\r\n', headerStart) + 4;
  const end = body.indexOf(`\r\n--${boundary}`, start);
  const mime = /Content-Type: (\S+)/i.exec(body.subarray(headerStart, start).toString('latin1'));
  return { bytes: body.subarray(start, end), mime: mime?.[1] ?? '' };
}

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

async function callRpc(t: TestDatabase, user: string, name: string, args: Record<string, unknown>) {
  const [fn] = await t.admin<{ proretset: boolean; type: string }>(
    `select proretset, prorettype::regtype::text as type from pg_proc
     where proname = $1 and pronamespace = 'public'::regnamespace`,
    [name],
  );
  if (!fn) throw new Error(`Fonction inconnue : ${name}`);
  const keys = Object.keys(args);
  const call = `${name}(${keys.map((key, i) => `${key} => $${i + 1}`).join(', ')})`;
  const rows = await t.as<{ value: unknown }>(
    user,
    `select * from ${call} as value`,
    keys.map((key) => (key === 'p_attachments' ? JSON.stringify(args[key]) : args[key])),
  );
  if (fn.proretset) {
    // Comme PostgREST : « setof text » donne une liste de textes, pas d'objets.
    return { rows: fn.type === 'text' ? rows.map((row) => row.value) : rows };
  }
  return { value: fn.type === 'void' ? null : rows[0]!.value };
}

export async function startBackend() {
  const t = await createDatabase();
  const files = new Map<string, Buffer>();
  /** Prochaine requête à faire échouer, par morceau d'adresse. */
  const failures = new Map<string, 'before' | 'after'>();

  /** Branche un navigateur. La connexion Google réussit aussitôt, au nom de cette personne. */
  async function connect(context: BrowserContext, name: string, canCreate = true): Promise<string> {
    const id = await t.createUser(name, canCreate);
    // Le temps réel n'est pas imité : la connexion reste ouverte et muette.
    await context.routeWebSocket(/test\.supabase\.co/, () => {});
    const expires_at = Math.floor(Date.now() / 1000) + 3600;
    const session = {
      access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, exp: expires_at })}.c2ln`,
      refresh_token: 'jeton',
      token_type: 'bearer',
      expires_in: 3600,
      expires_at,
      user: { id, email: `${name}@example.com`, identities: [{ provider: 'google' }] },
    };
    await context.route('https://test.supabase.co/**', async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, headers: CORS, json: body });
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      if (url.pathname === '/auth/v1/authorize') {
        const back = new URL(url.searchParams.get('redirect_to')!);
        back.searchParams.set('code', 'code-test');
        return route.fulfill({ status: 302, headers: { location: back.toString() } });
      }
      if (url.pathname === '/auth/v1/token') return json(session);
      if (url.pathname.startsWith('/auth/')) return json({});
      if (url.pathname === '/functions/v1/notifications') {
        const { action } = request.postDataJSON() as { action: string };
        // Clé publique de test, valide mais sans usage réel.
        return json(action === 'setup' ? { publicKey: PUSH_KEY } : { sent: 1 });
      }

      const single = request.headers()['accept']?.includes('pgrst.object');
      const reply = (rows: unknown[]) => {
        if (!single) return json(rows);
        return rows.length === 1
          ? json(rows[0])
          : json({ code: 'PGRST116', details: `The result contains ${rows.length} rows` }, 406);
      };
      // « before » : la demande n'arrive pas. « after » : elle aboutit, mais la réponse se perd.
      const failing = [...failures.keys()].find((part) => url.pathname.includes(part));
      const failure = failing && failures.get(failing);
      if (failing) failures.delete(failing);
      if (failure === 'before') return route.abort();
      try {
        if (url.pathname.startsWith('/storage/v1/object/memory-photos')) {
          if (request.method() === 'DELETE') {
            const { prefixes } = request.postDataJSON() as { prefixes: string[] };
            const removed = await t.as<{ name: string }>(
              id,
              `delete from storage.objects where name = any($1) returning name`,
              [prefixes],
            );
            for (const { name: path } of removed) files.delete(path);
            return json(removed);
          }
          const path = url.pathname.split('/memory-photos/')[1]!;
          if (request.method() === 'GET') {
            const [object] = await t.as<{ metadata: { mimetype: string } }>(
              id,
              `select metadata from storage.objects where name = $1`,
              [path],
            );
            if (!object) return json({ message: 'Object not found' }, 400);
            return route.fulfill({
              headers: { ...CORS, 'content-type': object.metadata.mimetype },
              body: files.get(path)!,
            });
          }
          const { bytes, mime } = readUpload(
            request.postDataBuffer()!,
            request.headers()['content-type'] ?? '',
          );
          await t.upload(id, path, bytes.length, mime);
          files.set(path, Buffer.from(bytes));
          return json({ Key: path, Id: crypto.randomUUID() });
        }
        const [, , , resource, fn] = url.pathname.split('/');
        if (resource === 'rpc') {
          const args = (request.postDataJSON() ?? {}) as Record<string, unknown>;
          const result = await callRpc(t, id, fn!, args);
          if (failure === 'after') return route.abort();
          return result.rows ? reply(result.rows) : json(result.value);
        }
        if (resource === 'memory_reads' && request.method() === 'POST') {
          const { memory_id } = request.postDataJSON() as { memory_id: string };
          await t.as(id, `insert into memory_reads (memory_id) values ($1)`, [memory_id]);
          return json(null, 201);
        }
        const query = QUERIES[resource!];
        if (!query) return json({ message: `Non simulé : ${url.pathname}` }, 500);
        return reply(await t.as(id, ...query(url)));
      } catch (error) {
        const { code, message } = error as { code?: string; message: string };
        return json({ code, message }, 400);
      }
    });
    return id;
  }

  return { ...t, connect, files, failures };
}
