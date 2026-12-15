/**
 * Web Push sans dépendance, avec les API standard du Web (Deno, Node et navigateurs).
 * Chiffrement : RFC 8291 et RFC 8188. Identification du serveur (VAPID) : RFC 8292.
 * Google, Apple et Mozilla transportent le message sans pouvoir le lire.
 */
export type Subscription = { endpoint: string; p256dh: string; auth: string };
export type VapidKeys = { publicKey: string; privateJwk: JsonWebKey };
type Bytes = Uint8Array<ArrayBuffer>;

const encoder = new TextEncoder();
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };

export const toBase64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');

export const fromBase64Url = (text: string): Bytes =>
  Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (char) =>
    char.charCodeAt(0),
  );

const concat = (...parts: Uint8Array[]): Bytes => {
  const result = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
};

async function hkdf(salt: Bytes, secret: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const params = { name: 'HKDF', hash: 'SHA-256', salt, info };
  return new Uint8Array(await crypto.subtle.deriveBits(params, key, length * 8));
}

/** Clés éphémères et sel ne sont fournis que par les tests, pour comparer au résultat officiel. */
export async function encrypt(
  message: string,
  subscription: Pick<Subscription, 'p256dh' | 'auth'>,
  fixed?: { keys: CryptoKeyPair; salt: Bytes },
): Promise<Bytes> {
  const receiver = fromBase64Url(subscription.p256dh);
  const receiverKey = await crypto.subtle.importKey('raw', receiver, CURVE, false, []);
  const keys =
    fixed?.keys ??
    ((await crypto.subtle.generateKey(CURVE, true, ['deriveBits'])) as CryptoKeyPair);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const sender = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey));
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: receiverKey }, keys.privateKey, 256),
  );
  const secret = await hkdf(
    fromBase64Url(subscription.auth),
    shared,
    concat(encoder.encode('WebPush: info\0'), receiver, sender),
    32,
  );
  const contentKey = await hkdf(salt, secret, encoder.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, secret, encoder.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  // L'octet 2 marque la fin de l'unique bloc.
  const plain = concat(encoder.encode(message), Uint8Array.of(2));
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain),
  );
  // En-tête : sel, taille de bloc (4096), longueur puis valeur de la clé publique éphémère.
  return concat(salt, Uint8Array.of(0, 0, 16, 0, sender.length), sender, encrypted);
}

export async function generateVapidKeys(): Promise<VapidKeys> {
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' };
  const keys = (await crypto.subtle.generateKey(algorithm, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  return {
    publicKey: toBase64Url(new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey))),
    privateJwk: await crypto.subtle.exportKey('jwk', keys.privateKey),
  };
}

export async function vapidHeader(
  endpoint: string,
  keys: VapidKeys,
  subject: string,
  now = Date.now(),
): Promise<string> {
  const algorithm = { name: 'ECDSA', namedCurve: 'P-256' };
  const key = await crypto.subtle.importKey('jwk', keys.privateJwk, algorithm, false, ['sign']);
  const part = (value: object) => toBase64Url(encoder.encode(JSON.stringify(value)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 3600,
    sub: subject,
  })}`;
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    encoder.encode(unsigned),
  );
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${keys.publicKey}`;
}

/** « dead » : l'abonnement n'existe plus (application désinstallée, autorisation retirée). */
export async function sendPush(
  subscription: Subscription,
  message: string,
  keys: VapidKeys,
  subject: string,
  fetcher: typeof fetch,
): Promise<'sent' | 'dead' | 'failed'> {
  try {
    const response = await fetcher(subscription.endpoint, {
      method: 'POST',
      headers: {
        Authorization: await vapidHeader(subscription.endpoint, keys, subject),
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        // Gardé un jour si le téléphone est éteint.
        TTL: '86400',
        Urgency: 'normal',
      },
      body: await encrypt(message, subscription),
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok) return 'sent';
    return response.status === 404 || response.status === 410 ? 'dead' : 'failed';
  } catch {
    return 'failed';
  }
}
