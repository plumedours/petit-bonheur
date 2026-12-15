import { beforeEach, describe, expect, it } from 'vitest';
import { takeAuthRedirectError } from './authRedirect';

const take = (path: string) => {
  window.history.replaceState(null, '', path);
  return takeAuthRedirectError(window.location, window.history);
};

beforeEach(() => window.history.replaceState(null, '', '/'));

describe('takeAuthRedirectError', () => {
  it("lit l'erreur dans les paramètres et nettoie l'adresse", () => {
    expect(
      take('/app/?error=access_denied&error_description=x#error=access_denied&error_description=x'),
    ).toBe('access_denied');
    expect(window.location.href).toMatch(/\/app\/#?$/);
  });

  it('préfère le code précis', () =>
    expect(take('/?error=server_error&error_code=signup_disabled')).toBe('signup_disabled'));

  it('ne touche pas à une route ni à un code de connexion valide', () => {
    expect(take('/?code=abc#/reglages?error=x')).toBeNull();
    expect(window.location.search + window.location.hash).toBe('?code=abc#/reglages?error=x');
  });
});
