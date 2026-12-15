import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { useState } from 'react';
import { HashRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { LoadingScreen } from '@/components/layout/LoadingScreen';
import { OfflineBanner } from '@/components/layout/OfflineBanner';
import { NotFoundPage } from '@/components/layout/NotFoundPage';
import { useAuth } from '@/features/auth/authContext';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage';
import { PasswordPage } from '@/features/auth/PasswordPage';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { SignInPage } from '@/features/auth/SignInPage';
import { WelcomePage } from '@/features/auth/WelcomePage';
import { HomePage } from '@/features/home/HomePage';
import { ExportPage } from '@/features/export/ExportPage';
import { InstallPage } from '@/features/install/InstallPage';
import { UpdateBanner } from '@/features/install/UpdateBanner';
import { InvitationPage } from '@/features/invitations/InvitationPage';
import { MembersPage } from '@/features/invitations/MembersPage';
import { pendingInvitation } from '@/features/invitations/pendingInvitation';
import { EditJarPage } from '@/features/jars/EditJarPage';
import { JarPage } from '@/features/jars/JarPage';
import { JarsPage } from '@/features/jars/JarsPage';
import { NewJarPage } from '@/features/jars/NewJarPage';
import { DepositPage } from '@/features/memories/DepositPage';
import { MyDepositsPage } from '@/features/memories/MyDepositsPage';
import { NotificationsPage } from '@/features/notifications/NotificationsPage';
import { BrowsePage } from '@/features/opening/BrowsePage';
import { OpeningPage } from '@/features/opening/OpeningPage';
import { ReadingPage } from '@/features/opening/ReadingPage';
import { DeleteAccountPage } from '@/features/settings/DeleteAccountPage';
import { PrivacyPage } from '@/features/settings/PrivacyPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { BackToHome } from './BackToHome';

/** Écrans réservés aux personnes non connectées. */
function SignedOutOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <LoadingScreen />;
  if (status === 'signedOut') return <Outlet />;
  const invitation = pendingInvitation();
  return <Navigate to={invitation ? `/invitation/${invitation}` : '/accueil'} replace />;
}

// Cache en mémoire uniquement : les souvenirs ne doivent jamais être persistés sur l'appareil.
const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1 },
      // Sans réseau, échouer tout de suite plutôt que laisser croire à un envoi en cours.
      mutations: { networkMode: 'always' },
    },
  });

export function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <OfflineBanner />
          <AuthProvider>
            <HashRouter>
              <BackToHome>
                <UpdateBanner />
                <Routes>
                  <Route element={<SignedOutOnly />}>
                    <Route index element={<WelcomePage />} />
                    <Route path="connexion" element={<SignInPage />} />
                    <Route path="mot-de-passe-oublie" element={<ForgotPasswordPage />} />
                  </Route>
                  <Route element={<RequireAuth />}>
                    <Route path="accueil" element={<HomePage />} />
                    <Route path="bocaux" element={<JarsPage />} />
                    <Route path="bocaux/nouveau" element={<NewJarPage />} />
                    <Route path="bocaux/:id" element={<JarPage />} />
                    <Route path="bocaux/:id/deposer" element={<DepositPage />} />
                    <Route path="bocaux/:id/ouvrir" element={<OpeningPage />} />
                    <Route path="bocaux/:id/lire" element={<ReadingPage />} />
                    <Route path="bocaux/:id/souvenirs" element={<BrowsePage />} />
                    <Route path="bocaux/:id/exporter" element={<ExportPage />} />
                    <Route path="bocaux/:id/mes-depots" element={<MyDepositsPage />} />
                    <Route path="bocaux/:id/modifier" element={<EditJarPage />} />
                    <Route path="bocaux/:id/participants" element={<MembersPage />} />
                    <Route path="reglages" element={<SettingsPage />} />
                    <Route path="reglages/notifications" element={<NotificationsPage />} />
                    <Route path="reglages/supprimer-mon-compte" element={<DeleteAccountPage />} />
                  </Route>
                  <Route path="nouveau-mot-de-passe" element={<PasswordPage />} />
                  <Route path="invitation/:token" element={<InvitationPage />} />
                  <Route path="installer" element={<InstallPage />} />
                  <Route path="confidentialite" element={<PrivacyPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </BackToHome>
            </HashRouter>
          </AuthProvider>
        </MotionConfig>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
