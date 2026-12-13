'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bell, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { fetchStatusPageData } from '@/src/api/client';
import { formatRoDateTime } from '@/src/lib/time';
import { ErrorRetryState, SkeletonList, StatusText } from '@/src/components/ui/CommonUI';

export default function StatusPage() {
  const [subscribed, setSubscribed] = useState(false);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['status-page'],
    queryFn: fetchStatusPageData,
    refetchInterval: 5000,
  });

  if (isLoading) return <div className="max-w-6xl mx-auto px-4 py-8"><SkeletonList count={4} /></div>;
  if (isError || !data) return <div className="max-w-6xl mx-auto px-4 py-8"><ErrorRetryState onRetry={() => refetch()} /></div>;

  const openIncidents = data.incidents.filter((i) => i.status !== 'resolved');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display text-3xl sm:text-4xl font-bold">Status servicii CS Romania</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {openIncidents.length === 0
              ? 'Toate sistemele funcționează normal.'
              : `${openIncidents.length} incidente sau lucrări de mentenanță active.`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setSubscribed((v) => !v);
            toast.success(subscribed ? 'Te-ai dezabonat de la alertele de status.' : 'Abonat la notificările de status (mock).');
          }}
          className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs self-start sm:self-auto"
        >
          {subscribed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
          {subscribed ? 'Abonat la actualizări' : 'Abonează-te la status'}
        </button>
      </div>

      {/* Platform Core Services */}
      <section className="cs-card p-5 space-y-3">
        <h2 className="font-display text-xl font-bold">Website și forum</h2>
        <div className="divide-y divide-[var(--border-subtle)] text-sm">
          {data.platformServices.map((svc) => (
            <div key={svc.name} className="py-3 flex items-center justify-between gap-3">
              <span className="font-medium">{svc.name}</span>
              <div className="flex items-center gap-4">
                <span className="font-mono text-xs tabular-nums text-[var(--text-muted)]">{svc.uptimePct}% uptime</span>
                <StatusText status={svc.status} live />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Monitoring Nodes & Game Servers */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-bold">Noduri de monitorizare și servere</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.nodes.map((node) => {
            const nodeServers = data.servers.filter((s) => s.nodeId === node.id);
            return (
              <div key={node.id} className="cs-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-base">{node.name}</h3>
                    <div className="text-xs text-[var(--text-muted)] font-mono">
                      {node.region} · {node.uptimePct}% uptime · {node.capabilities.join(', ').toUpperCase()}
                    </div>
                  </div>
                  <StatusText status={node.status} live />
                </div>

                <div className="divide-y divide-[var(--border-subtle)] text-xs">
                  {nodeServers.slice(0, 6).map((srv) => (
                    <div key={srv.id} className="py-2 flex items-center justify-between gap-2">
                      <span className="truncate text-[var(--text-secondary)]">{srv.name}</span>
                      <StatusText status={srv.status} />
                    </div>
                  ))}
                  {nodeServers.length === 0 && (
                    <p className="py-2 text-[var(--text-muted)]">Nod de monitorizare activ, fără servere publice asociate.</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Incident Timeline */}
      <section className="cs-card p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Cronologie incidente</h2>
        <div className="space-y-4">
          {data.incidents.map((inc) => (
            <div key={inc.id} className="p-4 rounded bg-[var(--bg-elevated)] space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-sm text-[var(--text-primary)]">{inc.title}</span>
                <span className="font-mono uppercase text-[var(--accent)]">{inc.status} · {inc.severity}</span>
              </div>
              <div className="text-[var(--text-muted)]">{inc.serverName} · {formatRoDateTime(inc.createdAt)}</div>
              <ul className="space-y-1 pt-2 border-t border-[var(--border-subtle)] text-[var(--text-secondary)]">
                {inc.updates.map((u, idx) => (
                  <li key={idx}>
                    <span className="font-mono text-[var(--text-muted)] mr-2">{formatRoDateTime(u.at)}:</span>
                    {u.message}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
