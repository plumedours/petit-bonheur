import { generateVapidKeys, sendPush, type Subscription, type VapidKeys } from './webpush.ts';

export type Environment = { projectUrl: string; secretKey: string; fetcher: typeof fetch };
type Config = VapidKeys & { cronSecret: string };
type Kind = 'weekly' | 'opening' | 'deposit' | 'test';
type Row = Subscription & { subscription_id: string };
type Claimed = Row & { notification_id: string; kind: Kind; jar_id: string; jar_name: string };

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
// Adresse de contact exigée par le protocole, transmise aux services push.
const SUBJECT = 'https://plumedours.github.io/petit-bonheur/';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });

/** Jamais de contenu ni d'auteur : seulement le nom du bocal. */
export function buildMessage(kind: Kind, jarName = '', jarId = '') {
  const jar = `#/bocaux/${jarId}`;
  switch (kind) {
    case 'weekly':
      return {
        title: 'Un petit bonheur cette semaine ?',
        body: `« ${jarName} » attend ton prochain petit mot.`,
        hash: `${jar}/deposer`,
        tag: `rappel-${jarId}`,
      };
    case 'opening':
      return {
        title: 'C’est le grand jour !',
        body: `« ${jarName} » peut s’ouvrir.`,
        hash: `${jar}/ouvrir`,
        tag: `ouverture-${jarId}`,
      };
    case 'deposit':
      return {
        title: 'Un nouveau petit bonheur',
        body: `Quelque chose vient de tomber dans « ${jarName} ».`,
        hash: jar,
        tag: `depot-${jarId}`,
      };
    case 'test':
      return {
        title: 'Les notifications fonctionnent',
        body: 'Petit Bonheur pourra te faire signe ici.',
        hash: '#/reglages/notifications',
        tag: 'essai',
      };
  }
}

export function createHandler({ projectUrl, secretKey, fetcher }: Environment) {
  async function rpc<T>(name: string, args: object = {}): Promise<T> {
    const response = await fetcher(`${projectUrl}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: {
        apikey: secretKey,
        'Content-Type': 'application/json',
        // Les anciennes clés sont des jetons et s'envoient aussi ici ; les nouvelles, non.
        ...(secretKey.startsWith('sb_') ? {} : { Authorization: `Bearer ${secretKey}` }),
      },
      body: JSON.stringify(args),
    });
    if (!response.ok) throw new Error(`${name} : ${response.status}`);
    const text = await response.text();
    return (text ? JSON.parse(text) : null) as T;
  }

  async function config(): Promise<Config> {
    const existing = await rpc<Config | null>('push_config_get');
    if (existing) return existing;
    const keys = await generateVapidKeys();
    return rpc<Config>('push_config_init', {
      p_project_url: projectUrl,
      p_public_key: keys.publicKey,
      p_private_jwk: keys.privateJwk,
    });
  }

  /** Demande à Supabase Auth à qui appartient la session. */
  async function currentUser(request: Request): Promise<string | null> {
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return null;
    const response = await fetcher(`${projectUrl}/auth/v1/user`, {
      headers: { apikey: secretKey, Authorization: authorization },
    });
    if (!response.ok) return null;
    const user = (await response.json()) as { id?: string };
    return user.id ?? null;
  }

  async function dispatch(keys: VapidKeys) {
    const rows = await rpc<Claimed[]>('claim_notifications');
    const results = await Promise.all(
      rows.map(async (row) => ({
        row,
        status: await sendPush(
          row,
          JSON.stringify(buildMessage(row.kind, row.jar_name, row.jar_id)),
          keys,
          SUBJECT,
          fetcher,
        ),
      })),
    );
    const ids = (status: string, pick: (row: Claimed) => string) => [
      ...new Set(results.filter((r) => r.status === status).map((r) => pick(r.row))),
    ];
    // Un envoi en échec passager reste dans la file et sera retenté.
    await rpc('finish_notifications', {
      p_sent: ids('sent', (row) => row.notification_id),
      p_dead_subscriptions: ids('dead', (row) => row.subscription_id),
    });
    return { sent: results.filter((r) => r.status === 'sent').length, total: rows.length };
  }

  return async (request: Request): Promise<Response> => {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
    try {
      const cronSecret = request.headers.get('x-cron-secret');
      if (cronSecret !== null) {
        const keys = await rpc<Config | null>('push_config_get');
        if (!keys || cronSecret !== keys.cronSecret) return json({ error: 'forbidden' }, 403);
        return json(await dispatch(keys));
      }

      const userId = await currentUser(request);
      if (!userId) return json({ error: 'not_authenticated' }, 401);
      const { action } = (await request.json().catch(() => ({}))) as { action?: string };
      const keys = await config();
      if (action === 'setup') return json({ publicKey: keys.publicKey });
      if (action === 'test') {
        const rows = await rpc<Row[]>('subscriptions_of', { p_user: userId });
        const message = JSON.stringify(buildMessage('test'));
        const statuses = await Promise.all(
          rows.map((row) => sendPush(row, message, keys, SUBJECT, fetcher)),
        );
        const dead = rows.filter((_, i) => statuses[i] === 'dead').map((r) => r.subscription_id);
        if (dead.length > 0) {
          await rpc('finish_notifications', { p_sent: [], p_dead_subscriptions: dead });
        }
        return json({ sent: statuses.filter((status) => status === 'sent').length });
      }
      return json({ error: 'unknown_action' }, 400);
    } catch (error) {
      // Le journal de Supabase garde la cause ; l'appelant n'apprend rien d'interne.
      console.error(error instanceof Error ? error.message : 'Erreur inconnue');
      return json({ error: 'unavailable' }, 500);
    }
  };
}
