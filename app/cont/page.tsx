'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bell, Heart, Mail, Plus, Server, User } from 'lucide-react';
import { fetchServers } from '@/src/api/client';
import { useAppStore } from '@/src/store/useAppStore';
import { EmptyState, ErrorRetryState, SkeletonList, StatusText } from '@/src/components/ui/CommonUI';

export default function AccountDashboardPage() {
  const session = useAppStore((s) => s.session);
  const favoriteIds = useAppStore((s) => s.favoriteServerIds);

  const { data: allServers = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['servers'],
    queryFn: () => fetchServers(true),
    enabled: Boolean(session),
  });

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="cs-card p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold">403 — Cont necesar</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Această pagină este disponibilă doar membrilor autentificați.
          </p>
          <Link href="/autentificare" className="cs-btn-primary inline-block px-5 py-2.5 text-sm">
            Autentificare
          </Link>
        </div>
      </div>
    );
  }

  const myCommunityServers = allServers.filter(
    (s) => s.source === 'community' && (s.ownerId === session.userId || s.ownerUsername === session.username)
  );
  const favoriteServers = allServers.filter((s) => favoriteIds.includes(s.id));

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <span
            className="w-12 h-12 rounded-full text-base font-bold text-white flex items-center justify-center uppercase shrink-0"
            style={{ backgroundColor: session.avatarColor }}
          >
            {session.username.slice(0, 2)}
          </span>
          <div>
            <h1 className="font-display text-3xl font-bold">Contul meu — {session.displayName}</h1>
            <p className="text-sm text-[var(--text-secondary)]">
              @{session.username} · Rol: <span className="capitalize font-medium text-[var(--accent)]">{session.role}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/membri/${session.username}`} className="cs-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <User className="w-3.5 h-3.5" />
            Profil public
          </Link>
          <Link href="/servere/adauga" className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <Plus className="w-3.5 h-3.5" />
            Adaugă server comunitar
          </Link>
        </div>
      </div>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link href="/cont/servere-comunitate" className="cs-card p-5 hover:border-[var(--accent)] transition-colors flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Server className="w-4 h-4 text-[var(--accent)]" />
              <span>Servere comunitare</span>
            </div>
            <div className="text-2xl font-mono font-bold tabular-nums">{myCommunityServers.length}</div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
        </Link>

        <Link href="/mesaje" className="cs-card p-5 hover:border-[var(--accent)] transition-colors flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Mail className="w-4 h-4 text-[var(--accent)]" />
              <span>Mesaje private</span>
            </div>
            <div className="text-sm font-medium text-[var(--text-primary)]">Deschide conversațiile</div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
        </Link>

        <Link href="/notificari" className="cs-card p-5 hover:border-[var(--accent)] transition-colors flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
              <Bell className="w-4 h-4 text-[var(--accent)]" />
              <span>Notificări</span>
            </div>
            <div className="text-sm font-medium text-[var(--text-primary)]">Vezi alertele recente</div>
          </div>
          <ArrowRight className="w-4 h-4 text-[var(--text-muted)]" />
        </Link>
      </div>

      {isError ? (
        <ErrorRetryState onRetry={() => refetch()} />
      ) : isLoading ? (
        <SkeletonList count={3} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* My Community Servers */}
          <section className="cs-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold">Serverele mele comunitare</h2>
              <Link href="/cont/servere-comunitate" className="text-xs text-[var(--accent)] hover:underline">
                Gestionează →
              </Link>
            </div>
            {myCommunityServers.length === 0 ? (
              <EmptyState
                title="Nu ai servere înscrise încă"
                description="Adaugă serverul tău de CS 1.6, CS2 sau TS3 în directorul CS Romania."
                action={
                  <Link href="/servere/adauga" className="cs-btn-primary px-4 py-2 text-xs">
                    Înscrie un server
                  </Link>
                }
              />
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {myCommunityServers.map((srv) => (
                  <div key={srv.id} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <Link href={`/servere/${srv.id}`} className="font-semibold text-sm text-[var(--text-primary)] hover:text-[var(--accent)] truncate block">
                        {srv.name}
                      </Link>
                      <div className="font-mono text-[var(--text-muted)]">
                        {srv.ip}:{srv.port} · {srv.playersOnline}/{srv.maxPlayers} · {srv.currentMap}
                      </div>
                    </div>
                    <StatusText status={srv.verificationStatus} />
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Favorite Servers */}
          <section className="cs-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold flex items-center gap-2">
                <Heart className="w-4 h-4 text-[var(--accent)]" />
                Servere favorite ({favoriteServers.length})
              </h2>
              <Link href="/servere" className="text-xs text-[var(--accent)] hover:underline">
                Director →
              </Link>
            </div>
            {favoriteServers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-6">
                Nu ai salvat servere la favorite. Apasă pe inimă din pagina oricărui server pentru acces rapid.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] text-xs">
                {favoriteServers.map((srv) => (
                  <Link key={srv.id} href={`/servere/${srv.id}`} className="py-3 flex items-center justify-between gap-2 hover:bg-[var(--bg-elevated)]/40 px-2 rounded">
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--text-primary)] truncate">{srv.name}</div>
                      <div className="font-mono text-[var(--text-muted)]">
                        {srv.ip}:{srv.port} · {srv.currentMap}
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-[var(--text-primary)] shrink-0">
                      {srv.playersOnline}/{srv.maxPlayers}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
