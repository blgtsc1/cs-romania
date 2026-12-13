import type { QueryClient } from '@tanstack/react-query';
import { getMockDb } from '@/src/api/client';
import { simEventBus } from '@/src/sim/eventBus';
import {
  computeTargetPlayerCount,
  evaluateServerHealthTick,
} from '@/src/lib/domain-rules';
import { getBucharestHour } from '@/src/lib/time';
import type { KillFeedEvent, ServerEntry } from '@/src/types/domain';

const WEAPONS = ['AK-47', 'M4A1', 'AWP', 'Desert Eagle', 'USP', 'FAMAS', 'MP5'];

let timerId: ReturnType<typeof setTimeout> | null = null;
let tickCounter = 0;

export function startSimulationEngine(queryClient: QueryClient): () => void {
  if (timerId) {
    clearTimeout(timerId);
    timerId = null;
  }

  const runTick = () => {
    tickCounter += 1;
    const db = getMockDb();
    const hourRo = getBucharestHour();

    // 1. Pick 3 servers to nudge player counts / ping / occasional map rotation
    const verified = db.servers.filter((s) => s.verificationStatus === 'verified');
    for (let i = 0; i < 3 && verified.length > 0; i++) {
      const idx = (tickCounter * 3 + i * 5) % verified.length;
      const srv = verified[idx];

      // Occasional simulated failure / recovery (very low rate so servers feel stable but alive)
      const shouldFail = srv.source === 'staff' && tickCounter % 18 === 0 && i === 0;
      const shouldRecover = srv.status === 'offline' && tickCounter % 7 === 0;

      if (shouldFail || shouldRecover || srv.consecutiveFailures > 0) {
        const prevStatus = srv.status;
        const health = evaluateServerHealthTick({
          source: srv.source,
          consecutiveFailures: srv.consecutiveFailures,
          failedThisTick: shouldFail && !shouldRecover,
          offlineSince: srv.offlineSince,
        });
        srv.status = health.status;
        srv.consecutiveFailures = health.consecutiveFailures;
        srv.offlineSince = health.offlineSince;

        if (prevStatus !== 'offline' && srv.status === 'offline') {
          const inc = {
            id: `inc-sim-${Date.now()}`,
            serverId: srv.id,
            serverName: srv.name,
            title: '3 eșecuri consecutive de interogare detectate automat',
            severity: 'major' as const,
            status: 'open' as const,
            createdAt: new Date().toISOString(),
            updates: [{ at: new Date().toISOString(), message: 'Server marcat offline de motorul de monitorizare.' }],
          };
          db.incidents.unshift(inc);
          simEventBus.emit('incidentOpened', inc);
        } else if (prevStatus === 'offline' && srv.status === 'online') {
          const openInc = db.incidents.find((inc) => inc.serverId === srv.id && inc.status !== 'resolved');
          if (openInc) {
            openInc.status = 'resolved';
            openInc.resolvedAt = new Date().toISOString();
            simEventBus.emit('incidentResolved', {
              incidentId: openInc.id,
              serverId: srv.id,
              resolvedAt: openInc.resolvedAt,
            });
          }
          const notif = {
            id: `notif-sim-${Date.now()}`,
            type: 'server_alert' as const,
            title: `Serverul ${srv.name.split('—')[0].trim()} a revenit online`,
            body: 'Monitorizarea confirmă răspuns UDP normal și latență stabilă.',
            href: `/servere/${srv.id}`,
            createdAt: new Date().toISOString(),
            read: false,
          };
          db.notifications.unshift(notif);
          simEventBus.emit('notification', notif);
        }
      }

      if (srv.status === 'online') {
        const target = computeTargetPlayerCount(srv.maxPlayers, hourRo, (Math.random() - 0.5) * 0.14);
        const delta = Math.sign(target - srv.playersOnline) * Math.min(2, Math.abs(target - srv.playersOnline));
        const noise = Math.floor(Math.random() * 3) - 1;
        srv.playersOnline = Math.max(0, Math.min(srv.maxPlayers, srv.playersOnline + delta + noise));
        srv.ping = Math.max(8, Math.min(68, srv.ping + Math.floor(Math.random() * 5) - 2));
        srv.latencyHistory = [...srv.latencyHistory.slice(1), srv.ping];

        // Occasional map rotation
        if (srv.game !== 'ts3' && srv.mapPool.length > 1 && tickCounter % 12 === 0 && i === 1) {
          const nextMap = srv.mapPool[(srv.mapPool.indexOf(srv.currentMap) + 1) % srv.mapPool.length];
          srv.currentMap = nextMap;
          srv.mapHistory.unshift({
            map: nextMap,
            startedAt: new Date().toISOString(),
            durationMin: 0,
            peakPlayers: srv.playersOnline,
          });
          srv.logs.unshift({
            id: `log-map-${Date.now()}`,
            at: new Date().toISOString(),
            level: 'info',
            message: `Schimbare automată hartă → ${nextMap}.`,
          });
        }
      } else {
        srv.playersOnline = 0;
      }

      simEventBus.emit('serverUpdated', {
        serverId: srv.id,
        playersOnline: srv.playersOnline,
        ping: srv.ping,
        currentMap: srv.currentMap,
        status: srv.status,
        consecutiveFailures: srv.consecutiveFailures,
      });
    }

    // 2. Emit live kill feed event
    const activeGameServers = db.servers.filter((s) => s.status === 'online' && s.game !== 'ts3');
    if (activeGameServers.length > 0) {
      const picked = activeGameServers[tickCounter % activeGameServers.length];
      const killer = db.members[(tickCounter * 7 + 3) % db.members.length].username;
      const victim = db.members[(tickCounter * 11 + 8) % db.members.length].username;
      const kf: KillFeedEvent = {
        id: `kf-${Date.now()}`,
        serverName: picked.name.split('—')[0].trim(),
        killer,
        victim,
        weapon: WEAPONS[tickCounter % WEAPONS.length],
        headshot: tickCounter % 3 !== 0,
        at: new Date().toISOString(),
      };
      db.killFeed.unshift(kf);
      if (db.killFeed.length > 30) db.killFeed.pop();
      simEventBus.emit('killFeed', kf);
    }

    // 3. Nudge hosting node telemetry
    db.nodes.forEach((n) => {
      if (n.status === 'online') {
        n.cpuPct = Math.max(12, Math.min(89, n.cpuPct + Math.floor(Math.random() * 5) - 2));
        n.ramPct = Math.max(20, Math.min(92, n.ramPct + Math.floor(Math.random() * 3) - 1));
      }
    });

    // 4. Push live updates into TanStack Query cache via setQueryData
    queryClient.setQueryData<ServerEntry[]>(['servers'], (old) => {
      if (!old) return old;
      return db.servers.filter((s) => s.verificationStatus === 'verified' && !s.hiddenByReports);
    });

    queryClient.setQueryData(['overview'], (old: Record<string, unknown> | undefined) => {
      if (!old) return old;
      const vis = db.servers.filter((s) => s.verificationStatus === 'verified' && !s.hiddenByReports);
      const playersOnline = vis.reduce((sum, s) => sum + (s.status === 'online' ? s.playersOnline : 0), 0);
      return {
        ...old,
        stats: {
          ...(old.stats as Record<string, unknown>),
          playersOnline,
        },
        topServers: [...vis]
          .filter((s) => s.status === 'online')
          .sort((a, b) => b.playersOnline - a.playersOnline)
          .slice(0, 6),
        killFeed: db.killFeed.slice(0, 14),
      };
    });

    // Schedule next tick in 3 to 5 seconds
    const nextDelay = 3000 + Math.floor(Math.random() * 2000);
    timerId = setTimeout(runTick, nextDelay);
  };

  timerId = setTimeout(runTick, 3500);

  return () => {
    if (timerId) {
      clearTimeout(timerId);
      timerId = null;
    }
  };
}
