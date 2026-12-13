'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  ChevronRight,
  Copy,
  HelpCircle,
  MessageSquare,
  Minus,
  Plus,
  Server,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { fetchForumIndex, fetchOverviewData } from '@/src/api/client';
import { MAP_GRADIENTS } from '@/src/data/seed';
import { ro } from '@/src/i18n/ro';
import { formatRoDate, formatRoRelative } from '@/src/lib/time';
import { CountUpNumber, ErrorRetryState, SkeletonCard } from '@/src/components/ui/CommonUI';
import { CommunityShoutbox } from '@/src/components/CommunityShoutbox';

export default function HomePage() {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggleSection = (key: string) =>
    setCollapsed((prev) => ({ ...prev, [key]: !prev[key] }));

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['overview'],
    queryFn: fetchOverviewData,
  });

  const { data: forumIndex } = useQuery({
    queryKey: ['forum-index'],
    queryFn: fetchForumIndex,
  });

  const copyConnect = (ip: string, port: number, game: string) => {
    const cmd = game === 'ts3' ? `${ip}:${port}` : `connect ${ip}:${port}`;
    navigator.clipboard?.writeText(cmd);
    toast.success(`${ro.servers.copied}: ${cmd}`);
  };

  const featuredForums = forumIndex?.forums.slice(0, 5) ?? [];
  const maxForumPosts = Math.max(1, ...featuredForums.map((f) => f.postCount));

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-3 pb-8 space-y-8">
      {/* Live Kill Feed Strip */}
      {data && data.killFeed.length > 0 && (
        <section
          aria-label="Flux live eliminări"
          className="cs-card overflow-hidden py-2.5 border-l-2 border-l-[var(--accent)]"
        >
          <div className="ticker-track gap-8 text-xs font-mono">
            {[...data.killFeed, ...data.killFeed].map((ev, i) => (
              <div key={`${ev.id}-${i}`} className="flex items-center gap-2 whitespace-nowrap text-[var(--text-secondary)]">
                <span className="text-[var(--text-muted)]">[{ev.serverName}]</span>
                <span className="font-semibold text-[var(--text-primary)]">{ev.killer}</span>
                <span className="text-[var(--accent)] font-semibold">
                  [{ev.weapon}{ev.headshot ? ' HS' : ''}]
                </span>
                <span>{ev.victim}</span>
                <span aria-hidden="true" className="text-white/20 ml-4">{'//'}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {isError ? (
        <ErrorRetryState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkeletonCard key={i} rows={3} />
          ))}
        </div>
      ) : (
        <>
          {/* ================================================================
              IPS / phpBB STYLE LIVE COMMUNITY SHOUTBOX / CHATBOX
              ================================================================ */}
          <CommunityShoutbox onlineCount={data.onlineMembers.length} />

          {/* ================================================================
              PANEL 01: TOP SERVERE LIVE (H2O phpBB Category Style)
              ================================================================ */}
          <section className="cs-card overflow-hidden" aria-label="Top servere live">
            <div className="h2o-cat-header flex items-stretch justify-between">
              <div className="flex items-center min-w-0">
                <div className="h2o-forum-id w-[56px] min-h-[54px] shrink-0 flex items-center justify-center">
                  01
                </div>
                <div className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                  <Link
                    href="/servere"
                    className="font-display text-lg font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                  >
                    Top Servere Live — CS 1.6 · CS2 · TeamSpeak 3
                  </Link>
                  <span className="hidden sm:inline text-xs text-[var(--text-muted)]">
                    Ordine live după jucători conectați
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 pr-3 shrink-0">
                <Link
                  href="/servere"
                  className="hidden md:inline-flex items-center gap-1 font-display text-xs font-semibold uppercase tracking-wider text-[var(--accent)] hover:text-[var(--accent-hover)] px-2"
                >
                  Toate serverele →
                </Link>
                <button
                  type="button"
                  onClick={() => toggleSection('servers')}
                  aria-label="Restrânge sau extinde Top Servere"
                  className="w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                >
                  {collapsed.servers ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!collapsed.servers && (
              <div className="divide-y divide-[var(--border-subtle)]">
                {data.topServers.map((srv) => {
                  const fillPct = Math.round((srv.playersOnline / Math.max(1, srv.maxPlayers)) * 100);
                  const isHot = fillPct >= 60;
                  return (
                    <div
                      key={srv.id}
                      className="px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-black/10 transition-colors"
                    >
                      {/* Left: H2O Chevron + Map Badge + Title/Meta */}
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <ChevronRight
                          className={`w-5 h-5 shrink-0 ${
                            isHot ? 'text-[var(--accent)]' : 'text-white/25'
                          }`}
                          strokeWidth={3}
                        />
                        <div
                          className="w-16 h-11 shrink-0 flex items-end p-1 text-[10px] font-mono text-white font-semibold border border-white/10"
                          style={{ background: MAP_GRADIENTS[srv.currentMap] ?? MAP_GRADIENTS.de_dust2 }}
                        >
                          <span className="truncate drop-shadow">{srv.currentMap}</span>
                        </div>
                        <div className="min-w-0">
                          <Link
                            href={`/servere/${srv.id}`}
                            className="font-display text-base sm:text-lg font-bold uppercase tracking-wide text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors block truncate"
                          >
                            {srv.name}
                          </Link>
                          <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2 mt-0.5 font-mono">
                            <span className="text-[var(--text-secondary)]">{srv.ip}:{srv.port}</span>
                            <span>{'//'}</span>
                            <span>{srv.game.toUpperCase()}</span>
                            <span>{'//'}</span>
                            <span>{srv.region}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right: H2O Metric Columns (JUCĂTORI, PING, POPULARITATE + CONNECT) */}
                      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-5 sm:gap-7 shrink-0 pl-8 lg:pl-0">
                        <div className="w-24">
                          <div className="font-display text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            Jucători
                          </div>
                          <div className="font-display text-2xl font-bold leading-tight text-[var(--text-secondary)] tabular-nums">
                            {srv.playersOnline}
                            <span className="text-sm font-normal text-[var(--text-muted)]">/{srv.maxPlayers}</span>
                          </div>
                        </div>

                        <div className="w-16">
                          <div className="font-display text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            Ping
                          </div>
                          <div className="font-display text-2xl font-bold leading-tight text-[var(--text-secondary)] tabular-nums">
                            {srv.ping}
                            <span className="text-xs font-normal text-[var(--text-muted)] ml-0.5">ms</span>
                          </div>
                        </div>

                        <div className="w-32 space-y-1.5">
                          <div className="font-display text-[11px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                            <span>Popularitate</span>
                            <HelpCircle className="w-3 h-3 opacity-60" />
                          </div>
                          <div className="h2o-pop-track">
                            <div className="h2o-pop-fill" style={{ width: `${Math.max(8, fillPct)}%` }} />
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => copyConnect(srv.ip, srv.port, srv.game)}
                          aria-label={`Copiază adresa ${srv.name}`}
                          className="cs-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5 text-[var(--accent)]" />
                          <span>Connect</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* ================================================================
              PANEL 02: FORUM COMUNITAR (Exact H2O Category Rows + Recent Threads)
              ================================================================ */}
          <section className="cs-card overflow-hidden" aria-label="Forum comunitar">
            <div className="h2o-cat-header flex items-stretch justify-between">
              <div className="flex items-center min-w-0">
                <div className="h2o-forum-id w-[56px] min-h-[54px] shrink-0 flex items-center justify-center">
                  02
                </div>
                <div className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
                  <Link
                    href="/forum"
                    className="font-display text-lg font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors"
                  >
                    Forum Comunitar — AMX Mod X · ReHLDS · Servere
                  </Link>
                </div>
              </div>

              <div className="flex items-center gap-2 pr-3 shrink-0">
                <Link
                  href="/forum"
                  className="hidden md:inline-flex items-center gap-1 font-display text-xs font-semibold uppercase tracking-wider text-[var(--accent)] hover:text-[var(--accent-hover)] px-2"
                >
                  Deschide forumul →
                </Link>
                <button
                  type="button"
                  onClick={() => toggleSection('forum')}
                  aria-label="Restrânge sau extinde Forum"
                  className="w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
                >
                  {collapsed.forum ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {!collapsed.forum && (
              <div className="divide-y divide-[var(--border-subtle)]">
                {featuredForums.map((forum, idx) => {
                  const popPct = Math.max(14, Math.min(100, Math.round((forum.postCount / maxForumPosts) * 100)));
                  const isUnread = idx % 2 === 0;
                  return (
                    <div
                      key={forum.id}
                      className="px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-black/10 transition-colors"
                    >
                      <div className="flex items-start gap-3.5 min-w-0 flex-1">
                        <ChevronRight
                          className={`w-5 h-5 mt-1 shrink-0 ${
                            isUnread ? 'text-[var(--accent)]' : 'text-white/25'
                          }`}
                          strokeWidth={3}
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/forum/${forum.id}`}
                            className="font-display text-base sm:text-lg font-bold uppercase tracking-wide text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors block"
                          >
                            {forum.name}
                          </Link>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5 line-clamp-2">
                            {forum.description}
                          </p>
                          {forum.lastPost && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="text-[var(--text-muted)]">Ultimul mesaj:</span>
                              <Link
                                href={`/forum/subiect/${forum.lastPost.threadId}`}
                                className="px-2 py-0.5 bg-black/20 text-[var(--accent)] hover:text-[var(--accent-hover)] truncate max-w-[280px]"
                              >
                                {forum.lastPost.threadTitle}
                              </Link>
                              <span className="text-[var(--text-muted)]">
                                de {forum.lastPost.authorUsername} · {formatRoRelative(forum.lastPost.createdAt)}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between lg:justify-end gap-6 sm:gap-8 shrink-0 pl-8 lg:pl-0">
                        <div className="w-20">
                          <div className="font-display text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            Subiecte
                          </div>
                          <div className="font-display text-2xl font-bold leading-tight text-[var(--text-secondary)] tabular-nums">
                            {forum.threadCount}
                          </div>
                        </div>

                        <div className="w-20">
                          <div className="font-display text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                            Postări
                          </div>
                          <div className="font-display text-2xl font-bold leading-tight text-[var(--text-secondary)] tabular-nums">
                            {forum.postCount}
                          </div>
                        </div>

                        <div className="w-36 space-y-1.5">
                          <div className="font-display text-[11px] uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1">
                            <span>Popularitate</span>
                            <HelpCircle className="w-3 h-3 opacity-60" />
                          </div>
                          <div className="h2o-pop-track">
                            <div className="h2o-pop-fill" style={{ width: `${popPct}%` }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {/* Latest Threads Sub-strip */}
                <div className="px-4 sm:px-5 py-3.5 bg-black/15">
                  <div className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Subiecte active recent:
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                    {data.latestThreads.slice(0, 3).map((thr) => (
                      <Link
                        key={thr.id}
                        href={`/forum/subiect/${thr.id}`}
                        className="flex items-center gap-2 px-3 py-2 bg-black/20 hover:bg-black/35 border border-white/[0.04] transition-colors text-xs"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
                        <span className="truncate text-[var(--accent)] hover:text-[var(--accent-hover)] font-medium">
                          {thr.prefix ? `[${thr.prefix}] ` : ''}
                          {thr.title}
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ================================================================
              PANEL 03: ȘTIRI & ANUNȚURI COMUNITATE
              ================================================================ */}
          <section className="cs-card overflow-hidden" aria-label="Știri și anunțuri">
            <div className="h2o-cat-header flex items-stretch justify-between">
              <div className="flex items-center min-w-0">
                <div className="h2o-forum-id w-[56px] min-h-[54px] shrink-0 flex items-center justify-center">
                  03
                </div>
                <div className="px-4 py-3 flex items-center gap-3">
                  <h2 className="font-display text-lg font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
                    Știri &amp; Anunțuri CS Romania
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleSection('news')}
                aria-label="Restrânge sau extinde Știri"
                className="w-10 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer mr-1"
              >
                {collapsed.news ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
              </button>
            </div>

            {!collapsed.news && (
              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.news.slice(0, 3).map((item) => (
                  <article
                    key={item.id}
                    className="bg-black/20 border border-white/[0.05] flex flex-col overflow-hidden hover:border-[var(--accent)]/50 transition-colors"
                  >
                    <div className="relative h-36">
                      <Image
                        src={item.coverUrl || '/images/hero-arena.jpg'}
                        alt={item.title}
                        fill
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 text-[10px] font-display font-bold uppercase tracking-wider bg-[var(--accent)] text-white">
                        {item.category}
                      </span>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-mono text-[var(--text-muted)]">
                          {formatRoDate(item.publishedAt)} · de {item.authorUsername}
                        </div>
                        <h3 className="font-display text-base font-bold uppercase tracking-wide text-[var(--text-primary)] leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] line-clamp-3 leading-relaxed">
                          {item.excerpt}
                        </p>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* ================================================================
              H2O STANDALONE STATISTICS STRIP (.stat-block.statistics)
              ================================================================ */}
          <section
            aria-label="Statistici globale"
            className="cs-card px-5 py-5 text-center font-display text-sm sm:text-base font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] flex flex-wrap items-center justify-center gap-x-5 gap-y-2"
          >
            <span>
              Jucători Online{' '}
              <strong className="text-[var(--text-primary)] text-lg tabular-nums ml-1">
                <CountUpNumber value={data.stats.playersOnline} />
              </strong>
            </span>
            <span className="text-white/20">•</span>
            <span>
              Subiecte Astăzi{' '}
              <strong className="text-[var(--text-primary)] text-lg tabular-nums ml-1">
                <CountUpNumber value={data.stats.threadsToday} />
              </strong>
            </span>
            <span className="text-white/20">•</span>
            <span>
              Total Membri{' '}
              <strong className="text-[var(--text-primary)] text-lg tabular-nums ml-1">
                <CountUpNumber value={data.stats.totalMembers} />
              </strong>
            </span>
            <span className="text-white/20">•</span>
            <span>
              Uptime Rețea{' '}
              <strong className="text-[var(--accent)] text-lg tabular-nums ml-1">
                <CountUpNumber value={data.stats.avgUptime} suffix="%" />
              </strong>
            </span>
          </section>

          {/* ================================================================
              PANEL 04: INFORMAȚII & CINE ESTE ONLINE (H2O Bottom Info Panel)
              ================================================================ */}
          <section className="cs-card overflow-hidden" aria-label="Informații și membri online">
            <div className="h2o-cat-header flex items-stretch justify-between">
              <div className="flex items-center min-w-0">
                <div className="h2o-forum-id w-[56px] min-h-[54px] shrink-0 flex items-center justify-center">
                  <BarChart3 className="w-5 h-5 text-[var(--accent)]" />
                </div>
                <div className="px-4 py-3">
                  <h2 className="font-display text-lg font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
                    Informații &amp; Cine este online
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => toggleSection('info')}
                aria-label="Restrânge sau extinde Informații"
                className="w-10 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer mr-1"
              >
                {collapsed.info ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
              </button>
            </div>

            {!collapsed.info && (
              <div className="p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                    <Users className="w-4 h-4 text-[var(--accent)]" />
                    <span>
                      În total sunt <strong className="text-[var(--text-primary)]">{data.onlineMembers.length}</strong> membri activi acum pe platformă (București · Cluj-Napoca · Frankfurt).
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link href="/servere/adauga" className="cs-btn-primary px-3.5 py-1.5 text-xs inline-flex items-center gap-1.5">
                      <Server className="w-3.5 h-3.5" />
                      Adaugă Server
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
                  {data.onlineMembers.map((m) => (
                    <Link
                      key={m.id}
                      href={`/membri/${m.username}`}
                      className={`hover:underline ${
                        m.role === 'admin'
                          ? 'text-[#ff3d00] font-bold'
                          : m.role === 'moderator'
                            ? 'text-[#4caf50] font-semibold'
                            : 'text-[var(--accent)]'
                      }`}
                    >
                      {m.username}
                    </Link>
                  ))}
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] text-xs text-[var(--text-muted)] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Legendă:{' '}
                    <span className="text-[#ff3d00] font-bold">Administratori</span> ·{' '}
                    <span className="text-[#4caf50] font-semibold">Moderatori Globali</span> ·{' '}
                    <span className="text-[var(--accent)]">Membri Înregistrați</span>
                  </span>
                  <Link href="/membri" className="text-[var(--accent)] hover:text-[var(--accent-hover)] font-display uppercase tracking-wider text-xs">
                    Vezi toți membrii →
                  </Link>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
