'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  Flag,
  Link2,
  Loader2,
  Mail,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { fetchMemberByUsername, mockLinkSteam, reportTarget } from '@/src/api/client';
import { formatRoDate, formatRoRelative } from '@/src/lib/time';
import { useAppStore } from '@/src/store/useAppStore';
import { EmptyState, ErrorRetryState, SkeletonCard } from '@/src/components/ui/CommonUI';

type ProfileTab = 'forum' | 'stats' | 'badges' | 'servers';

export default function MemberProfilePage() {
  const params = useParams<{ username: string }>();
  const username = params.username;
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useAppStore((s) => s.session);

  const [tab, setTab] = useState<ProfileTab>('stats');
  const [following, setFollowing] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['member', username],
    queryFn: () => fetchMemberByUsername(username),
  });

  const steamMutation = useMutation({
    mutationFn: () => mockLinkSteam(username),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['member', username] });
      toast.success('Contul Steam a fost conectat (pas OAuth simulat).');
    },
  });

  if (isLoading) return <div className="max-w-5xl mx-auto px-4 py-8"><SkeletonCard rows={6} /></div>;
  if (isError) return <div className="max-w-5xl mx-auto px-4 py-8"><ErrorRetryState onRetry={() => refetch()} /></div>;
  if (!data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <EmptyState title="Membrul nu a fost găsit" action={<Link href="/membri" className="cs-btn-primary px-4 py-2 text-xs">Înapoi la membri</Link>} />
      </div>
    );
  }

  const { member, threads, servers } = data;
  const isSelf = session?.username === member.username;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Profile Cover & Identity Card (never exposes privateEmail, privateLastIp, privateSteamId) */}
      <div className="cs-card overflow-hidden">
        <div className="h-32 sm:h-40 relative" style={{ background: member.coverGradient }}>
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        </div>
        <div className="p-5 sm:p-6 -mt-10 relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex items-end gap-4">
            <span
              className="w-20 h-20 rounded-full text-2xl font-bold text-white flex items-center justify-center uppercase border-4 border-[var(--bg-surface)] shrink-0"
              style={{ backgroundColor: member.avatarColor }}
            >
              {member.username.slice(0, 2)}
            </span>
            <div className="space-y-0.5 pb-1">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
                {member.displayName}
              </h1>
              <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                <span className="font-mono">@{member.username}</span>
                <span>·</span>
                <span className="text-[var(--accent)] font-medium">{member.rankTitle}</span>
                <span>·</span>
                <span>Reputație {member.reputation}</span>
                <span>·</span>
                <span>Membru din {formatRoDate(member.joinedAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSelf ? (
              <button
                type="button"
                disabled={steamMutation.isPending || member.steamLinked}
                onClick={() => steamMutation.mutate()}
                className="cs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs disabled:opacity-60"
              >
                {steamMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : member.steamLinked ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
                {member.steamLinked ? `Steam conectat (${member.steamProfileName})` : 'Conectează Steam (Mock OAuth)'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFollowing((v) => !v);
                    toast.success(following ? `Nu mai urmărești ${member.username}.` : `Urmărești acum pe ${member.username}.`);
                  }}
                  className="cs-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {following ? 'Urmărit' : 'Urmărește'}
                </button>
                <button
                  type="button"
                  onClick={() => router.push('/mesaje')}
                  className="cs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs"
                >
                  <Mail className="w-3.5 h-3.5" />
                  Mesaj
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await reportTarget({
                      targetType: 'member',
                      targetId: member.id,
                      targetLabel: member.username,
                      reporterUsername: session?.username ?? 'vizitator',
                      reason: 'Raport profil membru',
                      excerpt: member.bio,
                    });
                    toast.success('Profil raportat echipei de moderare.');
                  }}
                  className="cs-btn-secondary inline-flex items-center gap-1 px-2.5 py-2 text-xs text-[var(--danger)]"
                  aria-label="Raportează membrul"
                >
                  <Flag className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
        <div className="px-6 pb-5 text-sm text-[var(--text-secondary)]">{member.bio}</div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-[var(--border-subtle)]">
        {(
          [
            ['stats', 'Statistici CS'],
            ['forum', `Activitate forum (${threads.length})`],
            ['badges', `Insigne (${member.badges.length})`],
            ['servers', `Servere asociate (${servers.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 py-2.5 text-xs font-medium whitespace-nowrap border-b-2 ${
              tab === id
                ? 'border-[var(--accent)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'stats' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="cs-card p-5">
            <div className="text-xs text-[var(--text-muted)]">Raport K/D</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-1">{member.stats.kd.toFixed(2)}</div>
          </div>
          <div className="cs-card p-5">
            <div className="text-xs text-[var(--text-muted)]">Procent Headshot</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-1">{member.stats.headshotPct}%</div>
          </div>
          <div className="cs-card p-5">
            <div className="text-xs text-[var(--text-muted)]">Ore jucate</div>
            <div className="text-2xl font-mono font-bold tabular-nums mt-1">{member.stats.hoursPlayed.toLocaleString('ro-RO')} h</div>
          </div>
          <div className="cs-card p-5">
            <div className="text-xs text-[var(--text-muted)]">Hartă favorită</div>
            <div className="text-2xl font-mono font-bold mt-1">{member.stats.favoriteMap}</div>
          </div>
        </div>
      )}

      {tab === 'forum' && (
        <div className="cs-card divide-y divide-[var(--border-subtle)]">
          {threads.length === 0 ? (
            <p className="p-6 text-xs text-[var(--text-muted)]">Acest membru nu a deschis încă subiecte pe forum.</p>
          ) : (
            threads.map((t) => (
              <Link key={t.id} href={`/forum/subiect/${t.id}`} className="block p-4 hover:bg-[var(--bg-elevated)]/40">
                <div className="text-sm font-semibold text-[var(--text-primary)]">{t.title}</div>
                <div className="text-xs text-[var(--text-muted)] mt-1">
                  {t.replyCount} răspunsuri · {formatRoRelative(t.lastReplyAt)}
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {tab === 'badges' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {member.badges.map((b) => (
            <div key={b} className="cs-card p-4 flex items-center gap-3">
              <Award className="w-5 h-5 text-[var(--accent)] shrink-0" />
              <span className="text-sm font-medium">{b}</span>
            </div>
          ))}
        </div>
      )}

      {tab === 'servers' && (
        <div className="cs-card divide-y divide-[var(--border-subtle)]">
          {servers.length === 0 ? (
            <p className="p-6 text-xs text-[var(--text-muted)]">Niciun server asociat public.</p>
          ) : (
            servers.map((s) => (
              <Link key={s.id} href={`/servere/${s.id}`} className="block p-4 hover:bg-[var(--bg-elevated)]/40">
                <div className="text-sm font-semibold">{s.name}</div>
                <div className="text-xs font-mono text-[var(--text-muted)]">
                  {s.ip}:{s.port} · {s.playersOnline}/{s.maxPlayers} · {s.currentMap}
                </div>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
