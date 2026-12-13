'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  ExternalLink,
  Flag,
  Plus,
  Search,
  Star,
  ThumbsUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { fetchServers, reportTarget, upvoteCommunityServer } from '@/src/api/client';
import { MAP_GRADIENTS } from '@/src/data/seed';
import { ro } from '@/src/i18n/ro';
import { useAppStore } from '@/src/store/useAppStore';
import type { GameType, ServerEntry, ServerRegion } from '@/src/types/domain';
import { EmptyState, ErrorRetryState, SkeletonList, StatusText } from '@/src/components/ui/CommonUI';

const TAG_FILTERS = ['all', 'public', '24/7', 'deathmatch', 'surf', 'zombie', 'aim', 'voce'];

export default function ServersDirectoryPage() {
  const queryClient = useQueryClient();
  const session = useAppStore((s) => s.session);
  const favoriteIds = useAppStore((s) => s.favoriteServerIds);
  const toggleFavorite = useAppStore((s) => s.toggleFavoriteServer);
  const upvotedIds = useAppStore((s) => s.upvotedServerIds);
  const markUpvoted = useAppStore((s) => s.markUpvotedServer);

  const [search, setSearch] = useState('');
  const [game, setGame] = useState<'all' | GameType>('all');
  const [region, setRegion] = useState<'all' | ServerRegion>('all');
  const [tag, setTag] = useState('all');
  const [onlyFreeSlots, setOnlyFreeSlots] = useState(false);
  const [hideInactive, setHideInactive] = useState(true);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<'players' | 'ping' | 'name' | 'votes' | 'newest'>('players');
  const [reportingServer, setReportingServer] = useState<ServerEntry | null>(null);
  const [reportReason, setReportReason] = useState('');

  const { data: servers = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['servers'],
    queryFn: () => fetchServers(false),
    refetchInterval: 5000,
  });

  const upvoteMutation = useMutation({
    mutationFn: (id: string) => upvoteCommunityServer(id),
    onSuccess: (updated) => {
      markUpvoted(updated.id);
      queryClient.setQueryData<ServerEntry[]>(['servers'], (old) =>
        old?.map((s) => (s.id === updated.id ? updated : s))
      );
      toast.success(`Vot înregistrat pentru ${updated.name}.`);
    },
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      reportTarget({
        targetType: 'server',
        targetId: reportingServer!.id,
        targetLabel: reportingServer!.name,
        reporterUsername: session?.username ?? 'vizitator',
        reason: reportReason.trim() || 'Raport server din director',
        excerpt: `${reportingServer!.ip}:${reportingServer!.port} (${reportingServer!.currentMap})`,
      }),
    onSuccess: () => {
      toast.success('Raportul a fost trimis echipei de moderare.');
      setReportingServer(null);
      setReportReason('');
      refetch();
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return servers
      .filter((s) => {
        if (hideInactive && s.status === 'inactive') return false;
        if (game !== 'all' && s.game !== game) return false;
        if (region !== 'all' && s.region !== region) return false;
        if (tag !== 'all' && !s.tags.includes(tag)) return false;
        if (onlyFreeSlots && s.playersOnline >= s.maxPlayers) return false;
        if (onlyFavorites && !favoriteIds.includes(s.id)) return false;
        if (q && !`${s.name} ${s.currentMap} ${s.mode} ${s.ip} ${s.tags.join(' ')}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'players') return b.playersOnline - a.playersOnline;
        if (sortBy === 'ping') return a.ping - b.ping;
        if (sortBy === 'name') return a.name.localeCompare(b.name, 'ro');
        if (sortBy === 'votes') return b.votes - a.votes;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [servers, hideInactive, game, region, tag, onlyFreeSlots, onlyFavorites, favoriteIds, search, sortBy]);

  const copyConnect = (srv: ServerEntry) => {
    const text = srv.game === 'ts3' ? `ts3server://${srv.ip}?port=${srv.port}` : `connect ${srv.ip}:${srv.port}`;
    navigator.clipboard?.writeText(text);
    toast.success(`${ro.servers.copied}: ${text}`);
  };

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" aria-hidden="true" />
            <span>Monitorizare live · reîmprospătare automată la 5s</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold">{ro.servers.title}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{ro.servers.subtitle}</p>
        </div>

        <Link
          href="/servere/adauga"
          className="cs-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          {ro.servers.addServer}
        </Link>
      </div>

      {/* Filters Toolbar */}
      <div className="cs-card p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Caută după nume, hartă, IP sau mod…"
              className="cs-input w-full pl-9 pr-3 py-2 text-sm"
            />
          </div>

          <div className="md:col-span-3 flex items-center gap-1 p-1 rounded-[var(--radius-btn)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
            {(
              [
                ['all', 'Toate'],
                ['cs16', 'CS 1.6'],
                ['cs2', 'CS2'],
                ['ts3', 'TS3'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setGame(val)}
                className={`flex-1 py-1.5 rounded-[var(--radius-btn)] transition-colors whitespace-nowrap ${
                  game === val ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold' : 'text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrează după regiune"
            value={region}
            onChange={(e) => setRegion(e.target.value as 'all' | ServerRegion)}
            className="md:col-span-2 cs-input px-3 py-2 text-sm"
          >
            <option value="all">Toate regiunile</option>
            <option value="București">București</option>
            <option value="Cluj-Napoca">Cluj-Napoca</option>
            <option value="Frankfurt">Frankfurt</option>
          </select>

          <select
            aria-label="Sortează serverele"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="md:col-span-3 cs-input px-3 py-2 text-sm"
          >
            <option value="players">Sortare: Jucători online</option>
            <option value="ping">Sortare: Ping cel mai mic</option>
            <option value="votes">Sortare: Cele mai votate</option>
            <option value="name">Sortare: Alfabetic</option>
            <option value="newest">Sortare: Cele mai noi</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[var(--border-subtle)]">
          <div className="flex flex-wrap items-center gap-1.5">
            {TAG_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTag(t)}
                className={`px-2.5 py-1 text-xs rounded-[var(--radius-btn)] border transition-colors ${
                  tag === t
                    ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                }`}
              >
                {t === 'all' ? 'Toate etichetele' : t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFreeSlots}
                onChange={(e) => setOnlyFreeSlots(e.target.checked)}
              />
              <span>Locuri libere</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFavorites}
                onChange={(e) => setOnlyFavorites(e.target.checked)}
              />
              <span>Doar favorite ({favoriteIds.length})</span>
            </label>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={hideInactive}
                onChange={(e) => setHideInactive(e.target.checked)}
              />
              <span>{ro.servers.hideInactive}</span>
            </label>
          </div>
        </div>
      </div>

      {/* Results List */}
      {isError ? (
        <ErrorRetryState onRetry={() => refetch()} />
      ) : isLoading ? (
        <SkeletonList count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={ro.servers.noResults}
          description="Modifică filtrele sau adaugă propriul tău server în director."
        />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((srv) => {
            const isFav = favoriteIds.includes(srv.id);
            const hasUpvoted = upvotedIds.includes(srv.id);
            const fillPct = Math.round((srv.playersOnline / Math.max(1, srv.maxPlayers)) * 100);
            return (
              <article key={srv.id} className="cs-card p-4">
                <div className="server-card-layout flex flex-col gap-3">
                  {/* Map Gradient Thumbnail */}
                  <Link
                    href={`/servere/${srv.id}`}
                    className="relative h-28 sm:h-full min-h-[104px] rounded-[var(--radius-btn)] overflow-hidden flex flex-col justify-between p-3 text-white"
                    style={{ background: MAP_GRADIENTS[srv.currentMap] ?? MAP_GRADIENTS.de_dust2 }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="bg-black/45 px-1.5 py-0.5 rounded-xs uppercase">{srv.game}</span>
                      <span className="bg-black/45 px-1.5 py-0.5 rounded-xs" title="România">RO</span>
                    </div>
                    <div>
                      <div className="text-xs font-mono font-semibold truncate">{srv.currentMap}</div>
                      <div className="text-[11px] text-white/80 truncate">{srv.mode}</div>
                    </div>
                  </Link>

                  {/* Card Details */}
                  <div className="flex flex-col justify-between gap-3 min-w-0">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/servere/${srv.id}`}
                            className="font-semibold text-sm sm:text-base text-[var(--text-primary)] hover:text-[var(--accent)] truncate block"
                          >
                            {srv.name}
                          </Link>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)]">
                            <StatusText status={srv.status} live />
                            <span>·</span>
                            <span className="font-mono">{srv.ip}:{srv.port}</span>
                            <span>·</span>
                            <span>{srv.region}</span>
                            {srv.source === 'community' && (
                              <>
                                <span>·</span>
                                <span className="text-[var(--accent)] font-medium">
                                  {ro.servers.communityBadge} ({srv.ownerUsername})
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleFavorite(srv.id)}
                          aria-label={isFav ? 'Elimină de la favorite' : 'Adaugă la favorite'}
                          className="p-1.5 rounded hover:bg-[var(--bg-elevated)] shrink-0"
                        >
                          <Star
                            className={`w-4 h-4 ${
                              isFav ? 'fill-[var(--accent)] text-[var(--accent)]' : 'text-[var(--text-muted)]'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Players bar & Ping */}
                      <div className="grid grid-cols-12 items-center gap-3 pt-1">
                        <div className="col-span-8 space-y-1">
                          <div className="flex justify-between text-xs font-mono tabular-nums">
                            <span className="text-[var(--text-primary)] font-semibold">
                              {srv.playersOnline}/{srv.maxPlayers} {srv.game === 'ts3' ? 'clienți' : 'jucători'}
                            </span>
                            <span className="text-[var(--text-muted)]">{fillPct}%</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                            <div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${fillPct}%` }} />
                          </div>
                        </div>
                        <div className="col-span-4 text-right font-mono text-xs tabular-nums">
                          <span className="text-[var(--text-primary)] font-semibold">{srv.ping} ms</span>
                          <span className="block text-[11px] text-[var(--text-muted)]">{srv.votes} voturi</span>
                        </div>
                      </div>

                      <div className="text-xs text-[var(--text-muted)] truncate">
                        {srv.tags.join(' · ')}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => copyConnect(srv)}
                          className="cs-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          {srv.game === 'ts3' ? ro.servers.ts3Invite : ro.servers.connect}
                        </button>
                        {srv.game !== 'ts3' ? (
                          <a
                            href={`steam://connect/${srv.ip}:${srv.port}`}
                            className="cs-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs whitespace-nowrap"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Steam
                          </a>
                        ) : (
                          <a
                            href={`ts3server://${srv.ip}?port=${srv.port}`}
                            className="cs-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs whitespace-nowrap"
                          >
                            <ExternalLink className="w-3 h-3" />
                            TS3
                          </a>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {srv.source === 'community' && (
                          <button
                            type="button"
                            disabled={hasUpvoted || upvoteMutation.isPending}
                            onClick={() => {
                              if (!session) {
                                toast.error('Autentifică-te pentru a vota serverele comunității.');
                                return;
                              }
                              upvoteMutation.mutate(srv.id);
                            }}
                            className="cs-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs disabled:opacity-50"
                          >
                            <ThumbsUp className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span className="tabular-nums">{srv.votes}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setReportingServer(srv)}
                          aria-label={`Raportează ${srv.name}`}
                          className="p-1.5 text-[var(--text-muted)] hover:text-[var(--danger)]"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Report Modal */}
      {reportingServer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="cs-card w-full max-w-md p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Raportează serverul</h2>
            <p className="text-xs text-[var(--text-muted)]">{reportingServer.name}</p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="Descrie problema (ex: boți falși, redirect, conținut interzis)…"
              className="cs-input w-full p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportingServer(null)}
                className="cs-btn-secondary px-4 py-2 text-xs"
              >
                {ro.common.cancel}
              </button>
              <button
                type="button"
                disabled={reportMutation.isPending}
                onClick={() => reportMutation.mutate()}
                className="cs-btn-primary px-4 py-2 text-xs"
              >
                Trimite raportul
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
