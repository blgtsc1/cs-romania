'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CheckCheck } from 'lucide-react';
import { fetchNotifications } from '@/src/api/client';
import { formatRoDateTime } from '@/src/lib/time';
import { useAppStore } from '@/src/store/useAppStore';
import type { NotificationItem } from '@/src/types/domain';
import { EmptyState, SkeletonList } from '@/src/components/ui/CommonUI';

const TYPE_LABELS: Record<NotificationItem['type'], string> = {
  mention: 'Mențiune',
  reply: 'Răspuns',
  reaction: 'Reacție',
  moderation: 'Moderare',
  server_alert: 'Alertă server',
};

export default function NotificationsPage() {
  const [filter, setFilter] = useState<'all' | NotificationItem['type']>('all');
  const readIds = useAppStore((s) => s.readNotificationIds);
  const markRead = useAppStore((s) => s.markNotificationRead);
  const markAllRead = useAppStore((s) => s.markAllNotificationsRead);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
  });

  const filtered = items.filter((n) => filter === 'all' || n.type === filter);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Notificări</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Alerte servere, răspunsuri pe forum, mențiuni, reacții și decizii de moderare.
          </p>
        </div>
        <button
          type="button"
          onClick={() => markAllRead(items.map((n) => n.id))}
          className="cs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs self-start sm:self-auto"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          Marchează toate ca citite
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['all', 'server_alert', 'reply', 'mention', 'reaction', 'moderation'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className={`px-3 py-1.5 text-xs rounded-[var(--radius-btn)] border ${
              filter === t
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {t === 'all' ? 'Toate' : TYPE_LABELS[t]}
          </button>
        ))}
      </div>

      {isLoading ? (
        <SkeletonList count={5} />
      ) : filtered.length === 0 ? (
        <EmptyState title="Nicio notificare în această categorie" />
      ) : (
        <div className="cs-card divide-y divide-[var(--border-subtle)]">
          {filtered.map((n) => {
            const unread = !n.read && !readIds.includes(n.id);
            return (
              <Link
                key={n.id}
                href={n.href}
                onClick={() => markRead(n.id)}
                className="block p-4 hover:bg-[var(--bg-elevated)]/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                      <span className="text-[var(--accent)] font-medium">{TYPE_LABELS[n.type]}</span>
                      <span>·</span>
                      <span>{formatRoDateTime(n.createdAt)}</span>
                    </div>
                    <h2 className={`text-sm ${unread ? 'font-bold text-[var(--text-primary)]' : 'font-medium text-[var(--text-secondary)]'}`}>
                      {n.title}
                    </h2>
                    <p className="text-xs text-[var(--text-muted)]">{n.body}</p>
                  </div>
                  {unread && <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent)] shrink-0 mt-1" />}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
