'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Archive,
  Award,
  BookOpen,
  Calendar,
  Code2,
  Coffee,
  Cpu,
  Crosshair,
  Flame,
  Gamepad2,
  Headphones,
  Lightbulb,
  Map as MapIcon,
  Megaphone,
  MessageSquare,
  Monitor,
  Plus,
  Scale,
  Search,
  Server,
  ShieldCheck,
  Swords,
  Target,
  Terminal,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { fetchForumIndex } from '@/src/api/client';
import { ro } from '@/src/i18n/ro';
import { formatRoRelative } from '@/src/lib/time';
import { ErrorRetryState, SkeletonList } from '@/src/components/ui/CommonUI';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Megaphone,
  ShieldCheck,
  Lightbulb,
  Crosshair,
  Flame,
  Users,
  Server,
  Headphones,
  Scale,
  Code2,
  Cpu,
  Map: MapIcon,
  BookOpen,
  Terminal,
  Target,
  UserPlus,
  Swords,
  Calendar,
  Trophy,
  Award,
  Archive,
  Monitor,
  Gamepad2,
  Coffee,
};

export default function ForumIndexPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['forum-index'],
    queryFn: fetchForumIndex,
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold">{ro.forum.title}</h1>
          <p className="text-sm text-[var(--text-secondary)]">{ro.forum.subtitle}</p>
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
          <div className="space-y-6">
            {data.categories.map((cat) => {
              const catForums = data.forums.filter((f) => f.categoryId === cat.id);
              return (
                <section key={cat.id} className="cs-card overflow-hidden">
                  <div className="px-5 py-3.5 bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">{cat.name}</h2>
                    <p className="text-xs text-[var(--text-muted)]">{cat.description}</p>
                  </div>

                  <div className="divide-y divide-[var(--border-subtle)]">
                    {catForums.map((forum) => {
                      const Icon = ICON_MAP[forum.icon] ?? MessageSquare;
                      return (
                        <div
                          key={forum.id}
                          className="p-4 sm:px-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--bg-elevated)]/40 transition-colors"
                        >
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <div
                              className="w-10 h-10 rounded-[var(--radius-btn)] shrink-0 flex items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                              aria-hidden="true"
                            >
                              <Icon className="w-5 h-5" style={{ color: forum.color }} />
                            </div>
                            <div className="min-w-0">
                              <Link
                                href={`/forum/${forum.id}`}
                                className="font-semibold text-sm sm:text-base text-[var(--text-primary)] hover:text-[var(--accent)] block"
                              >
                                {forum.name}
                              </Link>
                              <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                                {forum.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between md:justify-end gap-6 shrink-0">
                            <div className="flex items-center gap-5 text-xs font-mono tabular-nums">
                              <div className="text-right">
                                <div className="font-semibold text-[var(--text-primary)]">{forum.threadCount}</div>
                                <div className="text-[11px] text-[var(--text-muted)]">subiecte</div>
                              </div>
                              <div className="text-right">
                                <div className="font-semibold text-[var(--text-primary)]">{forum.postCount}</div>
                                <div className="text-[11px] text-[var(--text-muted)]">mesaje</div>
                              </div>
                            </div>

                            {forum.lastPost && (
                              <div className="w-52 hidden lg:flex items-center gap-2.5 text-xs">
                                <span
                                  className="w-7 h-7 rounded-full text-[10px] font-bold text-white flex items-center justify-center uppercase shrink-0"
                                  style={{ backgroundColor: forum.lastPost.authorAvatarColor }}
                                >
                                  {forum.lastPost.authorUsername.slice(0, 2)}
                                </span>
                                <div className="min-w-0">
                                  <Link
                                    href={`/forum/subiect/${forum.lastPost.threadId}`}
                                    className="font-medium text-[var(--text-primary)] hover:text-[var(--accent)] truncate block"
                                  >
                                    {forum.lastPost.threadTitle}
                                  </Link>
                                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                                    de {forum.lastPost.authorUsername} · {formatRoRelative(forum.lastPost.createdAt)}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Board Statistics */}
          <div className="cs-card p-4 flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
            <div className="flex flex-wrap gap-6 font-mono tabular-nums">
              <span>Subiecte totale: <strong className="text-[var(--text-primary)]">{data.stats.totalThreads}</strong></span>
              <span>Postări totale: <strong className="text-[var(--text-primary)]">{data.stats.totalPosts}</strong></span>
              <span>Membri: <strong className="text-[var(--text-primary)]">{data.stats.totalMembers}</strong></span>
            </div>
            <span>Cel mai nou membru: <strong className="text-[var(--accent)]">{data.stats.newestMember}</strong></span>
          </div>
        </>
      )}
    </div>
  );
}
