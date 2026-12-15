import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

type Listener = (event: string, session: unknown) => void;

const api = vi.hoisted(() => ({
  listener: null as Listener | null,
  initial: null as unknown,
  name: 'Alice',
  calls: [] as string[],
  auth: {
    signInWithOAuth: vi.fn(),
    signInWithPassword: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    signOut: vi.fn(),
  },
  remove: vi.fn(),
}));

vi.mock('@/lib/supabase', () => ({
  signInErrorKey: Promise.resolve(null),
  supabase: {
    auth: {
      ...api.auth,
      onAuthStateChange: (listener: Listener) => {
        api.listener = listener;
        queueMicrotask(() => listener('INITIAL_SESSION', api.initial));
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
    },
    from: () => {
      const result = async () => ({
        data: { id: 'a', display_name: api.name, can_create_jars: true },
        error: null,
      });
      const query = {
        select: () => query,
        eq: () => query,
        single: result,
        update: (values: { display_name: string }) => {
          api.name = values.display_name;
          return query;
        },
      };
      return query;
    },
    channel: () => {
      const channel = { on: () => channel, subscribe: () => channel };
      return channel;
    },
    removeChannel: () => {},
    rpc: (name: string) => {
      api.calls.push(name);
      const result = async () =>
        name === 'storage_usage'
          ? { data: null, error: { message: 'Failed to fetch' } }
          : { data: name === 'start_storage_cleanup' ? ['a/b/c.webp'] : null, error: null };
      return Object.assign(result(), { single: result });
    },
    storage: { from: () => ({ remove: api.remove }) },
  },
}));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, () => {}], updateServiceWorker: async () => {} }),
}));

const session = (provider = 'email') => ({
  user: { id: 'a', email: 'alice@example.com', identities: [{ provider }] },
});
const button = (name: string) => screen.findByRole('button', { name });

beforeEach(() => {
  localStorage.clear();
  window.location.hash = '';
  Object.assign(api, { initial: null, name: 'Alice', calls: [] });
  for (const fn of [...Object.values(api.auth), api.remove]) {
    fn.mockReset().mockResolvedValue({ data: {}, error: null });
  }
  api.auth.signOut.mockImplementation(async () => {
    api.listener?.('SIGNED_OUT', null);
    return { error: null };
  });
});

describe('sans connexion', () => {
  it("propose Google et renvoie vers l'application", async () => {
    render(<App />);
    expect(await screen.findByText('Les petits moments font les grands souvenirs.')).toBeVisible();
    await userEvent.click(await button('Continuer avec Google'));
    const request = api.auth.signInWithOAuth.mock.calls[0]?.[0];
    expect(request.provider).toBe('google');
    expect(request.options.redirectTo).not.toContain('#');
  });

  it('valide le formulaire, puis affiche une erreur en français', async () => {
    window.location.hash = '#/connexion';
    api.auth.signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials' } });
    render(<App />);
    await userEvent.click(await button('Se connecter'));
    expect(await screen.findByText('Saisis une adresse e-mail valide.')).toBeVisible();
    expect(api.auth.signInWithPassword).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText('Adresse e-mail'), 'alice@example.com');
    await userEvent.type(screen.getByLabelText('Mot de passe'), 'secret');
    await userEvent.click(await button('Se connecter'));
    expect(await screen.findByRole('alert')).toHaveTextContent('ne correspond pas');
  });

  it('protège les écrans privés', async () => {
    window.location.hash = '#/reglages';
    render(<App />);
    expect(await button('Continuer avec Google')).toBeVisible();
  });

  it('mémorise le thème et gère une adresse inconnue', async () => {
    const { unmount } = render(<App />);
    await userEvent.click(await button('Passer au thème sombre'));
    expect(localStorage.getItem('petit-bonheur:theme')).toBe('dark');
    unmount();
    window.location.hash = '#/nulle-part';
    render(<App />);
    expect(screen.getByRole('link', { name: "Revenir à l'accueil" })).toBeVisible();
  });
});

describe('avec connexion', () => {
  it('accueille par le nom, puis permet de le changer', async () => {
    api.initial = session();
    render(<App />);
    expect(await screen.findByText('Bonjour Alice')).toBeVisible();
    await userEvent.click(screen.getByRole('link', { name: 'Réglages' }));
    const field = await screen.findByLabelText('Nom affiché');
    await userEvent.clear(field);
    await userEvent.type(field, '  Alix ');
    await userEvent.click(await button('Enregistrer'));
    expect(await screen.findByText('Enregistré.')).toBeVisible();
    expect(api.name).toBe('Alix');
  });

  it('ne propose pas de mot de passe à un compte Google, et déconnecte', async () => {
    api.initial = session('google');
    window.location.hash = '#/reglages';
    render(<App />);
    const signOut = await button('Se déconnecter');
    expect(screen.queryByText('Changer de mot de passe')).not.toBeInTheDocument();
    await userEvent.click(signOut);
    expect(await button('Continuer avec Google')).toBeVisible();
  });

  it('change le mot de passe en exigeant l’actuel', async () => {
    api.initial = session();
    window.location.hash = '#/nouveau-mot-de-passe';
    render(<App />);
    await userEvent.type(await screen.findByLabelText('Mot de passe actuel'), 'ancien');
    await userEvent.type(screen.getByLabelText('Nouveau mot de passe'), 'un long mot de passe');
    await userEvent.type(screen.getByLabelText('Répète le nouveau mot de passe'), 'autre');
    await userEvent.click(await button('Enregistrer le mot de passe'));
    expect(await screen.findByText(/sont différents/)).toBeVisible();
    await userEvent.clear(screen.getByLabelText('Répète le nouveau mot de passe'));
    await userEvent.type(
      screen.getByLabelText('Répète le nouveau mot de passe'),
      'un long mot de passe',
    );
    await userEvent.click(await button('Enregistrer le mot de passe'));
    expect(await screen.findByText('Ton mot de passe est changé.')).toBeVisible();
    expect(api.auth.updateUser).toHaveBeenCalledWith({
      password: 'un long mot de passe',
      current_password: 'ancien',
    });
  });

  it('un lien de récupération mène au nouveau mot de passe, sans demander l’ancien', async () => {
    render(<App />);
    await button('Continuer avec Google');
    api.listener?.('PASSWORD_RECOVERY', session());
    expect(await screen.findByText('Choisir un nouveau mot de passe')).toBeVisible();
    expect(screen.queryByLabelText('Mot de passe actuel')).not.toBeInTheDocument();
  });

  it('supprime le compte après confirmation, photos avant le compte', async () => {
    api.initial = session();
    window.location.hash = '#/reglages/supprimer-mon-compte';
    render(<App />);
    const submit = await button('Supprimer définitivement');
    expect(submit).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.click(submit);
    await waitFor(() => expect(api.auth.signOut).toHaveBeenCalled());
    expect(api.calls).toEqual([
      'prepare_account_deletion',
      'start_storage_cleanup',
      'finish_storage_cleanup',
      'delete_account',
    ]);
    expect(api.remove).toHaveBeenCalledWith(['a/b/c.webp']);
  });
});
