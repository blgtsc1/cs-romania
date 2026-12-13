'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronRight,
  HelpCircle,
  Minus,
  Plus,
  Search,
} from 'lucide-react';
import { fetchForumIndex } from '@/src/api/client';
import { ro } from '@/src/i18n/ro';
import { formatRoRelative } from '@/src/lib/time';
import { ErrorRetryState, SkeletonList } from '@/src/components/ui/CommonUI';
import { CommunityShoutbox } from '@/src/components/CommunityShoutbox';

export default function ForumIndexPage() {
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const toggleCat = (id: string) =>
    setCollapsed((prev) => ({ ...prev, [id]: !prev[id] }));

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['forum-index'],
    queryFn: fetchForumIndex,
  });

  const maxPosts = Math.max(1, ...(data?.forums.map((f) => f.postCount) ?? [1]));

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 pt-3 pb-10 space-y-8">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl font-bold uppercase tracking-wide text-[var(--text-primary)]">
            {ro.forum.title}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">{ro.forum.subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/cauta" className="cs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs">
            <Search className="w-3.5 h-3.5" />
            Căutare avansată
          </Link>
          <Link href="/forum/nou" className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
            <Plus className="w-4 h-4" />
            {ro.forum.newThread}
          </Link>
        </div>
      </div>

      {isError ? (
        <ErrorRetryState onRetry={() => refetch()} />
      ) : isLoading || !data ? (
        <SkeletonList count={5} />
      ) : (
        <>
          {/* IPS / phpBB Live Shoutbox above Forum Categories */}
          <CommunityShoutbox onlineCount={Math.max(12, Math.round(data.stats.totalMembers * 0.14))} />

          <div className="space-y-9">
            {data.categories.map((cat, catIdx) => {
              const catForums = data.forums.filter((f) => f.categoryId === cat.id);
              const catNum = String(catIdx + 1).padStart(2, '0');
              const isCollapsed = Boolean(collapsed[cat.id]);

              return (
                <section key={cat.id} className="cs-card overflow-hidden">
                  {/* H2O Diagonal-Striped Category Header with 01 / 02 / 03 Inset Badge */}
                  <div className="h2o-cat-header flex items-stretch justify-between">
                    <div className="flex items-center min-w-0">
                      <div className="h2o-forum-id w-[56px] min-h-[54px] shrink-0 flex items-center justify-center">
                        {catNum}
                      </div>
                      <div className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-0.5 min-w-0">
                        <h2 className="font-display text-lg font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
                          {cat.name}
                        </h2>
                        <span className="hidden md:inline text-xs text-[var(--text-muted)]">
                          {cat.description}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleCat(cat.id)}
                      aria-label={`Restrânge sau extinde ${cat.name}`}
                      className="w-11 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer shrink-0"
                    >
                      {isCollapsed ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Forum Rows */}
                  {!isCollapsed && (
                    <div className="divide-y divide-[var(--border-subtle)]">
                      {catForums.map((forum, fIdx) => {
                        const popPct = Math.max(12, Math.min(100, Math.round((forum.postCount / maxPosts) * 100)));
                        const isUnread = fIdx % 2 === 0;
                        return (
                          <div
                            key={forum.id}
                            className="px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-black/10 transition-colors"
                          >
                            {/* Left: H2O Chevron + Uppercase Orange Title + Description + Last Post Chip */}
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <ChevronRight
                                className={`w-5 h-5 mt-1 shrink-0 ${
                                  isUnread ? 'text-[var(--accent)]' : 'text-white/25'
                                }`}
                                strokeWidth={3}
                              />
                              <div className="min-w-0 flex-1">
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
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="text-[var(--text-muted)]">Ultima postare:</span>
                                    <Link
                                      href={`/forum/subiect/${forum.lastPost.threadId}`}
                                      className="px-2 py-0.5 bg-black/20 hover:bg-black/30 text-[var(--accent)] hover:text-[var(--accent-hover)] truncate max-w-[300px]"
                                    >
                                      {forum.lastPost.threadTitle}
                                    </Link>
                                    <span className="text-[var(--text-muted)]">
                                      de <strong className="text-[var(--text-secondary)]">{forum.lastPost.authorUsername}</strong> ·{' '}
                                      {formatRoRelative(forum.lastPost.createdAt)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Right: H2O Metrics (SUBIECTE | POSTĂRI | POPULARITATE) */}
                            <div className="flex items-center justify-between lg:justify-end gap-6 sm:gap-8 shrink-0 pl-8 lg:pl-0">
                              <div className="w-24">
                                <div className="font-display text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                                  Subiecte
                                </div>
                                <div className="font-display text-2xl font-bold leading-tight text-[var(--text-secondary)] tabular-nums">
                                  {forum.threadCount}
                                </div>
                              </div>

                              <div className="w-24">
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
                    </div>
                  )}
                </section>
              );
            })}
          </div>

          {/* Standalone H2O Board Statistics Strip */}
          <div className="cs-card px-5 py-5 text-center font-display text-sm sm:text-base font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <span>
              Total Postări <strong className="text-[var(--text-primary)] text-lg tabular-nums ml-1">{data.stats.totalPosts}</strong>
            </span>
            <span className="text-white/20">•</span>
            <span>
              Total Subiecte <strong className="text-[var(--text-primary)] text-lg tabular-nums ml-1">{data.stats.totalThreads}</strong>
            </span>
            <span className="text-white/20">•</span>
            <span>
              Total Membri <strong className="text-[var(--text-primary)] text-lg tabular-nums ml-1">{data.stats.totalMembers}</strong>
            </span>
            <span className="text-white/20">•</span>
            <span>
              Cel mai nou membru <strong className="text-[var(--accent)] ml-1">{data.stats.newestMember}</strong>
            </span>
          </div>
        </>
      )}
    </div>
  );
}
