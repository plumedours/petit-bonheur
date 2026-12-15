import { createDecipheriv, createECDH, createHmac } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildMessage, createHandler } from '../../supabase/functions/notifications/handler';
import {
  encrypt,
  fromBase64Url,
  generateVapidKeys,
  toBase64Url,
  vapidHeader,
} from '../../supabase/functions/notifications/webpush';
import { createDatabase, type TestDatabase } from '../db/helpers';

/** Déchiffre comme le ferait le navigateur, avec une implémentation indépendante (node:crypto). */
function decrypt(body: Buffer, receiver: ReturnType<typeof createECDH>, auth: Buffer): string {
  const hkdf = (salt: Buffer, secret: Buffer, info: Buffer, length: number) => {
    const prk = createHmac('sha256', salt).update(secret).digest();
    return createHmac('sha256', prk)
      .update(Buffer.concat([info, Buffer.of(1)]))
      .digest()
      .subarray(0, length);
  };
  const salt = body.subarray(0, 16);
  const sender = body.subarray(21, 21 + body[20]!);
  const data = body.subarray(21 + body[20]!);
  const info = Buffer.concat([Buffer.from('WebPush: info\0'), receiver.getPublicKey(), sender]);
  const secret = hkdf(auth, receiver.computeSecret(sender), info, 32);
  const key = hkdf(salt, secret, Buffer.from('Content-Encoding: aes128gcm\0'), 16);
  const nonce = hkdf(salt, secret, Buffer.from('Content-Encoding: nonce\0'), 12);
  const decipher = createDecipheriv('aes-128-gcm', key, nonce);
  decipher.setAuthTag(data.subarray(-16));
  const plain = Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]);
  expect(plain.at(-1)).toBe(2);
  return plain.subarray(0, -1).toString('utf8');
}

describe('chiffrement', () => {
  it('donne exactement le résultat officiel de la RFC 8291, annexe A', async () => {
    const publicRaw = fromBase64Url(
      'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
    );
    const algorithm = { name: 'ECDH', namedCurve: 'P-256' };
    const jwk = {
      kty: 'EC',
      crv: 'P-256',
      x: toBase64Url(publicRaw.slice(1, 33)),
      y: toBase64Url(publicRaw.slice(33)),
      d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
    };
    const keys = {
      publicKey: await crypto.subtle.importKey('raw', publicRaw, algorithm, true, []),
      privateKey: await crypto.subtle.importKey('jwk', jwk, algorithm, true, ['deriveBits']),
    };
    const result = await encrypt(
      'When I grow up, I want to be a watermelon',
      {
        p256dh:
          'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      { keys, salt: fromBase64Url('DGv6ra1nlYgDCS1FRnbzlw') },
    );
    expect(toBase64Url(result)).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });

  it('signe une identification vérifiable, limitée au service visé', async () => {
    const keys = await generateVapidKeys();
    const header = await vapidHeader('https://fcm.googleapis.com/fcm/send/x', keys, 'https://a.b/');
    const [, token, key] = /^vapid t=(\S+), k=(\S+)$/.exec(header)!;
    expect(key).toBe(keys.publicKey);
    const [head, claims, signature] = token!.split('.');
    const algorithm = { name: 'ECDSA', namedCurve: 'P-256' };
    const verifier = await crypto.subtle.importKey(
      'raw',
      fromBase64Url(keys.publicKey),
      algorithm,
      false,
      ['verify'],
    );
    const valid = await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      verifier,
      fromBase64Url(signature!),
      new TextEncoder().encode(`${head}.${claims}`),
    );
    expect(valid).toBe(true);
    const decoded = JSON.parse(Buffer.from(claims!, 'base64url').toString()) as object;
    expect(decoded).toMatchObject({ aud: 'https://fcm.googleapis.com', sub: 'https://a.b/' });
  });
});

describe('envoi', () => {
  const PROJECT = 'https://projet.supabase.co';
  let t: TestDatabase;
  let a: string, b: string, jar: string;
  let pushes: { endpoint: string; body: Buffer }[];
  let pushStatus: (endpoint: string) => number;
  const devices = new Map<string, { ecdh: ReturnType<typeof createECDH>; auth: Buffer }>();

  // Imite le réseau : API REST de Supabase au-dessus des vraies migrations, Auth et services push.
  const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url === `${PROJECT}/auth/v1/user`) {
      const token = new Headers(init?.headers).get('Authorization')!.slice(7);
      return token.startsWith('faux')
        ? new Response('{}', { status: 401 })
        : Response.json({ id: token });
    }
    if (url.startsWith(`${PROJECT}/rest/v1/rpc/`)) {
      expect(new Headers(init?.headers).get('apikey')).toBe('sb_secret_test');
      const args = JSON.parse(init!.body as string) as Record<string, unknown>;
      const name = url.split('/').at(-1)!;
      const keys = Object.keys(args);
      const call = keys.map((key, i) => `${key} => $${i + 1}`).join(', ');
      const isSet = ['claim_notifications', 'subscriptions_of'].includes(name);
      const rows = await t.asServer<{ value: unknown }>(
        isSet ? `select * from ${name}(${call})` : `select ${name}(${call}) as value`,
        keys.map((key) => (key === 'p_private_jwk' ? JSON.stringify(args[key]) : args[key])),
      );
      return Response.json(isSet ? rows : (rows[0]?.value ?? null));
    }
    const status = pushStatus(url);
    if (status < 300) {
      pushes.push({ endpoint: url, body: Buffer.from(init!.body as Uint8Array) });
    }
    return new Response(null, { status });
  }) as typeof fetch;
  const handler = createHandler({ projectUrl: PROJECT, secretKey: 'sb_secret_test', fetcher });
  const call = async (headers: Record<string, string>, body: object = {}) => {
    const response = await handler(
      new Request('https://x/', { method: 'POST', headers, body: JSON.stringify(body) }),
    );
    return { status: response.status, body: (await response.json()) as Record<string, unknown> };
  };
  const asUser = (user: string, action: string) =>
    call({ Authorization: `Bearer ${user}` }, { action });

  async function subscribe(user: string): Promise<string> {
    const ecdh = createECDH('prime256v1');
    ecdh.generateKeys();
    const auth = Buffer.from(crypto.getRandomValues(new Uint8Array(16)));
    const endpoint = `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`;
    devices.set(endpoint, { ecdh, auth });
    await t.as(user, `select save_push_subscription($1, $2, $3)`, [
      endpoint,
      ecdh.getPublicKey().toString('base64url'),
      auth.toString('base64url'),
    ]);
    return endpoint;
  }
  const preferences = (user: string, values: string) =>
    t.admin(`update notification_preferences set ${values} where user_id = $1`, [user]);
  /** Le planificateur passe, puis la fonction reçoit l'appel s'il y en a un. */
  async function tick() {
    await t.admin('delete from net.requests');
    await t.admin('select private.dispatch_notifications()');
    const requests = await t.admin<{ url: string; headers: Record<string, string> }>(
      'select * from net.requests',
    );
    for (const request of requests) {
      expect(request.url).toBe(`${PROJECT}/functions/v1/notifications`);
      expect((await call(request.headers)).status).toBe(200);
    }
    return requests.length;
  }
  const received = () =>
    pushes.map(({ endpoint, body }) => {
      const device = devices.get(endpoint)!;
      const message = JSON.parse(decrypt(body, device.ecdh, device.auth)) as { title: string };
      return { endpoint, ...message };
    });

  beforeAll(async () => {
    t = await createDatabase();
    [a, b] = [await t.createUser('Alice'), await t.createUser('Bruno')];
  }, 60_000);
  beforeEach(async () => {
    await t.admin(
      `truncate jars, push_subscriptions, notification_preferences, private.notification_outbox cascade`,
    );
    pushes = [];
    pushStatus = () => 201;
    jar = await t.createJar(a);
    await t.join(jar, a, b);
    expect((await asUser(a, 'setup')).status).toBe(200);
  });

  it('crée ses clés une seule fois et ne donne que la clé publique', async () => {
    const first = await asUser(a, 'setup');
    expect(Object.keys(first.body)).toEqual(['publicKey']);
    expect((await asUser(b, 'setup')).body).toEqual(first.body);
  });

  it('refuse les appels sans session, avec une fausse session ou un mauvais secret', async () => {
    expect((await call({}, { action: 'test' })).status).toBe(401);
    expect((await asUser('faux-jeton', 'test')).status).toBe(401);
    expect((await call({ 'x-cron-secret': 'deviné' })).status).toBe(403);
  });

  it('prévient d’un dépôt, sans auteur ni contenu, une seule fois pour plusieurs', async () => {
    await subscribe(a);
    const phone = await subscribe(b);
    await preferences(a, 'deposits_enabled = true, weekly_enabled = false');
    await preferences(b, 'deposits_enabled = true, weekly_enabled = false');
    await t.addText(a, jar, 'secret un');
    await t.addPhotoMemory(a, jar);
    expect(await tick()).toBe(1);
    expect(received()).toEqual([
      { endpoint: phone, ...buildMessage('deposit', 'Notre année', jar) },
    ]);
    expect(JSON.stringify(received())).not.toMatch(/secret|Alice/);
    // Rien de neuf : la fonction n'est même pas appelée.
    expect(await tick()).toBe(0);
  });

  it('ne prévient pas d’un dépôt par défaut', async () => {
    await subscribe(b);
    await preferences(b, 'weekly_enabled = false');
    await t.addText(a, jar, 'x');
    expect(await tick()).toBe(0);
  });

  it('rappelle une fois par semaine, au jour et à l’heure choisis dans son fuseau', async () => {
    await subscribe(a);
    const set = (shift: string) =>
      t.admin(
        `update notification_preferences set last_weekly_on = null,
           weekly_day = extract(dow from (now() at time zone timezone) + $1::interval),
           weekly_hour = extract(hour from now() at time zone timezone)`,
        [shift],
      );
    await set('1 day');
    expect(await tick()).toBe(0);
    await set('0 day');
    expect(await tick()).toBe(1);
    expect(received()).toMatchObject([{ title: 'Un petit bonheur cette semaine ?' }]);
    expect(await tick()).toBe(0);
  });

  it('annonce l’ouverture à chacun, une seule fois', async () => {
    await subscribe(a);
    await subscribe(b);
    await t.admin('update notification_preferences set weekly_enabled = false');
    await preferences(b, 'opening_enabled = false');
    expect(await tick()).toBe(0);
    await t.reachOpening(jar);
    await tick();
    expect(received()).toMatchObject([{ title: 'C’est le grand jour !' }]);
    await tick();
    expect(pushes).toHaveLength(1);
  });

  it('retente après une panne, oublie un appareil disparu', async () => {
    const dead = await subscribe(b);
    const alive = await subscribe(b);
    await preferences(b, 'deposits_enabled = true, weekly_enabled = false');
    await t.addText(a, jar, 'x');
    pushStatus = (endpoint) => (endpoint === dead ? 410 : 500);
    await tick();
    expect(pushes).toEqual([]);
    expect(await t.admin('select endpoint from push_subscriptions')).toEqual([{ endpoint: alive }]);
    expect(await tick()).toBe(0);
    await t.admin(`update private.notification_outbox set claimed_at = now() - interval '10 min'`);
    pushStatus = () => 201;
    await tick();
    expect(received()).toHaveLength(1);
  });

  it('n’écrit plus à une personne retirée du bocal', async () => {
    await subscribe(b);
    await preferences(b, 'deposits_enabled = true, weekly_enabled = false');
    await t.addText(a, jar, 'x');
    await t.as(a, 'select remove_member($1, $2)', [jar, b]);
    expect(await tick()).toBe(0);
  });

  it('un abonnement suit la personne connectée et n’accepte que les vrais services push', async () => {
    const endpoint = await subscribe(a);
    const { ecdh, auth } = devices.get(endpoint)!;
    const save = (user: string, url: string) =>
      t.as(user, `select save_push_subscription($1, $2, $3)`, [
        url,
        ecdh.getPublicKey().toString('base64url'),
        auth.toString('base64url'),
      ]);
    await save(b, endpoint);
    expect(await t.admin('select user_id from push_subscriptions')).toEqual([{ user_id: b }]);
    for (const url of [
      'https://exemple.com/push',
      'http://fcm.googleapis.com/x',
      'https://fcm.googleapis.com.exemple.com/x',
      'https://exemple.com/?https://fcm.googleapis.com/',
    ]) {
      await expect(save(b, url)).rejects.toThrow(/check constraint/);
    }
  });

  it('les clés et la file d’attente sont hors de portée des utilisateurs', async () => {
    await subscribe(b);
    for (const sql of [
      'select push_config_get()',
      'select * from claim_notifications()',
      `select * from subscriptions_of('${b}')`,
      'select * from push_subscriptions',
      'select * from private.push_config',
      'select private.dispatch_notifications()',
    ]) {
      await expect(t.as(a, sql), sql).rejects.toThrow(/permission denied/);
    }
    expect(await t.as(a, 'select * from notification_preferences')).toEqual([]);
  });

  it('envoie un essai à ses propres appareils', async () => {
    const phone = await subscribe(a);
    await subscribe(b);
    expect((await asUser(a, 'test')).body).toEqual({ sent: 1 });
    expect(received()).toEqual([{ endpoint: phone, ...buildMessage('test') }]);
  });
});
