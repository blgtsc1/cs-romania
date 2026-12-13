'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Lock,
  Pin,
  Plus,
} from 'lucide-react';
import { fetchForumThreads } from '@/src/api/client';
import { formatRoRelative } from '@/src/lib/time';
import { useAppStore } from '@/src/store/useAppStore';
import { EmptyState, ErrorRetryState, SkeletonList } from '@/src/components/ui/CommonUI';

export default function ForumThreadListPage() {
  const params = useParams<{ forumId: string }>();
  const forumId = params.forumId;
  const session = useAppStore((s) => s.session);

  const [filter, setFilter] = useState<'all' | 'unanswered' | 'mine'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'replies' | 'views'>('recent');
  const parentRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['forum-threads', forumId],
    queryFn: () => fetchForumThreads(forumId),
  });

  const threads = useMemo(() => {
    const list = data?.threads ?? [];
    return list
      .filter((t) => {
        if (filter === 'unanswered') return t.replyCount === 0;
        if (filter === 'mine') return session ? t.authorId === session.userId || t.authorUsername === session.username : false;
        return true;
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sortBy === 'replies') return b.replyCount - a.replyCount;
        if (sortBy === 'views') return b.viewCount - a.viewCount;
        return new Date(b.lastReplyAt).getTime() - new Date(a.lastReplyAt).getTime();
      });
  }, [data, filter, sortBy, session]);

  const rowVirtualizer = useVirtualizer({
    count: threads.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 78,
    overscan: 6,
  });

  if (isLoading) return <div className="max-w-[1400px] mx-auto px-4 py-8"><SkeletonList count={5} /></div>;
  if (isError) return <div className="max-w-[1400px] mx-auto px-4 py-8"><ErrorRetryState onRetry={() => refetch()} /></div>;
  if (!data?.forum) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 py-8">
        <EmptyState title="Secțiunea de forum nu există" action={<Link href="/forum" className="cs-btn-primary px-4 py-2 text-xs">Înapoi la forum</Link>} />
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-3 pb-10 space-y-6">
      <div className="space-y-2">
        <Link href="/forum" className="inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-[var(--accent)] hover:text-[var(--accent-hover)]">
          <ArrowLeft className="w-3.5 h-3.5" />
          Înapoi la indexul forumului
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold uppercase tracking-wide">{data.forum.name}</h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">{data.forum.description}</p>
          </div>
          <Link
            href={`/forum/nou?forumId=${forumId}`}
            className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Subiect nou
          </Link>
        </div>
      </div>

      {/* H2O Corner-Bracketed Forum Rules Box */}
      <div className="h2o-corner-wrapper">
        <div className="h2o-rules-box px-4 py-3 text-xs text-white/90 space-y-0.5">
          <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
            Regulament secțiune
          </div>
          <p className="text-white/80">
            Folosește titluri clare, atașează jurnalele relevante (AMX Mod X / ReHLDS) și păstrează un limbaj respectuos. Postările promoționale sau spam-ul sunt filtrate automat.
          </p>
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="cs-card p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 bg-black/20 border border-[var(--border-subtle)] text-xs">
          {(
            [
              ['all', 'Toate subiectele'],
              ['unanswered', 'Fără răspuns'],
              ['mine', 'Subiectele mele'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1.5 font-display uppercase tracking-wider whitespace-nowrap cursor-pointer ${
                filter === id ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-bold' : 'text-[var(--text-secondary)] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <select
          aria-label="Sortează subiectele"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
          className="cs-input px-3 py-1.5 text-xs"
        >
          <option value="recent">Sortare: Activitate recentă</option>
          <option value="replies">Sortare: Cele mai multe răspunsuri</option>
          <option value="views">Sortare: Cele mai vizualizate</option>
        </select>
      </div>

      {threads.length === 0 ? (
        <EmptyState
          title="Niciun subiect găsit"
          description="Încearcă un alt filtru sau deschide primul subiect din această secțiune."
        />
      ) : (
        <div className="cs-card overflow-hidden">
          <div className="h2o-cat-header px-5 py-3 flex items-center justify-between font-display text-xs uppercase tracking-wider text-[var(--text-secondary)]">
            <span>Subiecte ({threads.length})</span>
            <div className="flex items-center gap-8">
              <span>Răspunsuri</span>
              <span className="hidden sm:inline">Vizualizări</span>
            </div>
          </div>
          <div
            ref={parentRef}
            className="overflow-y-auto max-h-[680px]"
            aria-label="Listă virtualizată de subiecte"
          >
            <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: 'relative' }}>
              {rowVirtualizer.getVirtualItems().map((vRow) => {
                const t = threads[vRow.index];
                return (
                  <div
                    key={t.id}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: `${vRow.size}px`,
                      transform: `translateY(${vRow.start}px)`,
                    }}
                    className="px-4 sm:px-5 flex items-center justify-between gap-4 border-b border-[var(--border-subtle)] hover:bg-black/10 transition-colors"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 min-w-0">
                        {t.pinned && <Pin className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" aria-label="Fixat" />}
                        {t.locked && <Lock className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" aria-label="Închis" />}
                        {t.hot && <Flame className="w-3.5 h-3.5 text-[var(--warning)] shrink-0" aria-label="Popular" />}
                        {t.solved && <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)] shrink-0" aria-label="Rezolvat" />}
                        <Link
                          href={`/forum/subiect/${t.id}`}
                          className="text-sm font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] truncate"
                        >
                          {t.prefix && <span className="font-display uppercase text-xs text-[var(--accent)] font-bold mr-1.5">[{t.prefix}]</span>}
                          {t.title}
                        </Link>
                      </div>
                      <div className="text-xs text-[var(--text-muted)] flex flex-wrap items-center gap-2">
                        <span>de <strong className="text-[var(--accent)]">{t.authorUsername}</strong></span>
                        <span>{'//'}</span>
                        <span>ultimul răspuns: {t.lastReplyBy} ({formatRoRelative(t.lastReplyAt)})</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-8 shrink-0 font-display tabular-nums">
                      <div className="text-right w-14">
                        <div className="text-lg font-bold text-[var(--text-secondary)] leading-none">{t.replyCount}</div>
                        <div className="text-[10px] uppercase text-[var(--text-muted)]">răsp.</div>
                      </div>
                      <div className="text-right w-14 hidden sm:block">
                        <div className="text-lg font-bold text-[var(--text-secondary)] leading-none">{t.viewCount}</div>
                        <div className="text-[10px] uppercase text-[var(--text-muted)]">viz.</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
