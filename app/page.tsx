'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Copy,
  Crosshair,
  MessageSquare,
  Plus,
  Server,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { fetchOverviewData } from '@/src/api/client';
import { MAP_GRADIENTS } from '@/src/data/seed';
import { ro } from '@/src/i18n/ro';
import { formatRoDate, formatRoRelative } from '@/src/lib/time';
import { useAppStore } from '@/src/store/useAppStore';
import { CountUpNumber, ErrorRetryState, SkeletonCard } from '@/src/components/ui/CommonUI';

export default function HomePage() {
  const theme = useAppStore((s) => s.theme);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['overview'],
    queryFn: fetchOverviewData,
  });

  const copyConnect = (ip: string, port: number, game: string) => {
    const cmd = game === 'ts3' ? `${ip}:${port}` : `connect ${ip}:${port}`;
    navigator.clipboard?.writeText(cmd);
    toast.success(`${ro.servers.copied}: ${cmd}`);
  };

  return (
    <div className="space-y-12">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[var(--border-subtle)]">
        <div className="absolute inset-0">
          <Image
            src="/images/hero-arena.jpg"
            alt="Arena CS Romania"
            fill
            priority
            referrerPolicy="no-referrer"
            className="object-cover opacity-30 dark:opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--bg-canvas)] via-[var(--bg-canvas)]/88 to-[var(--bg-canvas)]/50" />
          {theme === 'neon-cyber' && (
            <div
              className="neon-hero-mesh absolute -inset-12 opacity-40 pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle at 25% 35%, rgba(168,85,247,0.45), transparent 45%), radial-gradient(circle at 75% 60%, rgba(34,211,238,0.35), transparent 45%)',
              }}
            />
          )}
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="max-w-3xl space-y-6"
          >
            <p className="text-xs font-medium text-[var(--accent)] tracking-wide">
              csromania.online · CS 1.6 · CS2 · TeamSpeak 3
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
              {ro.hero.title}
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] max-w-2xl leading-relaxed">
              {ro.hero.subtitle}
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/servere"
                className="cs-btn-primary inline-flex items-center gap-2 px-5 py-3 text-sm whitespace-nowrap"
              >
                <Server className="w-4 h-4" />
                {ro.hero.ctaServers}
              </Link>
              <Link
                href="/servere/adauga"
                className="cs-btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {ro.hero.ctaAddServer}
              </Link>
              <Link
                href="/forum"
                className="cs-btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm whitespace-nowrap"
              >
                {ro.hero.ctaForum}
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Scrolling Live Kill Feed Ticker */}
      {data && data.killFeed.length > 0 && (
        <section
          aria-label="Flux live eliminări"
          className="border-y border-[var(--border-subtle)] bg-[var(--bg-surface)] overflow-hidden py-2.5"
        >
          <div className="ticker-track gap-8 text-xs font-mono">
            {[...data.killFeed, ...data.killFeed].map((ev, i) => (
              <div key={`${ev.id}-${i}`} className="flex items-center gap-2 whitespace-nowrap text-[var(--text-secondary)]">
                <span className="text-[var(--text-muted)]">[{ev.serverName}]</span>
                <span className="font-semibold text-[var(--text-primary)]">{ev.killer}</span>
                <span className="text-[var(--accent)]">
                  [{ev.weapon}{ev.headshot ? ' HS' : ''}]
                </span>
                <span>{ev.victim}</span>
                <span aria-hidden="true" className="text-[var(--border-subtle)] ml-4">·</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
        {/* Bento Live KPI Grid */}
        {isError ? (
          <ErrorRetryState onRetry={() => refetch()} />
        ) : isLoading || !data ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} rows={2} />
            ))}
          </div>
        ) : (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Statistici live">
              <div className="cs-card p-5 space-y-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>Jucători online acum</span>
                  <span className="w-2 h-2 rounded-full bg-[var(--success)] animate-pulse" aria-hidden="true" />
                </div>
                <div className="text-3xl font-bold text-[var(--text-primary)]">
                  <CountUpNumber value={data.stats.playersOnline} />
                </div>
                <p className="text-xs text-[var(--text-muted)]">Actualizat live la 3–5 secunde</p>
              </div>
              <div className="cs-card p-5 space-y-1">
                <div className="text-xs text-[var(--text-muted)]">Membri înregistrați</div>
                <div className="text-3xl font-bold text-[var(--text-primary)]">
                  <CountUpNumber value={data.stats.totalMembers} />
                </div>
                <p className="text-xs text-[var(--text-muted)]">{data.onlineMembers.length} membri activi acum</p>
              </div>
              <div className="cs-card p-5 space-y-1">
                <div className="text-xs text-[var(--text-muted)]">Subiecte noi astăzi</div>
                <div className="text-3xl font-bold text-[var(--text-primary)]">
                  <CountUpNumber value={data.stats.threadsToday} />
                </div>
                <p className="text-xs text-[var(--text-muted)]">8 categorii · 24 secțiuni forum</p>
              </div>
              <div className="cs-card p-5 space-y-1">
                <div className="text-xs text-[var(--text-muted)]">Disponibilitate rețea</div>
                <div className="text-3xl font-bold text-[var(--success)]">
                  <CountUpNumber value={data.stats.avgUptime} suffix="%" />
                </div>
                <p className="text-xs text-[var(--text-muted)]">București · Cluj-Napoca · Frankfurt</p>
              </div>
            </section>

            {/* Bento Main Grid: Top Servers + Latest Forum Threads */}
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Top Servers Right Now */}
              <div className="lg:col-span-7 cs-card p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                      Top servere chiar acum
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">
                      Ordine live după numărul de jucători conectați
                    </p>
                  </div>
                  <Link href="/servere" className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap">
                    Toate serverele →
                  </Link>
                </div>

                <div className="divide-y divide-[var(--border-subtle)]">
                  {data.topServers.map((srv) => {
                    const fillPct = Math.round((srv.playersOnline / Math.max(1, srv.maxPlayers)) * 100);
                    return (
                      <div key={srv.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className="w-14 h-10 rounded-[var(--radius-btn)] shrink-0 flex items-end p-1 text-[10px] font-mono text-white font-semibold"
                            style={{ background: MAP_GRADIENTS[srv.currentMap] ?? MAP_GRADIENTS.de_dust2 }}
                          >
                            <span className="truncate">{srv.currentMap}</span>
                          </div>
                          <div className="min-w-0">
                            <Link
                              href={`/servere/${srv.id}`}
                              className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] truncate block"
                            >
                              {srv.name}
                            </Link>
                            <div className="text-xs text-[var(--text-muted)] flex items-center gap-2 font-mono">
                              <span>{srv.ip}:{srv.port}</span>
                              <span>·</span>
                              <span>{srv.ping} ms</span>
                              <span>·</span>
                              <span>{srv.region}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <div className="w-24 space-y-1">
                            <div className="flex justify-between text-xs font-mono tabular-nums">
                              <span className="text-[var(--text-primary)] font-semibold">
                                {srv.playersOnline}/{srv.maxPlayers}
                              </span>
                              <span className="text-[var(--text-muted)]">{fillPct}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                              <div className="h-full bg-[var(--accent)]" style={{ width: `${fillPct}%` }} />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyConnect(srv.ip, srv.port, srv.game)}
                            aria-label={`Copiază adresa ${srv.name}`}
                            className="cs-btn-secondary p-2"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Latest Forum Threads & Members Online */}
              <div className="lg:col-span-5 space-y-6">
                <div className="cs-card p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                      Ultimele subiecte pe forum
                    </h2>
                    <Link href="/forum" className="text-xs font-medium text-[var(--accent)] hover:underline whitespace-nowrap">
                      Deschide forumul →
                    </Link>
                  </div>
                  <div className="divide-y divide-[var(--border-subtle)]">
                    {data.latestThreads.map((thr) => (
                      <Link
                        key={thr.id}
                        href={`/forum/subiect/${thr.id}`}
                        className="block py-3 hover:opacity-90 transition-opacity"
                      >
                        <div className="text-sm font-medium text-[var(--text-primary)] line-clamp-1">
                          {thr.prefix && (
                            <span className="text-[var(--accent)] font-mono text-xs mr-1.5">[{thr.prefix}]</span>
                          )}
                          {thr.title}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                          <span>{thr.authorUsername}</span>
                          <span>·</span>
                          <span className="tabular-nums">{thr.replyCount} răspunsuri</span>
                          <span>·</span>
                          <span>{formatRoRelative(thr.lastReplyAt)}</span>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>

                <div className="cs-card p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold flex items-center gap-2">
                      <Users className="w-4 h-4 text-[var(--accent)]" />
                      Membri online ({data.onlineMembers.length})
                    </h2>
                    <Link href="/membri" className="text-xs text-[var(--accent)] hover:underline">
                      Toți →
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-2 text-xs">
                    {data.onlineMembers.map((m) => (
                      <Link
                        key={m.id}
                        href={`/membri/${m.username}`}
                        className={`hover:underline ${
                          m.role === 'admin'
                            ? 'text-[var(--accent)] font-semibold'
                            : m.role === 'moderator'
                              ? 'text-[var(--accent-2)] font-medium'
                              : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {m.username}
                      </Link>
                    ))}
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
                    Legendă: <span className="text-[var(--accent)] font-semibold">Admin</span> ·{' '}
                    <span className="text-[var(--accent-2)] font-medium">Moderator</span> · Membru
                  </p>
                </div>
              </div>
            </section>

            {/* Feature Highlights: Live Monitoring, Forum, Community Directory */}
            <section className="grid grid-cols-1 md:grid-cols-3 gap-6 cs-reveal">
              <div className="cs-card p-6 space-y-3">
                <Crosshair className="w-6 h-6 text-[var(--accent)]" />
                <h3 className="font-display text-xl font-bold">Monitorizare CS 1.6, CS2 și TS3</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Statistici live la 5 secunde, grafice 24h de jucători, rotație hărți, ping real și conectare rapidă pentru serverele din România.
                </p>
                <Link href="/servere" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline">
                  Explorează serverele <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="cs-card p-6 space-y-3">
                <MessageSquare className="w-6 h-6 text-[var(--accent)]" />
                <h3 className="font-display text-xl font-bold">Forum AMX Mod X, ReHLDS și ReAPI</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Secțiuni dedicate pentru configurări tehnice, pluginuri, hărți, cereri de unban, clanuri și discuții zilnice ale comunității.
                </p>
                <Link href="/forum" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline">
                  Intră pe forum <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="cs-card p-6 space-y-3">
                <ShieldCheck className="w-6 h-6 text-[var(--accent)]" />
                <h3 className="font-display text-xl font-bold">Director de servere al comunității</h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  Adaugă serverul tău de CS 1.6, CS2 sau TS3, confirmă proprietatea în 3 secunde prin codul <code className="font-mono text-xs">CSRO-XXXX</code> și urmărește statistici 24/7.
                </p>
                <Link href="/servere/adauga" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline">
                  Înscrie serverul tău <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </section>

            {/* News & Announcements (full width 3-column grid) */}
            <section className="space-y-4 cs-reveal">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold">Știri și anunțuri</h2>
                <Link href="/forum" className="text-xs font-medium text-[var(--accent)] hover:underline">
                  Discuții pe forum →
                </Link>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {data.news.slice(0, 3).map((item) => (
                  <article key={item.id} className="cs-card overflow-hidden flex flex-col">
                    <div className="relative h-36">
                      <Image
                        src={item.coverUrl || '/images/hero-arena.jpg'}
                        alt={item.title}
                        fill
                        referrerPolicy="no-referrer"
                        className="object-cover"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1.5">
                        <div className="text-xs text-[var(--text-muted)]">
                          {item.category} · {formatRoDate(item.publishedAt)}
                        </div>
                        <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                          {item.title}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)] line-clamp-3">
                          {item.excerpt}
                        </p>
                      </div>
                      <div className="text-xs text-[var(--text-muted)]">de {item.authorUsername}</div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
