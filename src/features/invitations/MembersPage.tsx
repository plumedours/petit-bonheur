import { Copy, Share2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { Notice } from '@/components/ui/Notice';
import { QueryFallback } from '@/components/ui/QueryFallback';
import { TextField } from '@/components/ui/TextField';
import { useSession } from '@/features/auth/authContext';
import { JarGate } from '@/features/jars/JarGate';
import type { Jar } from '@/features/jars/useJars';
import { errorKey } from '@/lib/errors';
import { formatDateTime } from '@/utils/dates';
import { QrCode } from './QrCode';
import {
  useCreateInvitation,
  useInvitations,
  useMembers,
  useRemoveMember,
  useRevokeInvitation,
} from './useMembers';

export function MembersPage() {
  const { id } = useParams();
  return <JarGate id={id}>{(jar) => <Members jar={jar} />}</JarGate>;
}

function Members({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const userId = useSession().user.id;
  const isOwner = jar.owner_id === userId;
  const members = useMembers(jar.id);
  const remove = useRemoveMember(
    jar.id,
    userId,
    () => void navigate('/accueil', { replace: true }),
  );

  return (
    <Screen title={t('members.title')} backTo={`/bocaux/${jar.id}`}>
      {!members.data ? (
        <QueryFallback query={members} />
      ) : (
        <ul className="divide-y divide-bordure">
          {members.data.map((member) => {
            const name = member.profiles?.display_name ?? t('members.former');
            return (
              <li key={member.user_id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <span
                  aria-hidden
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-sauge-fort font-semibold text-sur-sauge"
                >
                  {Array.from(name)[0]?.toLocaleUpperCase('fr')}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold wrap-anywhere">
                    {name}
                    {member.user_id === userId && ` (${t('members.you')})`}
                  </span>
                  {member.role === 'owner' && (
                    <span className="block text-sm text-doux">{t('members.owner')}</span>
                  )}
                </span>
                {isOwner && member.user_id !== userId && (
                  <ConfirmButton
                    compact
                    question={t('members.removeConfirm', { name })}
                    confirmLabel={t('members.remove')}
                    pending={remove.isPending}
                    onConfirm={() => remove.mutate(member.user_id)}
                  >
                    {t('members.remove')}
                  </ConfirmButton>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {remove.error && <Notice tone="error">{t(errorKey(remove.error))}</Notice>}

      {isOwner ? (
        <Invite jar={jar} />
      ) : (
        <div className="mt-8">
          <ConfirmButton
            question={t('members.leaveConfirm')}
            confirmLabel={t('members.leaveYes')}
            pending={remove.isPending}
            onConfirm={() => remove.mutate(userId)}
          >
            {t('members.leave')}
          </ConfirmButton>
        </div>
      )}
    </Screen>
  );
}

function Invite({ jar }: { jar: Jar }) {
  const { t } = useTranslation();
  const invitations = useInvitations(jar.id, true);
  const create = useCreateInvitation(jar.id);
  const revoke = useRevokeInvitation(jar.id);
  const created = create.data;

  return (
    <>
      <section className="mt-9">
        <h2 className="font-titre text-xl font-semibold">{t('members.invite')}</h2>
        <p className="mt-1.5">{t('members.inviteHint')}</p>
        <p className="mt-1.5 text-sm text-doux">{t('members.validity')}</p>
        <div className="mt-4 grid gap-4">
          {created && <InvitationLink link={created.link} jarName={jar.name} />}
          {create.error && <Notice tone="error">{t(errorKey(create.error))}</Notice>}
          {!created && (
            <Button onClick={() => create.mutate()} disabled={create.isPending}>
              {t('members.createLink')}
            </Button>
          )}
        </div>
      </section>

      {invitations.data && invitations.data.length > 0 && (
        <section className="mt-9">
          <h2 className="font-titre text-xl font-semibold">{t('members.active')}</h2>
          <ul className="divide-y divide-bordure">
            {invitations.data.map((invitation) => (
              <li
                key={invitation.id}
                className="flex flex-wrap items-center justify-between gap-x-3 py-2"
              >
                <span className="min-w-0 flex-1 text-sm">
                  {t('members.invitation', {
                    date: formatDateTime(invitation.expires_at, jar.timezone),
                    used: invitation.use_count,
                    max: invitation.max_uses,
                  })}
                </span>
                <ConfirmButton
                  compact
                  question={t('members.revokeConfirm')}
                  confirmLabel={t('members.revoke')}
                  pending={revoke.isPending}
                  onConfirm={() =>
                    revoke.mutate(invitation.id, {
                      // Ne pas laisser à l'écran un lien qui vient d'être révoqué.
                      onSuccess: () => created?.id === invitation.id && create.reset(),
                    })
                  }
                >
                  {t('members.revoke')}
                </ConfirmButton>
              </li>
            ))}
          </ul>
          {revoke.error && <Notice tone="error">{t(errorKey(revoke.error))}</Notice>}
        </section>
      )}
    </>
  );
}

function InvitationLink({ link, jarName }: { link: string; jarName: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState<boolean | null>(null);
  const isLocal = ['localhost', '127.0.0.1'].includes(new URL(link).hostname);
  const canShare = typeof navigator.share === 'function';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    try {
      await navigator.share({
        title: t('app.name'),
        text: t('members.shareText', { name: jarName }),
        url: link,
      });
    } catch {
      // Partage annulé : rien à signaler.
    }
  };

  return (
    <div className="grid gap-4">
      {isLocal && <Notice tone="error">{t('members.localWarning')}</Notice>}
      <QrCode value={link} label={t('members.qr')} />
      <TextField
        label={t('members.link')}
        hint={t('members.linkReady')}
        value={link}
        readOnly
        onFocus={(event) => event.target.select()}
      />
      {canShare && (
        <Button onClick={() => void share()}>
          <Share2 aria-hidden className="size-5" />
          {t('members.share')}
        </Button>
      )}
      <Button variant={canShare ? 'secondary' : 'primary'} onClick={() => void copy()}>
        <Copy aria-hidden className="size-5" />
        {t('members.copy')}
      </Button>
      {copied !== null && (
        <Notice tone={copied ? 'success' : 'error'}>
          {t(copied ? 'members.copied' : 'members.copyFailed')}
        </Notice>
      )}
    </div>
  );
}
