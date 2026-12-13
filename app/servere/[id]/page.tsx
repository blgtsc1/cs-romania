'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Copy,
  Edit3,
  ExternalLink,
  Flag,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { fetchServerById, getMockDb, reportTarget } from '@/src/api/client';
import { MAP_GRADIENTS } from '@/src/data/seed';
import { ro } from '@/src/i18n/ro';
import { formatRoDateTime } from '@/src/lib/time';
import { useAppStore } from '@/src/store/useAppStore';
import { EmptyState, ErrorRetryState, SkeletonCard, StatusText } from '@/src/components/ui/CommonUI';
import { ActivityHeatmap7d, LatencySparkline, UptimeBar90 } from '@/src/components/ui/Visualizations';

export default function ServerDetailPage() {
  const params = useParams<{ id: string }>();
  const serverId = params.id;
  const session = useAppStore((s) => s.session);

  const [aiResult, setAiResult] = useState<{
    summary: string;
    causes: string[];
    fixes: string[];
    offlineMode: boolean;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const { data: server, isLoading, isError, refetch } = useQuery({
    queryKey: ['server', serverId],
    queryFn: () => fetchServerById(serverId),
    refetchInterval: 5000,
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      reportTarget({
        targetType: 'server',
        targetId: server!.id,
        targetLabel: server!.name,
        reporterUsername: session?.username ?? 'vizitator',
        reason: 'Raport trimis din pagina de detalii server',
        excerpt: `${server!.ip}:${server!.port} · status ${server!.status}`,
      }),
    onSuccess: () => toast.success('Raportul a fost înregistrat pentru verificare.'),
  });

  const handleTroubleshoot = async () => {
    if (!server) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'troubleshoot_server',
          payload: {
            serverName: server.name,
            logs: server.logs.slice(0, 30).map((l) => `[${l.level}] ${l.message}`),
          },
        }),
      });
      const data = await res.json();
      setAiResult(data);
    } catch {
      toast.error('Eroare la analiza jurnalelor serverului.');
    } finally {
      setAiLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 space-y-4">
        <SkeletonCard rows={4} />
        <SkeletonCard rows={5} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8">
        <ErrorRetryState onRetry={() => refetch()} />
      </div>
    );
  }

  if (!server) {
    return (
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8">
        <EmptyState
          title="Serverul nu a fost găsit"
          action={<Link href="/servere" className="cs-btn-primary px-4 py-2 text-xs">Înapoi la director</Link>}
        />
      </div>
    );
  }

  const isOwner = Boolean(session && server.source === 'community' && server.ownerId === session.userId);
  const incidents = getMockDb().incidents.filter((i) => i.serverId === server.id);

  return (
    <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 space-y-6">
      <Link href="/servere" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)]">
        <ArrowLeft className="w-3.5 h-3.5" />
        Înapoi la directorul de servere
      </Link>

      {/* Live Status Header */}
      <div className="cs-card overflow-hidden">
        <div
          className="p-6 text-white relative"
          style={{ background: MAP_GRADIENTS[server.currentMap] ?? MAP_GRADIENTS.de_dust2 }}
        >
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
                <StatusText status={server.status} live />
                <span>·</span>
                <span className="uppercase font-mono">{server.game}</span>
                <span>·</span>
                <span>{server.region}</span>
                {server.source === 'community' && (
                  <>
                    <span>·</span>
                    <span>Comunitate ({server.ownerUsername})</span>
                  </>
                )}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold">{server.name}</h1>
              <p className="text-sm text-white/80 max-w-2xl">{server.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  const cmd = server.game === 'ts3' ? `ts3server://${server.ip}?port=${server.port}` : `connect ${server.ip}:${server.port}`;
                  navigator.clipboard?.writeText(cmd);
                  toast.success(`Copiat: ${cmd}`);
                }}
                className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                {server.ip}:{server.port}
              </button>
              <a
                href={server.game === 'ts3' ? `ts3server://${server.ip}?port=${server.port}` : `steam://connect/${server.ip}:${server.port}`}
                className="px-3 py-2 text-xs rounded-[var(--radius-btn)] bg-white/15 hover:bg-white/25 text-white inline-flex items-center gap-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {server.game === 'ts3' ? 'Deschide TS3' : 'Steam'}
              </a>
              <button
                type="button"
                onClick={handleTroubleshoot}
                disabled={aiLoading}
                className="px-3 py-2 text-xs rounded-[var(--radius-btn)] bg-white/15 hover:bg-white/25 text-white inline-flex items-center gap-1.5"
              >
                {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                {ro.servers.aiAssistant}
              </button>
              <button
                type="button"
                onClick={() => reportMutation.mutate()}
                className="px-3 py-2 text-xs rounded-[var(--radius-btn)] bg-white/15 hover:bg-red-500/70 text-white inline-flex items-center gap-1.5"
              >
                <Flag className="w-3.5 h-3.5" />
                {ro.servers.report}
              </button>
              {isOwner && (
                <Link
                  href="/cont/servere-comunitate"
                  className="px-3 py-2 text-xs rounded-[var(--radius-btn)] bg-amber-500 text-black font-semibold inline-flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editează
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-[var(--border-subtle)] p-4">
          <div className="px-3 py-1">
            <div className="text-xs text-[var(--text-muted)]">Jucători / Sloturi</div>
            <div className="text-lg font-mono font-bold tabular-nums">
              {server.playersOnline} / {server.maxPlayers}
            </div>
          </div>
          <div className="px-3 py-1">
            <div className="text-xs text-[var(--text-muted)]">Hartă curentă</div>
            <div className="text-lg font-mono font-bold">{server.currentMap}</div>
          </div>
          <div className="px-3 py-1">
            <div className="text-xs text-[var(--text-muted)]">Latență medie</div>
            <div className="flex items-center gap-3">
              <span className="text-lg font-mono font-bold tabular-nums">{server.ping} ms</span>
              <LatencySparkline data={server.latencyHistory} width={72} height={22} />
            </div>
          </div>
          <div className="px-3 py-1">
            <div className="text-xs text-[var(--text-muted)]">Mod / FPS</div>
            <div className="text-lg font-mono font-bold">
              {server.game === 'ts3' ? `TS3 ${server.ts3Version ?? '3.13'}` : `${server.fps ?? 1000} FPS`}
            </div>
          </div>
        </div>
      </div>

      {/* AI Troubleshooting Panel */}
      {aiResult && (
        <div className="cs-card p-5 space-y-3 border-[var(--accent)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              Diagnostic AI jurnale server
            </h2>
            <span className="text-xs text-[var(--text-muted)]">
              {aiResult.offlineMode ? ro.forum.offlineAiLabel : ro.forum.aiGeneratedBadge}
            </span>
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{aiResult.summary}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-1.5">
              <h3 className="font-semibold text-[var(--text-primary)]">Cauze probabile</h3>
              <ul className="list-disc list-inside space-y-1 text-[var(--text-secondary)]">
                {aiResult.causes.map((c, idx) => <li key={idx}>{c}</li>)}
              </ul>
            </div>
            <div className="space-y-1.5">
              <h3 className="font-semibold text-[var(--text-primary)]">Soluții recomandate</h3>
              <ul className="list-disc list-inside space-y-1 text-[var(--text-secondary)]">
                {aiResult.fixes.map((f, idx) => <li key={idx}>{f}</li>)}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Charts Row: 24h Area Chart + 90-cell Uptime Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 cs-card p-5 space-y-4">
          <div>
            <h2 className="font-display text-xl font-bold">Activitate jucători (ultimele 24 ore)</h2>
            <p className="text-xs text-[var(--text-muted)]">Interval orar Europe/Bucharest</p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={server.players24h}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="hour" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} interval={3} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="players"
                  name="Jucători"
                  stroke="var(--accent)"
                  fill="var(--accent)"
                  fillOpacity={0.2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 cs-card p-5 space-y-5">
          <div>
            <h2 className="font-display text-xl font-bold">Disponibilitate 90 de zile</h2>
            <p className="text-xs text-[var(--text-muted)]">Verificare continuă din 3 noduri europene</p>
          </div>
          <UptimeBar90 days={server.uptime90d} />

          <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
            <h3 className="text-sm font-semibold">Incidente recente</h3>
            {incidents.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Niciun incident raportat recent pentru acest server.</p>
            ) : (
              <div className="space-y-2">
                {incidents.map((inc) => (
                  <div key={inc.id} className="text-xs p-2.5 rounded bg-[var(--bg-elevated)] space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[var(--text-primary)]">{inc.title}</span>
                      <span className="text-[var(--text-muted)]">{inc.status}</span>
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)]">{formatRoDateTime(inc.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 7-day Heatmap & Map History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 cs-card p-5 space-y-3">
          <div>
            <h2 className="font-display text-xl font-bold">Hartă termică 7 zile (zi × oră)</h2>
            <p className="text-xs text-[var(--text-muted)]">Vârfuri de activitate 19:00–23:00 (Europe/Bucharest)</p>
          </div>
          <ActivityHeatmap7d matrix={server.heatmap7d} />
        </div>

        <div className="lg:col-span-4 cs-card p-5 space-y-3">
          <h2 className="font-display text-xl font-bold">Istoric rotație hărți</h2>
          {server.mapHistory.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)]">Acest server folosește un mediu constant (TeamSpeak 3 / map fix).</p>
          ) : (
            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              {server.mapHistory.map((m, idx) => (
                <div key={idx} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-mono font-semibold text-[var(--text-primary)]">{m.map}</div>
                    <div className="text-[var(--text-muted)]">{formatRoDateTime(m.startedAt)}</div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div>{m.peakPlayers} max</div>
                    <div className="text-[var(--text-muted)]">{m.durationMin} min</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Live Players Table */}
      <div className="cs-card p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">
          {server.game === 'ts3' ? `Clienți conectați (${server.ts3Clients?.length ?? 0})` : `Jucători conectați (${server.playerList.length})`}
        </h2>
        {server.game === 'ts3' ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-xs">
            {(server.ts3Clients ?? []).map((c) => (
              <div key={c.clid} className="p-3 rounded bg-[var(--bg-elevated)] flex items-center justify-between">
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">{c.nickname}</span>
                  <span className="block text-[var(--text-muted)]">{c.group}</span>
                </div>
                <span className="font-mono tabular-nums text-[var(--text-muted)]">{c.ping} ms</span>
              </div>
            ))}
          </div>
        ) : server.playerList.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Niciun jucător conectat în acest moment.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                <tr>
                  <th className="py-2 pr-4">Jucător</th>
                  <th className="py-2 px-3">Rang</th>
                  <th className="py-2 px-3 text-right">Scor</th>
                  <th className="py-2 px-3 text-right">K / D</th>
                  <th className="py-2 px-3 text-right">Ping</th>
                  <th className="py-2 pl-3 text-right">Timp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {server.playerList.slice(0, 20).map((p) => (
                  <tr key={p.id} className="hover:bg-[var(--bg-elevated)]/60">
                    <td className="py-2 pr-4 font-medium text-[var(--text-primary)]">{p.name}</td>
                    <td className="py-2 px-3 text-xs text-[var(--text-muted)]">{p.rank}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{p.score}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{p.kills} / {p.deaths}</td>
                    <td className="py-2 px-3 text-right font-mono tabular-nums">{p.ping} ms</td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
                      {p.connectedMinutes}m
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
