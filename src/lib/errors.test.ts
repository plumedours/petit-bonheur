import { describe, expect, it } from 'vitest';
import i18n from './i18n';
import { errorKey } from './errors';

describe('errorKey', () => {
  it.each([
    [{ code: 'invalid_credentials' }, 'errors.credentials'],
    [{ code: 'P0001', message: 'cleanup_pending' }, 'errors.cleanup'],
    [new TypeError('Failed to fetch'), 'errors.network'],
    [{ message: 'TypeError: Load failed', code: '' }, 'errors.network'],
    [{ code: '42501', message: 'permission denied for table memories' }, 'errors.unknown'],
    [null, 'errors.unknown'],
  ])('traduit %o', (error, key) => {
    expect(errorKey(error)).toBe(key);
    expect(i18n.exists(key)).toBe(true);
  });
});
