'use client';

import React, { useState } from 'react';
import { toast } from 'sonner';
import {
  adminAddWarning,
  adminBanMember,
  adminCommunityServerDecision,
  adminCreateAlertRule,
  adminCreateIncident,
  adminOverrideServerStatus,
  adminResolveIncident,
  adminUnbanMember,
  adminUpdateMemberRole,
} from '@/src/api/client';
import { canBanTarget, isMemberBanned, type BanDurationPreset } from '@/src/lib/domain-rules';
import { formatRoDateTime } from '@/src/lib/time';
import type {
  AlertRule,
  Member,
  Role,
  ServerEntry,
  ServerIncident,
} from '@/src/types/domain';
import { StatusText } from '@/src/components/ui/CommonUI';

/* -------------------------------------------------------------------------- */
/* 4. Members Management                                                      */
/* -------------------------------------------------------------------------- */
export function AdminMembersSection({
  members,
  actorRole,
  staffUsername,
  onMutated,
}: {
  members: Member[];
  actorRole: Role;
  staffUsername: string;
  onMutated: () => void;
}) {
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(members[2]?.id ?? '');
  const [warnReason, setWarnReason] = useState('');
  const [banPreset, setBanPreset] = useState<BanDurationPreset>('7d');
  const [banReason, setBanReason] = useState('Încălcare regulament forum');

  const filtered = members.filter((m) =>
    !search.trim() || `${m.username} ${m.displayName}`.toLowerCase().includes(search.toLowerCase())
  );
  const selected = members.find((m) => m.id === selectedId) ?? filtered[0];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-7 cs-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Membri ({members.length})</h2>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Caută utilizator…"
            className="cs-input px-3 py-1.5 text-xs w-48"
          />
        </div>
        <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)] sticky top-0 bg-[var(--bg-surface)]">
              <tr>
                <th className="py-2 pr-3">Utilizator</th>
                <th className="py-2 px-2">Grup</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 px-2 text-right">Postări</th>
                <th className="py-2 pl-2 text-right">Avert.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.slice(0, 40).map((m) => {
                const banned = isMemberBanned(m);
                return (
                  <tr
                    key={m.id}
                    onClick={() => setSelectedId(m.id)}
                    className={`cursor-pointer ${selected?.id === m.id ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/40'}`}
                  >
                    <td className="py-2.5 pr-3 font-semibold">{m.username}</td>
                    <td className="py-2.5 px-2 capitalize">{m.role}</td>
                    <td className="py-2.5 px-2">
                      <span className={banned ? 'text-[var(--danger)] font-semibold' : 'text-[var(--success)]'}>
                        {banned ? 'Suspendat' : 'Activ'}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono tabular-nums">{m.postCount}</td>
                    <td className="py-2.5 pl-2 text-right font-mono tabular-nums">{m.warnings.length}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div className="lg:col-span-5 cs-card p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-xl font-bold">{selected.username}</h3>
              <p className="text-[var(--text-muted)] font-mono">Mock IP (vizibil doar staff): {selected.privateLastIp}</p>
            </div>
            <select
              disabled={actorRole !== 'admin'}
              value={selected.role}
              onChange={async (e) => {
                await adminUpdateMemberRole(selected.id, e.target.value as Exclude<Role, 'guest'>, staffUsername);
                onMutated();
                toast.success('Rol actualizat.');
              }}
              className="cs-input px-2.5 py-1.5 text-xs"
            >
              <option value="member">Member</option>
              <option value="moderator">Moderator</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
            <h4 className="font-semibold text-[var(--text-primary)]">Avertismente ({selected.warnings.length})</h4>
            {selected.warnings.map((w) => (
              <div key={w.id} className="p-2 rounded bg-[var(--bg-elevated)]">
                <div>{w.reason}</div>
                <div className="text-[11px] text-[var(--text-muted)]">{w.issuedBy} · {formatRoDateTime(w.createdAt)}</div>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                value={warnReason}
                onChange={(e) => setWarnReason(e.target.value)}
                placeholder="Motiv avertisment nou…"
                className="cs-input flex-1 px-2.5 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!warnReason.trim()) return;
                  await adminAddWarning(selected.id, warnReason, staffUsername);
                  setWarnReason('');
                  onMutated();
                  toast.success('Avertisment adăugat.');
                }}
                className="cs-btn-secondary px-3 py-1.5"
              >
                Emite
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[var(--border-subtle)]">
            <h4 className="font-semibold text-[var(--text-primary)]">Suspendare cont (Ban)</h4>
            {!canBanTarget(actorRole, selected.role) ? (
              <p className="text-[var(--text-muted)]">
                Nu ai permisiunea de a suspenda acest rol (moderatorii nu pot bana admini).
              </p>
            ) : isMemberBanned(selected) ? (
              <button
                type="button"
                onClick={async () => {
                  await adminUnbanMember(selected.id, staffUsername);
                  onMutated();
                  toast.success(`Suspendare ridicată pentru ${selected.username}.`);
                }}
                className="cs-btn-secondary px-4 py-2 text-[var(--success)]"
              >
                Ridică suspendarea
              </button>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <select
                    value={banPreset}
                    onChange={(e) => setBanPreset(e.target.value as BanDurationPreset)}
                    className="cs-input px-2.5 py-1.5"
                  >
                    <option value="1d">1 zi</option>
                    <option value="7d">7 zile</option>
                    <option value="permanent">Permanent</option>
                  </select>
                  <input
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    className="cs-input flex-1 px-2.5 py-1.5"
                  />
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminBanMember(selected.id, banPreset, banReason, staffUsername);
                    onMutated();
                    toast.success(`${selected.username} a fost suspendat (${banPreset}).`);
                  }}
                  className="cs-btn-primary px-4 py-2 text-xs"
                >
                  Aplică ban
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Servers, Alert Rules & Incident Management                              */
/* -------------------------------------------------------------------------- */
export function AdminServersSection({
  servers,
  alertRules,
  incidents,
  staffUsername,
  onMutated,
}: {
  servers: ServerEntry[];
  alertRules: AlertRule[];
  incidents: ServerIncident[];
  staffUsername: string;
  onMutated: () => void;
}) {
  const [ruleServerId, setRuleServerId] = useState(servers[0]?.id ?? '');
  const [ruleCondition, setRuleCondition] = useState<AlertRule['condition']>('zero_players');
  const [ruleMinutes, setRuleMinutes] = useState(30);
  const [incTitle, setIncTitle] = useState('');

  return (
    <div className="space-y-6">
      <div className="cs-card p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Toate serverele ({servers.length}) — Suprascriere status</h2>
        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)] sticky top-0 bg-[var(--bg-surface)]">
              <tr>
                <th className="py-2 pr-3">Server</th>
                <th className="py-2 px-2">Adresă</th>
                <th className="py-2 px-2">Tip</th>
                <th className="py-2 px-2">Status</th>
                <th className="py-2 pl-2 text-right">Override</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {servers.slice(0, 25).map((s) => (
                <tr key={s.id}>
                  <td className="py-2 pr-3 font-medium">{s.name}</td>
                  <td className="py-2 px-2 font-mono">{s.ip}:{s.port}</td>
                  <td className="py-2 px-2 uppercase">{s.source}</td>
                  <td className="py-2 px-2"><StatusText status={s.status} /></td>
                  <td className="py-2 pl-2 text-right">
                    <select
                      value={s.status}
                      onChange={async (e) => {
                        await adminOverrideServerStatus(s.id, e.target.value as ServerEntry['status'], staffUsername);
                        onMutated();
                        toast.success(`Status actualizat pentru ${s.name}.`);
                      }}
                      className="cs-input px-2 py-1 text-xs"
                    >
                      <option value="online">Online</option>
                      <option value="offline">Offline</option>
                      <option value="maintenance">Mentenanță</option>
                      <option value="inactive">Inactiv</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Alert Rules Builder */}
        <div className="cs-card p-5 space-y-4 text-xs">
          <h3 className="font-display text-lg font-bold">Reguli de alertă automată</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select value={ruleServerId} onChange={(e) => setRuleServerId(e.target.value)} className="cs-input px-2.5 py-1.5">
              {servers.slice(0, 12).map((s) => (
                <option key={s.id} value={s.id}>{s.name.slice(0, 22)}</option>
              ))}
            </select>
            <select
              value={ruleCondition}
              onChange={(e) => setRuleCondition(e.target.value as AlertRule['condition'])}
              className="cs-input px-2.5 py-1.5"
            >
              <option value="zero_players">0 jucători timp de</option>
              <option value="offline">Offline timp de</option>
              <option value="high_ping">Ping &gt; 100ms timp de</option>
            </select>
            <div className="flex gap-1.5">
              <input
                type="number"
                min={1}
                value={ruleMinutes}
                onChange={(e) => setRuleMinutes(Number(e.target.value))}
                className="cs-input w-20 px-2 py-1.5 font-mono"
              />
              <button
                type="button"
                onClick={async () => {
                  await adminCreateAlertRule(
                    { serverId: ruleServerId, condition: ruleCondition, thresholdMinutes: ruleMinutes, enabled: true },
                    staffUsername
                  );
                  onMutated();
                  toast.success('Regulă de alertă adăugată.');
                }}
                className="cs-btn-primary px-3 py-1.5"
              >
                Adaugă
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {alertRules.map((r) => (
              <div key={r.id} className="py-2 flex justify-between">
                <span>
                  {r.condition === 'zero_players'
                    ? `0 jucători timp de ${r.thresholdMinutes} min`
                    : r.condition === 'offline'
                      ? `Offline timp de ${r.thresholdMinutes} min`
                      : `Ping ridicat timp de ${r.thresholdMinutes} min`}
                </span>
                <span className="font-mono text-[var(--success)]">Activă</span>
              </div>
            ))}
          </div>
        </div>

        {/* Incident Management (updates /status) */}
        <div className="cs-card p-5 space-y-4 text-xs">
          <h3 className="font-display text-lg font-bold">Administrare incidente (pagina Status)</h3>
          <div className="flex gap-2">
            <input
              value={incTitle}
              onChange={(e) => setIncTitle(e.target.value)}
              placeholder="Descriere incident nou…"
              className="cs-input flex-1 px-3 py-1.5"
            />
            <button
              type="button"
              onClick={async () => {
                if (!incTitle.trim()) return;
                const srv = servers.find((s) => s.id === ruleServerId) ?? servers[0];
                await adminCreateIncident(
                  { serverId: srv.id, serverName: srv.name, title: incTitle.trim(), severity: 'major' },
                  staffUsername
                );
                setIncTitle('');
                onMutated();
                toast.success('Incident publicat pe pagina Status.');
              }}
              className="cs-btn-primary px-3.5 py-1.5"
            >
              Deschide
            </button>
          </div>

          <div className="space-y-2">
            {incidents.slice(0, 6).map((inc) => (
              <div key={inc.id} className="p-2.5 rounded bg-[var(--bg-elevated)] flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">{inc.title}</div>
                  <div className="text-[var(--text-muted)]">{inc.serverName} · {inc.status}</div>
                </div>
                {inc.status !== 'resolved' && (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminResolveIncident(inc.id, staffUsername);
                      onMutated();
                      toast.success('Incident marcat ca rezolvat.');
                    }}
                    className="cs-btn-secondary px-2.5 py-1 text-[var(--success)] shrink-0"
                  >
                    Rezolvă
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Community Server Approval Queue                                         */
/* -------------------------------------------------------------------------- */
export function AdminCommunityQueueSection({
  servers,
  staffUsername,
  onMutated,
}: {
  servers: ServerEntry[];
  staffUsername: string;
  onMutated: () => void;
}) {
  const [reasonByServer, setReasonByServer] = useState<Record<string, string>>({});
  const queue = servers.filter(
    (s) => s.source === 'community' && (s.verificationStatus !== 'verified' || s.hiddenByReports)
  );

  return (
    <div className="space-y-6">
      <div className="cs-card p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Coadă aprobare servere comunitate ({queue.length})</h2>
        {queue.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">Toate serverele comunitare au fost procesate.</p>
        ) : (
          <div className="space-y-3">
            {queue.map((srv) => (
              <div key={srv.id} className="p-4 rounded bg-[var(--bg-elevated)] space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-[var(--text-primary)]">{srv.name}</div>
                    <div className="font-mono text-[var(--text-muted)]">
                      {srv.ip}:{srv.port} · de {srv.ownerUsername} · rapoarte: {srv.reportCount}
                    </div>
                  </div>
                  <StatusText status={srv.verificationStatus} />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={reasonByServer[srv.id] ?? ''}
                    onChange={(e) => setReasonByServer((p) => ({ ...p, [srv.id]: e.target.value }))}
                    placeholder="Motiv respingere / blocare (opțional)…"
                    className="cs-input flex-1 px-2.5 py-1.5"
                  />
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminCommunityServerDecision(srv.id, 'approve', '', staffUsername);
                        onMutated();
                        toast.success('Server aprobat și publicat.');
                      }}
                      className="cs-btn-primary px-3 py-1.5"
                    >
                      Aprobă
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminCommunityServerDecision(srv.id, 'reject', reasonByServer[srv.id] ?? '', staffUsername);
                        onMutated();
                        toast.info('Server respins.');
                      }}
                      className="cs-btn-secondary px-3 py-1.5"
                    >
                      Respinge
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await adminCommunityServerDecision(srv.id, 'ban', reasonByServer[srv.id] ?? '', staffUsername);
                        onMutated();
                        toast.error(`Server banat și ${srv.ip}:${srv.port} blocat permanent.`);
                      }}
                      className="cs-btn-secondary px-3 py-1.5 text-[var(--danger)]"
                    >
                      Ban + Blochează IP
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
