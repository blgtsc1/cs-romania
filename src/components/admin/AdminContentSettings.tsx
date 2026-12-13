'use client';

import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import {
  adminPublishNews,
  adminUpdateSettings,
} from '@/src/api/client';
import { formatRoDateTime } from '@/src/lib/time';
import type { AuditEntry, NewsArticle, SiteSettings, ThemeId } from '@/src/types/domain';
import { RichEditor } from '@/src/components/ui/RichEditor';

/* -------------------------------------------------------------------------- */
/* 9. Content / News Editor (Tiptap)                                          */
/* -------------------------------------------------------------------------- */
export function AdminContentSection({
  news,
  staffUsername,
  onMutated,
}: {
  news: NewsArticle[];
  staffUsername: string;
  onMutated: () => void;
}) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Comunitate');
  const [coverUrl, setCoverUrl] = useState('/images/hero-arena.jpg');
  const [pinned, setPinned] = useState(false);
  const [scheduledAt, setScheduledAt] = useState('');
  const [content, setContent] = useState('');

  return (
    <div className="space-y-6">
      <div className="cs-card p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">Editor articole și știri</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titlu articol…" className="cs-input px-3 py-2" />
          <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Categorie" className="cs-input px-3 py-2" />
          <input value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} placeholder="URL imagine copertă" className="cs-input px-3 py-2 font-mono text-xs" />
          <input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} className="cs-input px-3 py-2 text-xs" />
        </div>
        <label className="inline-flex items-center gap-2 text-xs">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          <span>Fixează articolul în top</span>
        </label>
        <RichEditor value={content} onChange={setContent} placeholder="Scrie conținutul articolului…" />
        <button
          type="button"
          onClick={async () => {
            if (!title.trim() || !content.trim()) {
              toast.error('Completează titlul și conținutul.');
              return;
            }
            await adminPublishNews(
              {
                title,
                excerpt: content.slice(0, 140),
                content,
                coverUrl,
                authorUsername: staffUsername,
                pinned,
                scheduledAt: scheduledAt || undefined,
                category,
              },
              staffUsername
            );
            setTitle('');
            setContent('');
            onMutated();
            toast.success('Articol publicat pe pagina principală!');
          }}
          className="cs-btn-primary px-5 py-2 text-xs"
        >
          Publică articolul
        </button>
      </div>

      <div className="cs-card p-5 space-y-2 text-xs">
        <h3 className="font-display text-lg font-bold">Articole publicate ({news.length})</h3>
        {news.map((n) => (
          <div key={n.id} className="py-2 border-b border-[var(--border-subtle)] flex justify-between gap-2">
            <span className="font-medium">{n.title}</span>
            <span className="text-[var(--text-muted)] shrink-0">{formatRoDateTime(n.publishedAt)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 10. Site Settings (Admin only)                                             */
/* -------------------------------------------------------------------------- */
export function AdminSettingsSection({
  settings,
  isAdmin,
  staffUsername,
  onMutated,
}: {
  settings: SiteSettings;
  isAdmin: boolean;
  staffUsername: string;
  onMutated: () => void;
}) {
  const [form, setForm] = useState(settings);

  if (!isAdmin) {
    return (
      <div className="cs-card p-8 text-center text-sm text-[var(--text-muted)]">
        Setările globale ale site-ului sunt accesibile exclusiv administratorilor.
      </div>
    );
  }

  return (
    <div className="cs-card p-6 space-y-5 text-sm">
      <h2 className="font-display text-2xl font-bold">Setări site & feature flags (csromania.online)</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Nume site</span>
          <input value={form.siteName} onChange={(e) => setForm({ ...form, siteName: e.target.value })} className="cs-input w-full px-3 py-2" />
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Temă implicită</span>
          <select
            value={form.defaultTheme}
            onChange={(e) => setForm({ ...form, defaultTheme: e.target.value as ThemeId })}
            className="cs-input w-full px-3 py-2"
          >
            <option value="tactical-dark">Tactical Dark</option>
            <option value="neon-cyber">Neon Cyber</option>
            <option value="clean-light">Clean Light</option>
          </select>
        </label>
        <label className="space-y-1 text-xs md:col-span-2">
          <span className="text-[var(--text-secondary)]">Titlu SEO (csromania.online)</span>
          <input value={form.seoTitle} onChange={(e) => setForm({ ...form, seoTitle: e.target.value })} className="cs-input w-full px-3 py-2" />
        </label>
        <label className="space-y-1 text-xs md:col-span-2">
          <span className="text-[var(--text-secondary)]">Descriere SEO</span>
          <input value={form.seoDescription} onChange={(e) => setForm({ ...form, seoDescription: e.target.value })} className="cs-input w-full px-3 py-2" />
        </label>
        <label className="space-y-1 text-xs md:col-span-2">
          <span className="text-[var(--text-secondary)]">Regulament forum</span>
          <textarea rows={3} value={form.forumRules} onChange={(e) => setForm({ ...form, forumRules: e.target.value })} className="cs-input w-full p-3" />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2 border-t border-[var(--border-subtle)] text-xs">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={form.maintenanceMode} onChange={(e) => setForm({ ...form, maintenanceMode: e.target.checked })} />
          <span>Mod mentenanță (afișează banner global)</span>
        </label>
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={form.registrationsOpen} onChange={(e) => setForm({ ...form, registrationsOpen: e.target.checked })} />
          <span>Permite înregistrări noi</span>
        </label>
        {(
          [
            ['aiAssistant', 'Asistent AI'],
            ['communityServers', 'Servere comunitate'],
          ] as const
        ).map(([k, label]) => (
          <label key={k} className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.featureFlags[k]}
              onChange={(e) =>
                setForm({ ...form, featureFlags: { ...form.featureFlags, [k]: e.target.checked } })
              }
            />
            <span>Flag: {label}</span>
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={async () => {
          await adminUpdateSettings(form, staffUsername);
          onMutated();
          toast.success('Setările site-ului au fost salvate!');
        }}
        className="cs-btn-primary px-5 py-2 text-xs"
      >
        Salvează setările
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 11. Team & Audit Log with CSV Export                                       */
/* -------------------------------------------------------------------------- */
export function AdminAuditSection({ auditLog }: { auditLog: AuditEntry[] }) {
  const [staffFilter, setStaffFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | AuditEntry['actionType']>('all');
  const [search, setSearch] = useState('');

  const staffMembers = Array.from(new Set(auditLog.map((a) => a.staffUsername)));
  const filtered = auditLog.filter((a) => {
    if (staffFilter !== 'all' && a.staffUsername !== staffFilter) return false;
    if (typeFilter !== 'all' && a.actionType !== typeFilter) return false;
    if (search.trim() && !`${a.action} ${a.target} ${a.staffUsername}`.toLowerCase().includes(search.toLowerCase())) {
      return false;
    }
    return true;
  });

  const exportCsv = () => {
    const header = 'Timestamp,Staff,Tip,Actiune,Tinta,MockIP\n';
    const rows = filtered
      .map((a) =>
        [a.timestamp, a.staffUsername, a.actionType, `"${a.action}"`, `"${a.target}"`, a.mockIp].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cs-romania-audit-log.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Jurnal audit exportat în CSV.');
  };

  return (
    <div className="cs-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-bold">Echipă și jurnal audit ({filtered.length})</h2>
        <button type="button" onClick={exportCsv} className="cs-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs">
          <Download className="w-3.5 h-3.5" />
          Exportă CSV
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Caută acțiune sau țintă…" className="cs-input px-3 py-1.5" />
        <select value={staffFilter} onChange={(e) => setStaffFilter(e.target.value)} className="cs-input px-3 py-1.5">
          <option value="all">Toți membrii staff</option>
          {staffMembers.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)} className="cs-input px-3 py-1.5">
          <option value="all">Toate tipurile</option>
          <option value="moderation">Moderare</option>
          <option value="server">Servere</option>
          <option value="forum">Forum</option>
          <option value="settings">Setări</option>
        </select>
      </div>

      <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
        <table className="w-full text-xs text-left">
          <thead className="text-[var(--text-muted)] border-b border-[var(--border-subtle)] sticky top-0 bg-[var(--bg-surface)]">
            <tr>
              <th className="py-2 pr-3">Dată (RO)</th>
              <th className="py-2 px-2">Staff</th>
              <th className="py-2 px-2">Acțiune</th>
              <th className="py-2 px-2">Țintă</th>
              <th className="py-2 pl-2 text-right">Mock IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {filtered.map((a) => (
              <tr key={a.id}>
                <td className="py-2 pr-3 font-mono whitespace-nowrap">{formatRoDateTime(a.timestamp)}</td>
                <td className="py-2 px-2 font-semibold">{a.staffUsername}</td>
                <td className="py-2 px-2">{a.action}</td>
                <td className="py-2 px-2 text-[var(--text-secondary)]">{a.target}</td>
                <td className="py-2 pl-2 text-right font-mono text-[var(--text-muted)]">{a.mockIp}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
