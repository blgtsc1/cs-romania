'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { fetchMembers } from '@/src/api/client';
import { formatRoDate } from '@/src/lib/time';
import { EmptyState, ErrorRetryState, SkeletonList } from '@/src/components/ui/CommonUI';

export default function MembersDirectoryPage() {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'moderator' | 'member'>('all');

  const { data: members = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['members'],
    queryFn: fetchMembers,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (q && !`${m.username} ${m.displayName} ${m.rankTitle}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [members, search, roleFilter]);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold">Membrii comunității</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {members.length} membri activi în comunitatea CS Romania.
        </p>
      </div>

      <div className="cs-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Caută membru după nume sau rang…"
            className="cs-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <div className="inline-flex p-1 rounded-[var(--radius-btn)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs">
          {(
            [
              ['all', 'Toți'],
              ['admin', 'Admini'],
              ['moderator', 'Moderatori'],
              ['member', 'Membri'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setRoleFilter(val)}
              className={`px-3 py-1.5 rounded-[var(--radius-btn)] whitespace-nowrap ${
                roleFilter === val ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold' : 'text-[var(--text-secondary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {isError ? (
        <ErrorRetryState onRetry={() => refetch()} />
      ) : isLoading ? (
        <SkeletonList count={6} />
      ) : filtered.length === 0 ? (
        <EmptyState title="Niciun membru găsit" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.slice(0, 48).map((m) => (
            <Link
              key={m.id}
              href={`/membri/${m.username}`}
              className="cs-card p-4 flex items-center gap-3.5 hover:border-[var(--accent)] transition-colors"
            >
              <span
                className="w-11 h-11 rounded-full text-sm font-bold text-white flex items-center justify-center uppercase shrink-0 relative"
                style={{ backgroundColor: m.avatarColor }}
              >
                {m.username.slice(0, 2)}
                {m.isOnline && (
                  <span className="w-3 h-3 rounded-full bg-[var(--success)] border-2 border-[var(--bg-surface)] absolute -bottom-0.5 -right-0.5" />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm text-[var(--text-primary)] truncate">{m.username}</div>
                <div className="text-xs text-[var(--accent)] truncate">{m.rankTitle}</div>
                <div className="text-[11px] text-[var(--text-muted)] font-mono tabular-nums mt-0.5">
                  {m.postCount} postări · Rep {m.reputation} · {formatRoDate(m.joinedAt)}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
