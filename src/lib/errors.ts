const KEYS: Record<string, string> = {
  invalid_credentials: 'errors.credentials',
  over_request_rate_limit: 'errors.rateLimit',
  over_email_send_rate_limit: 'errors.rateLimit',
  weak_password: 'errors.weakPassword',
  same_password: 'errors.samePassword',
  session_not_found: 'errors.session',
  session_expired: 'errors.session',
  reauthentication_needed: 'errors.session',
  not_authenticated: 'errors.session',
  email_not_confirmed: 'errors.emailNotConfirmed',
  access_denied: 'errors.oauthCancelled',
  signup_disabled: 'errors.signupDisabled',
  bad_oauth_state: 'errors.oauthFailed',
  bad_oauth_callback: 'errors.oauthFailed',
  flow_state_expired: 'errors.oauthFailed',
  flow_state_not_found: 'errors.oauthFailed',
  bad_code_verifier: 'errors.oauthFailed',
  cleanup_pending: 'errors.cleanup',
  not_allowed: 'errors.notAllowed',
  opening_locked: 'errors.openingLocked',
  opening_in_past: 'errors.openingInPast',
  jar_already_due: 'errors.jarDue',
  jar_has_sealed_memories: 'errors.jarSealed',
  too_many_jars: 'errors.tooManyJars',
  too_many_invitations: 'errors.tooManyInvitations',
  invitation_invalid: 'errors.invitationInvalid',
  jar_full: 'errors.jarFull',
  creation_not_allowed: 'errors.creationNotAllowed',
  jar_closed: 'errors.jarClosed',
  jar_not_started: 'errors.jarNotStarted',
  storage_full: 'errors.storageFull',
  too_many_memories: 'errors.tooManyMemories',
  memory_empty: 'validation.memoryEmpty',
  memory_expired: 'errors.expired',
  invalid_date: 'errors.invalidDate',
  photos_missing: 'errors.photos',
  photos_invalid: 'errors.photos',
};

const text = (error: object, field: string): string => {
  const value = (error as Record<string, unknown>)[field];
  return typeof value === 'string' ? value : '';
};

/**
 * Traduit une erreur (Auth, base ou réseau) en clé de message.
 * Le message d'origine n'est jamais affiché : il est en anglais et peut contenir des détails internes.
 */
export function errorKey(error: unknown): string {
  if (typeof error !== 'object' || error === null) return 'errors.unknown';
  // Les fonctions SQL renvoient leur code dans « message », Auth dans « code ».
  const known = KEYS[text(error, 'code')] ?? KEYS[text(error, 'message')];
  if (known) return known;
  const isNetwork =
    ['AuthRetryableFetchError', 'StorageUnknownError'].includes(text(error, 'name')) ||
    /failed to fetch|load failed|networkerror/i.test(text(error, 'message'));
  return isNetwork ? 'errors.network' : 'errors.unknown';
}
