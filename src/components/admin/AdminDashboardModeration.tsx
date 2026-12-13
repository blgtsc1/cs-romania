'use client';

import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical, Loader2, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { auth } from '@/src/firebase';
import {
  adminActionReport,
  adminReorderCategories,
  adminUpdateForumPermission,
  adminUpdateForumSettings,
} from '@/src/api/client';
import { ro } from '@/src/i18n/ro';
import { formatRoDateTime } from '@/src/lib/time';
import type {
  AuditEntry,
  Forum,
  ForumCategory,
  ForumPermissionSet,
  Member,
  ReportItem,
  Role,
  ServerEntry,
} from '@/src/types/domain';

/* -------------------------------------------------------------------------- */
/* 1. Admin Dashboard                                                         */
/* -------------------------------------------------------------------------- */
export function AdminDashboardSection({
  members,
  servers,
  reports,
  auditLog,
}: {
  members: Member[];
  servers: ServerEntry[];
  reports: ReportItem[];
  auditLog: AuditEntry[];
}) {
  const onlineNow = members.filter((m) => m.isOnline).length;
  const openReports = reports.filter((r) => r.status === 'open').length;
  const pendingComm = servers.filter((s) => s.source === 'community' && s.verificationStatus !== 'verified').length;
  const voiceClients = servers.filter((s) => s.game === 'ts3').reduce((acc, s) => acc + s.playersOnline, 0);

  const posts30d = Array.from({ length: 30 }, (_, i) => ({
    day: `Z${i + 1}`,
    posts: 42 + ((i * 17) % 58) + (i % 7 === 5 || i % 7 === 6 ? 25 : 0),
  }));

  const peak7d = ['Lun', 'Mar', 'Mie', 'Joi', 'Vin', 'Sâm', 'Dum'].map((d, i) => ({
    day: d,
    players: 340 + i * 28 + (i >= 4 ? 95 : 0),
  }));

  const uptimeServers = servers.slice(0, 8).map((s) => ({
    name: s.name.split('—')[0].trim().slice(0, 10),
    uptime: Number(((s.uptime90d.filter((d) => d === 'up').length / s.uptime90d.length) * 100).toFixed(1)),
  }));

  const kpis = [
    { label: 'Total membri', value: members.length, delta: '+6.4%' },
    { label: 'Online acum', value: onlineNow, delta: '+12.1%' },
    { label: 'Subiecte astăzi', value: 19, delta: '+8.5%' },
    { label: 'Rapoarte deschise', value: openReports, delta: openReports > 2 ? '+2' : '-1' },
    { label: 'Servere comunitare în coadă', value: pendingComm, delta: 'Verificare' },
    { label: 'Clienți voce TS3', value: voiceClients, delta: '+14.2%' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((k) => (
          <div key={k.label} className="cs-card p-4 space-y-1">
            <div className="text-xs text-[var(--text-muted)] line-clamp-1">{k.label}</div>
            <div className="text-2xl font-mono font-bold tabular-nums">{k.value}</div>
            <div className="text-[11px] font-mono text-[var(--accent)]">{k.delta}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cs-card p-5 space-y-3">
          <h3 className="font-display text-lg font-bold">Postări pe zi (ultimele 30 zile)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={posts30d}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="day" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} interval={4} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', fontSize: 12 }} />
                <Line type="monotone" dataKey="posts" name="Postări" stroke="var(--accent)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="cs-card p-5 space-y-3">
          <h3 className="font-display text-lg font-bold">Vârf jucători (ultimele 7 zile)</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={peak7d}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="day" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', fontSize: 12 }} />
                <Bar dataKey="players" name="Jucători" fill="var(--accent)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 cs-card p-5 space-y-3">
          <h3 className="font-display text-lg font-bold">Disponibilitate per server (%)</h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={uptimeServers}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} />
                <YAxis domain={[85, 100]} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                <Tooltip contentStyle={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', fontSize: 12 }} />
                <Bar dataKey="uptime" name="Uptime %" fill="var(--accent-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-6 cs-card p-5 space-y-3">
          <h3 className="font-display text-lg font-bold">Activitate recentă staff & triaj AI</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Triaj AI activ: {reports.filter((r) => r.aiTriage?.category === 'spam').length} spam ·{' '}
            {reports.filter((r) => r.aiTriage?.category === 'toxicity').length} toxicitate ·{' '}
            {reports.filter((r) => r.aiTriage?.category === 'safe').length} sigur.
          </p>
          <div className="divide-y divide-[var(--border-subtle)] text-xs">
            {auditLog.slice(0, 6).map((a) => (
              <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                <span className="truncate">
                  <strong className="text-[var(--text-primary)]">{a.staffUsername}</strong> — {a.action} ({a.target})
                </span>
                <span className="font-mono text-[11px] text-[var(--text-muted)] shrink-0">
                  {formatRoDateTime(a.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Moderation Queue with AI Triage & Bulk Actions                          */
/* -------------------------------------------------------------------------- */
export function AdminModerationSection({
  reports,
  staffUsername,
  onMutated,
}: {
  reports: ReportItem[];
  staffUsername: string;
  onMutated: () => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [triagingId, setTriagingId] = useState<string | null>(null);
  const [localTriage, setLocalTriage] = useState<Record<string, NonNullable<ReportItem['aiTriage']>>>({});

  const runAiTriage = async (rep: ReportItem) => {
    setTriagingId(rep.id);
    try {
      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'triage_report',
          payload: { reason: rep.reason, excerpt: rep.excerpt },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        toast.error(json?.error || 'Acces administrativ necesar pentru clasificarea AI.');
        return;
      }
      setLocalTriage((prev) => ({ ...prev, [rep.id]: json }));
      toast.success(`Clasificare AI finalizată: ${json.category}`);
    } catch {
      toast.error('Nu s-a putut clasifica raportul.');
    } finally {
      setTriagingId(null);
    }
  };

  const handleBulk = async (action: 'approve' | 'delete_post') => {
    for (const id of selectedIds) {
      await adminActionReport(id, action, staffUsername);
    }
    setSelectedIds([]);
    onMutated();
    toast.success(`Acțiune în bloc (${action}) aplicată.`);
  };

  const openReports = reports.filter((r) => r.status === 'open');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Coadă moderare ({openReports.length} deschise)</h2>
          <p className="text-xs text-[var(--text-muted)]">Clasificare AI structurată (spam, toxicitate, off-topic, safe) cu acțiuni rapide și în bloc.</p>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono">{selectedIds.length} selectate</span>
            <button type="button" onClick={() => handleBulk('approve')} className="cs-btn-secondary px-3 py-1.5 text-xs">
              Aprobă în bloc
            </button>
            <button type="button" onClick={() => handleBulk('delete_post')} className="cs-btn-primary px-3 py-1.5 text-xs">
              Șterge în bloc
            </button>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {reports.map((rep) => {
          const triage = localTriage[rep.id] ?? rep.aiTriage;
          const checked = selectedIds.includes(rep.id);
          return (
            <div key={rep.id} className="cs-card p-5 space-y-3">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked ? [...prev, rep.id] : prev.filter((id) => id !== rep.id)
                      )
                    }
                    className="mt-1"
                    aria-label={`Selectează raport ${rep.id}`}
                  />
                  <div className="space-y-1">
                    <div className="text-xs text-[var(--text-muted)]">
                      {rep.targetType.toUpperCase()} · raportat de <strong>{rep.reporterUsername}</strong> ·{' '}
                      {formatRoDateTime(rep.createdAt)} · status: <strong className="text-[var(--accent)]">{rep.status}</strong>
                    </div>
                    <h3 className="font-semibold text-sm text-[var(--text-primary)]">{rep.targetLabel}</h3>
                    <p className="text-xs text-[var(--warning)]">Motiv: {rep.reason}</p>
                    <blockquote className="text-xs text-[var(--text-secondary)] bg-[var(--bg-elevated)] p-2.5 rounded">
                      „{rep.excerpt}”
                    </blockquote>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={triagingId === rep.id}
                  onClick={() => runAiTriage(rep)}
                  className="cs-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs shrink-0 self-start"
                >
                  {triagingId === rep.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />}
                  Triaj AI
                </button>
              </div>

              {triage && (
                <div className="p-3 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold uppercase text-[var(--accent)] mr-2">
                      {triage.category} ({Math.round(triage.confidence * 100)}%)
                    </span>
                    <span className="text-[var(--text-secondary)]">{triage.explanation}</span>
                  </div>
                  <span className="text-[11px] font-mono text-[var(--text-muted)] shrink-0">
                    {ro.forum.aiGeneratedBadge} {triage.offlineMode ? `· ${ro.forum.offlineAiLabel}` : ''}
                  </span>
                </div>
              )}

              {rep.status === 'open' && (
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
                  <button
                    type="button"
                    onClick={async () => {
                      await adminActionReport(rep.id, 'approve', staffUsername);
                      onMutated();
                      toast.success('Conținut aprobat.');
                    }}
                    className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5"
                  >
                    <Check className="w-3.5 h-3.5 text-[var(--success)]" /> Aprobă
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminActionReport(rep.id, 'delete_post', staffUsername);
                      onMutated();
                      toast.success('Conținut eliminat.');
                    }}
                    className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Șterge postarea
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminActionReport(rep.id, 'warn', staffUsername);
                      onMutated();
                      toast.success('Avertisment emis autorului.');
                    }}
                    className="cs-btn-secondary px-3 py-1.5"
                  >
                    Avertizează
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminActionReport(rep.id, 'mute', staffUsername);
                      onMutated();
                      toast.success('Mute 24h aplicat.');
                    }}
                    className="cs-btn-secondary px-3 py-1.5"
                  >
                    Mute 24h
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await adminActionReport(rep.id, 'ban', staffUsername);
                      onMutated();
                      toast.success('Ban aplicat și raport închis.');
                    }}
                    className="cs-btn-primary px-3 py-1.5"
                  >
                    Ban utilizator
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Forum Manager (dnd-kit Reordering + Permission Matrix)                  */
/* -------------------------------------------------------------------------- */
function SortableCategoryRow({ cat }: { cat: ForumCategory }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: cat.id });
  const style = { transform: CSS.Transform.toString(transform), transition };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-sm"
    >
      <div className="flex items-center gap-2.5">
        <button type="button" {...attributes} {...listeners} className="cursor-grab text-[var(--text-muted)]" aria-label="Trage pentru reordonare">
          <GripVertical className="w-4 h-4" />
        </button>
        <span className="font-medium">{cat.name}</span>
      </div>
      <span className="text-xs text-[var(--text-muted)] font-mono">#{cat.order + 1}</span>
    </div>
  );
}

const PERM_KEYS: Array<{ key: keyof ForumPermissionSet; label: string }> = [
  { key: 'view', label: 'Vizualizare' },
  { key: 'post', label: 'Subiect nou' },
  { key: 'reply', label: 'Răspuns' },
  { key: 'editOwn', label: 'Editare proprie' },
  { key: 'moderate', label: 'Moderare' },
  { key: 'attachFiles', label: 'Atașamente' },
];

const ROLES: Role[] = ['guest', 'member', 'moderator', 'admin'];

export function AdminForumManagerSection({
  categories,
  forums,
  staffUsername,
  onMutated,
}: {
  categories: ForumCategory[];
  forums: Forum[];
  staffUsername: string;
  onMutated: () => void;
}) {
  const [catList, setCatList] = useState(categories);
  const [selectedForumId, setSelectedForumId] = useState(forums[0]?.id ?? '');
  const sensors = useSensors(useSensor(PointerSensor));

  const selectedForum = forums.find((f) => f.id === selectedForumId) ?? forums[0];

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIdx = catList.findIndex((c) => c.id === active.id);
    const newIdx = catList.findIndex((c) => c.id === over.id);
    const next = arrayMove(catList, oldIdx, newIdx).map((c, idx) => ({ ...c, order: idx }));
    setCatList(next);
    await adminReorderCategories(next.map((c) => c.id), staffUsername);
    onMutated();
    toast.success('Ordinea categoriilor a fost actualizată.');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Drag-and-Drop Categories */}
      <div className="lg:col-span-5 cs-card p-5 space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">Reordonare categorii (Drag & Drop)</h2>
          <p className="text-xs text-[var(--text-muted)]">Trage mânerul din stânga pentru a schimba ordinea pe forum.</p>
        </div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
          <SortableContext items={catList.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <div className="space-y-2">
              {catList.map((cat) => (
                <SortableCategoryRow key={cat.id} cat={cat} />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>

      {/* Forum Settings & Permission Matrix */}
      <div className="lg:col-span-7 cs-card p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Setări secțiune & matrice permisiuni</h2>
          <select
            value={selectedForum?.id}
            onChange={(e) => setSelectedForumId(e.target.value)}
            className="cs-input px-3 py-1.5 text-xs"
          >
            {forums.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </div>

        {selectedForum && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-[var(--text-secondary)]">Descriere forum</label>
                <input
                  defaultValue={selectedForum.description}
                  key={selectedForum.id}
                  onBlur={async (e) => {
                    await adminUpdateForumSettings(selectedForum.id, { description: e.target.value }, staffUsername);
                    onMutated();
                    toast.success('Descriere actualizată.');
                  }}
                  className="cs-input w-full px-3 py-2 text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={selectedForum.passwordProtected}
                  onChange={async (e) => {
                    await adminUpdateForumSettings(
                      selectedForum.id,
                      { passwordProtected: e.target.checked },
                      staffUsername
                    );
                    onMutated();
                  }}
                />
                <span>Protejat cu parolă</span>
              </label>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)]">
                  <tr>
                    <th className="py-2 pr-3">Grup</th>
                    {PERM_KEYS.map((p) => (
                      <th key={p.key} className="py-2 px-2 text-center">{p.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {ROLES.map((role) => (
                    <tr key={role}>
                      <td className="py-2.5 pr-3 font-semibold capitalize">{role}</td>
                      {PERM_KEYS.map((p) => (
                        <td key={p.key} className="py-2.5 px-2 text-center">
                          <input
                            type="checkbox"
                            checked={selectedForum.permissions[role][p.key]}
                            onChange={async (e) => {
                              await adminUpdateForumPermission(
                                selectedForum.id,
                                role,
                                p.key,
                                e.target.checked,
                                staffUsername
                              );
                              onMutated();
                            }}
                            aria-label={`${role} ${p.label}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
