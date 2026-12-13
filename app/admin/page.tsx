'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  FileText,
  Flag,
  FolderTree,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  ScrollText,
  Search,
  Server,
  Settings,
  Shield,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import { fetchAdminSnapshot } from '@/src/api/client';
import { hasAppPermission } from '@/src/lib/domain-rules';
import { ro } from '@/src/i18n/ro';
import { useAppStore } from '@/src/store/useAppStore';
import { ErrorRetryState, SkeletonList } from '@/src/components/ui/CommonUI';
import {
  AdminDashboardSection,
  AdminForumManagerSection,
  AdminModerationSection,
} from '@/src/components/admin/AdminDashboardModeration';
import {
  AdminCommunityQueueSection,
  AdminMembersSection,
  AdminServersSection,
} from '@/src/components/admin/AdminOperations';
import {
  AdminAuditSection,
  AdminContentSection,
  AdminSettingsSection,
} from '@/src/components/admin/AdminContentSettings';

type AdminTab =
  | 'dashboard'
  | 'moderation'
  | 'forums'
  | 'members'
  | 'servers'
  | 'community'
  | 'content'
  | 'settings'
  | 'audit';

export default function AdminPanelPage() {
  const session = useAppStore((s) => s.session);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const canAccess = Boolean(session && hasAppPermission(session.role, 'access_admin'));

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin-snapshot'],
    queryFn: fetchAdminSnapshot,
    enabled: canAccess,
  });

  if (!canAccess) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="cs-card p-8 text-center space-y-4">
          <ShieldAlert className="w-10 h-10 mx-auto text-[var(--danger)]" />
          <h1 className="font-display text-3xl font-bold">{ro.auth.forbiddenTitle}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {ro.auth.forbiddenDesc} Panoul staff necesită rol de Moderator sau Admin.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/autentificare" className="cs-btn-primary px-5 py-2 text-xs">Autentificare demo staff</Link>
            <Link href="/" className="cs-btn-secondary px-5 py-2 text-xs">{ro.common.backHome}</Link>
          </div>
        </div>
      </div>
    );
  }

  const openReportsCount = data?.reports.filter((r) => r.status === 'open').length ?? 0;
  const pendingServersCount =
    data?.servers.filter((s) => s.source === 'community' && (s.verificationStatus !== 'verified' || s.hiddenByReports)).length ?? 0;

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'dashboard', label: ro.admin.dashboard, icon: BarChart3 },
    { id: 'moderation', label: ro.admin.moderation, icon: Flag, badge: openReportsCount },
    { id: 'forums', label: ro.admin.forums, icon: FolderTree },
    { id: 'members', label: ro.admin.members, icon: Users },
    { id: 'servers', label: ro.admin.servers, icon: Server },
    { id: 'community', label: ro.admin.communityQueue, icon: Shield, badge: pendingServersCount },
    { id: 'content', label: ro.admin.content, icon: FileText },
    { id: 'settings', label: ro.admin.settings, icon: Settings },
    { id: 'audit', label: ro.admin.audit, icon: ScrollText },
  ];

  const onMutated = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-snapshot'] });
    queryClient.invalidateQueries({ queryKey: ['servers'] });
    queryClient.invalidateQueries({ queryKey: ['overview'] });
  };

  const sidebarContent = (
    <nav className="p-2 space-y-1 text-xs" aria-label="Meniu panou staff">
      {navItems.map((item) => {
        const Icon = item.icon;
        const active = tab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setMobileOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[var(--radius-btn)] transition-colors ${
              active
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-semibold'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </span>
            {!collapsed && item.badge !== undefined && item.badge > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold ${
                  active ? 'bg-black/20' : 'bg-[var(--danger)] text-white'
                }`}
              >
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 flex gap-6 items-start">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block cs-card shrink-0 sticky top-20 transition-all ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        <div className="p-3 border-b border-[var(--border-subtle)] flex items-center justify-between">
          {!collapsed && <span className="font-display text-base font-bold">{ro.admin.title}</span>}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Restrânge meniul"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-muted)]"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/65 flex" onClick={() => setMobileOpen(false)}>
          <div className="w-72 bg-[var(--bg-surface)] h-full overflow-y-auto border-r border-[var(--border-subtle)]" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <span className="font-display text-lg font-bold">{ro.admin.title}</span>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="Închide meniul">
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Admin Workspace */}
      <div className="flex-1 min-w-0 space-y-6">
        <div className="cs-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden cs-btn-secondary p-2"
              aria-label="Deschide meniul staff"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-xl font-bold leading-tight">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
              <p className="text-xs text-[var(--text-muted)]">
                Autentificat ca <strong>{session!.username}</strong> · Rol:{' '}
                <span className="text-[var(--accent)] font-semibold uppercase">{session!.role}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="cs-btn-secondary inline-flex items-center gap-2 px-3 py-1.5 text-xs"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Comenzi rapide (Ctrl+K)</span>
            </button>
          </div>
        </div>

        {isError ? (
          <ErrorRetryState onRetry={() => refetch()} />
        ) : isLoading || !data ? (
          <SkeletonList count={4} />
        ) : (
          <>
            {tab === 'dashboard' && (
              <AdminDashboardSection
                members={data.members}
                servers={data.servers}
                reports={data.reports}
                auditLog={data.auditLog}
              />
            )}
            {tab === 'moderation' && (
              <AdminModerationSection
                reports={data.reports}
                staffUsername={session!.username}
                onMutated={onMutated}
              />
            )}
            {tab === 'forums' && (
              <AdminForumManagerSection
                categories={data.categories}
                forums={data.forums}
                staffUsername={session!.username}
                onMutated={onMutated}
              />
            )}
            {tab === 'members' && (
              <AdminMembersSection
                members={data.members}
                actorRole={session!.role}
                staffUsername={session!.username}
                onMutated={onMutated}
              />
            )}
            {tab === 'servers' && (
              <AdminServersSection
                servers={data.servers}
                alertRules={data.alertRules}
                incidents={data.incidents}
                staffUsername={session!.username}
                onMutated={onMutated}
              />
            )}
            {tab === 'community' && (
              <AdminCommunityQueueSection
                servers={data.servers}
                staffUsername={session!.username}
                onMutated={onMutated}
              />
            )}
            {tab === 'content' && (
              <AdminContentSection
                news={data.news}
                staffUsername={session!.username}
                onMutated={onMutated}
              />
            )}
            {tab === 'settings' && (
              <AdminSettingsSection
                settings={data.settings}
                isAdmin={session!.role === 'admin'}
                staffUsername={session!.username}
                onMutated={onMutated}
              />
            )}
            {tab === 'audit' && <AdminAuditSection auditLog={data.auditLog} />}
          </>
        )}
      </div>
    </div>
  );
}
