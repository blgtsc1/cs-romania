'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { fetchForumIndex, searchCommunity } from '@/src/api/client';
import { formatRoRelative } from '@/src/lib/time';
import { EmptyState, SkeletonList } from '@/src/components/ui/CommonUI';

function HighlightText({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const parts = text.split(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark key={i} className="bg-[var(--accent)]/30 text-[var(--text-primary)] px-0.5 rounded-xs">
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [author, setAuthor] = useState('');
  const [forumId, setForumId] = useState('all');
  const [dateRange, setDateRange] = useState<'all' | '7d' | '30d'>('all');
  const [hasReplies, setHasReplies] = useState(false);

  const { data: forumIdx } = useQuery({ queryKey: ['forum-index'], queryFn: fetchForumIndex });
  const { data, isLoading } = useQuery({
    queryKey: ['search', query, author, forumId, dateRange, hasReplies],
    queryFn: () => searchCommunity({ query, author, forumId, dateRange, hasReplies }),
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Căutare în comunitate</h1>
        <p className="text-sm text-[var(--text-secondary)]">Filtrează subiectele de pe forum, serverele și membrii.</p>
      </div>

      <div className="cs-card p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
        <div className="sm:col-span-2 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cuvinte cheie (ex: ReHLDS, de_dust2, Cupa)…"
            className="cs-input w-full pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <input
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="Autor (ex: vlad_awp)"
          className="cs-input px-3 py-2 text-sm"
        />
        <select value={forumId} onChange={(e) => setForumId(e.target.value)} className="cs-input px-3 py-2 text-sm">
          <option value="all">Toate secțiunile</option>
          {(forumIdx?.forums ?? []).map((f) => (
            <option key={f.id} value={f.id}>{f.name}</option>
          ))}
        </select>

        <select
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value as typeof dateRange)}
          className="cs-input px-3 py-2 text-sm"
        >
          <option value="all">Oricând</option>
          <option value="7d">Ultimele 7 zile</option>
          <option value="30d">Ultimele 30 de zile</option>
        </select>

        <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)]">
          <input type="checkbox" checked={hasReplies} onChange={(e) => setHasReplies(e.target.checked)} />
          <span>Doar subiecte cu răspunsuri</span>
        </label>
      </div>

      {isLoading ? (
        <SkeletonList count={4} />
      ) : !data || data.threads.length === 0 ? (
        <EmptyState title="Nu s-au găsit rezultate" description="Încearcă termeni mai generali sau resetează filtrele." />
      ) : (
        <div className="space-y-4">
          <p className="text-xs text-[var(--text-muted)]">{data.threads.length} subiecte găsite</p>
          <div className="cs-card divide-y divide-[var(--border-subtle)]">
            {data.threads.map((t) => (
              <Link
                key={t.id}
                href={`/forum/subiect/${t.id}`}
                className="block p-4 hover:bg-[var(--bg-elevated)]/40 transition-colors space-y-1"
              >
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  <HighlightText text={t.title} query={query} />
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                  <HighlightText text={t.snippet} query={query} />
                </p>
                <div className="text-[11px] text-[var(--text-muted)]">
                  {t.forumName} · de {t.authorUsername} · {t.replyCount} răspunsuri · {formatRoRelative(t.lastReplyAt)}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
