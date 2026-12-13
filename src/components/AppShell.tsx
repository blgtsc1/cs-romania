'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import {
  Bell,
  Search,
  Server,
  MessageSquare,
  Activity,
  Users,
  Home,
  Shield,
  LogOut,
  Mail,
  User,
  Wrench,
  AlertOctagon,
  ChevronDown,
} from 'lucide-react';
import { useAppStore } from '@/src/store/useAppStore';
import { fetchNotifications, getMockDb } from '@/src/api/client';
import { isMemberBanned } from '@/src/lib/domain-rules';
import { formatRoDateTime, formatRoRelative } from '@/src/lib/time';
import { ENTITY_LINKS } from '@/lib/site-config';
import { ro } from '@/src/i18n/ro';
import type { ThemeId } from '@/src/types/domain';
import { CommandPalette } from './CommandPalette';
import { OfflineBanner, PWAInstallButton } from './PWAInstallButton';
import { useFirebaseAuth } from './Providers';
import { signOutUser } from '@/src/lib/firebaseService';

const THEME_OPTIONS: Array<{ id: ThemeId; label: string; dot1: string; dot2: string }> = [
  { id: 'tactical-dark', label: 'Tactical Dark', dot1: '#0f1115', dot2: '#f59e0b' },
  { id: 'neon-cyber', label: 'Neon Cyber', dot1: '#a855f7', dot2: '#22d3ee' },
  { id: 'clean-light', label: 'Clean Light', dot1: '#f8fafc', dot2: '#4f46e5' },
];

const NAV_LINKS = [
  { href: '/servere', label: ro.nav.servers },
  { href: '/forum', label: ro.nav.forum },
  { href: '/membri', label: ro.nav.members },
  { href: '/status', label: ro.nav.status },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useAppStore((s) => s.session);
  const setSession = useAppStore((s) => s.setSession);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const readIds = useAppStore((s) => s.readNotificationIds);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);

  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [resending, setResending] = useState(false);
  const { firebaseUser, emailVerified, resendVerification } = useFirebaseAuth();

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications'],
    queryFn: fetchNotifications,
  });

  const db = getMockDb();
  const maintenanceOn = db.settings.maintenanceMode;
  const currentMember = session
    ? db.members.find((m) => m.id === session.userId || m.username === session.username)
    : null;
  const banned = isMemberBanned(currentMember);

  const unreadCount = notifications.filter((n) => !n.read && !readIds.includes(n.id)).length;

  const handleLogout = async () => {
    try {
      await signOutUser();
    } catch {
      // Clear local session even if Firebase signOut throws
    }
    setSession(null);
    setUserMenuOpen(false);
    router.push('/');
  };

  return (
    <div className="min-h-screen flex flex-col">
      {maintenanceOn && (
        <div className="bg-[var(--warning)] text-black px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2">
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>Mod mentenanță activ: {db.settings.maintenanceMessage}</span>
        </div>
      )}

      {banned && currentMember?.ban && (
        <div className="bg-[var(--danger)] text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2">
          <AlertOctagon className="w-4 h-4 shrink-0" />
          <span>
            {ro.auth.bannedBanner}{' '}
            {currentMember.ban.endsAt
              ? `Expiră la: ${formatRoDateTime(currentMember.ban.endsAt)} (Europe/Bucharest).`
              : ro.auth.permanentBan}
          </span>
        </div>
      )}

      {session && firebaseUser && !emailVerified && (
        <div className="bg-[var(--bg-elevated)] border-b border-[var(--border-subtle)] px-4 py-2 text-xs flex flex-wrap items-center justify-center gap-3 text-[var(--text-secondary)]">
          <span>
            Confirmă adresa de email (<strong className="text-[var(--text-primary)]">{session.email}</strong>) pentru a salva serverele și postările în Firestore.
          </span>
          <button
            type="button"
            disabled={resending}
            onClick={async () => {
              setResending(true);
              try {
                await resendVerification();
              } finally {
                setResending(false);
              }
            }}
            className="text-[var(--accent)] font-semibold hover:underline disabled:opacity-50"
          >
            {resending ? 'Se trimite…' : 'Retrimite emailul'}
          </button>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <Link
            href="/"
            className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap shrink-0 flex items-center gap-2"
          >
            <span className="w-2.5 h-2.5 rounded-xs bg-[var(--accent)] inline-block" aria-hidden="true" />
            <span>{ro.brand.name}</span>
          </Link>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium" aria-label="Navigare principală">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    active
                      ? 'text-[var(--text-primary)] border-[var(--accent)]'
                      : 'text-[var(--text-secondary)] border-transparent hover:text-[var(--text-primary)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Theme swatch picker, Command Palette, Notifications, Auth/Account */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Animated Swatch Theme Picker */}
            <div
              className="flex items-center gap-1 p-1 rounded-[var(--radius-btn)] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              role="radiogroup"
              aria-label="Selector temă vizuală"
            >
              {THEME_OPTIONS.map((opt) => {
                const selected = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    title={opt.label}
                    aria-label={opt.label}
                    onClick={() => setTheme(opt.id)}
                    className="relative w-6 h-6 rounded-sm flex items-center justify-center cursor-pointer"
                  >
                    {selected && (
                      <motion.span
                        layoutId="active-theme-ring"
                        className="absolute inset-0 rounded-sm border-2 border-[var(--accent)]"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                      />
                    )}
                    <span
                      className="w-4 h-4 rounded-xs overflow-hidden flex border border-white/20"
                      aria-hidden="true"
                    >
                      <span className="w-1/2 h-full" style={{ backgroundColor: opt.dot1 }} />
                      <span className="w-1/2 h-full" style={{ backgroundColor: opt.dot2 }} />
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label="Deschide căutarea rapidă (Ctrl+K)"
              className="cs-btn-secondary inline-flex items-center gap-2 px-2.5 py-1.5 text-xs whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5 text-[var(--text-muted)]" />
              <span className="hidden sm:inline text-[var(--text-secondary)]">Caută</span>
              <kbd className="hidden md:inline font-mono text-[10px] text-[var(--text-muted)]">Ctrl K</kbd>
            </button>

            <div className="hidden xl:block">
              <PWAInstallButton />
            </div>

            {/* Notifications Bell Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                aria-label="Notificări"
                className="relative p-2 rounded-[var(--radius-btn)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    className="cs-card absolute right-0 mt-2 w-80 sm:w-96 p-3 z-50"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                      <span className="text-sm font-semibold">{ro.nav.notifications}</span>
                      <Link
                        href="/notificari"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-[var(--accent)] hover:underline"
                      >
                        Vezi toate
                      </Link>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-[var(--border-subtle)]">
                      {notifications.slice(0, 6).map((n) => {
                        const isUnread = !n.read && !readIds.includes(n.id);
                        return (
                          <Link
                            key={n.id}
                            href={n.href}
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                            }}
                            className="block py-2.5 px-1.5 hover:bg-[var(--bg-elevated)] rounded transition-colors"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className={`text-xs ${isUnread ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
                                {n.title}
                              </p>
                              {isUnread && <span className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0 mt-1" />}
                            </div>
                            <p className="text-xs text-[var(--text-muted)] line-clamp-2 mt-0.5">{n.body}</p>
                            <p className="text-[11px] text-[var(--text-muted)] mt-1">{formatRoRelative(n.createdAt)}</p>
                          </Link>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Auth / User Account Menu */}
            {session ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((v) => !v);
                    setNotifOpen(false);
                  }}
                  className="cs-btn-secondary inline-flex items-center gap-2 px-2.5 py-1.5 text-xs whitespace-nowrap"
                >
                  <span
                    className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center uppercase shrink-0"
                    style={{ backgroundColor: session.avatarColor }}
                  >
                    {session.username.slice(0, 2)}
                  </span>
                  <span className="hidden sm:inline max-w-[100px] truncate">{session.username}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                </button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="cs-card absolute right-0 mt-2 w-56 p-1.5 z-50 text-sm"
                    >
                      <div className="px-3 py-2 border-b border-[var(--border-subtle)] mb-1">
                        <p className="font-semibold text-xs text-[var(--text-primary)] truncate">{session.displayName}</p>
                        <p className="text-[11px] text-[var(--text-muted)] capitalize">Rol: {session.role}</p>
                      </div>
                      <Link
                        href={`/membri/${session.username}`}
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded hover:bg-[var(--bg-elevated)] text-xs"
                      >
                        <User className="w-3.5 h-3.5" />
                        Profilul meu
                      </Link>
                      <Link
                        href="/cont"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded hover:bg-[var(--bg-elevated)] text-xs"
                      >
                        <User className="w-3.5 h-3.5" />
                        {ro.nav.account}
                      </Link>
                      <Link
                        href="/cont/servere-comunitate"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded hover:bg-[var(--bg-elevated)] text-xs"
                      >
                        <Server className="w-3.5 h-3.5" />
                        Serverele mele comunitare
                      </Link>
                      <Link
                        href="/mesaje"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded hover:bg-[var(--bg-elevated)] text-xs"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {ro.nav.messages}
                      </Link>
                      {(session.role === 'moderator' || session.role === 'admin') && (
                        <Link
                          href="/admin"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 rounded hover:bg-[var(--bg-elevated)] text-xs text-[var(--accent)] font-medium"
                        >
                          <Shield className="w-3.5 h-3.5" />
                          {ro.admin.title}
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded hover:bg-[var(--bg-elevated)] text-xs text-[var(--danger)] mt-1 border-t border-[var(--border-subtle)]"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        {ro.nav.logout}
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <Link
                href="/autentificare"
                className="cs-btn-primary px-3.5 py-2 text-xs whitespace-nowrap shrink-0"
              >
                {ro.nav.login}
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-20 lg:pb-12">{children}</main>

      {/* Global Footer with bidirectional entity graph & AI index links */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] pb-20 lg:pb-8 pt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="font-display text-lg font-bold text-[var(--text-primary)]">{ro.brand.name}</div>
              <p className="text-xs text-[var(--text-muted)]">
                {ro.brand.footerNotice} · {ro.brand.domain} · Fus orar: Europe/Bucharest
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[var(--text-secondary)]">
              <Link href="/servere" className="hover:text-[var(--text-primary)]">{ro.nav.servers}</Link>
              <Link href="/forum" className="hover:text-[var(--text-primary)]">{ro.nav.forum}</Link>
              <Link href="/membri" className="hover:text-[var(--text-primary)]">{ro.nav.members}</Link>
              <Link href="/status" className="hover:text-[var(--text-primary)]">{ro.nav.status}</Link>
              <Link href="/cauta" className="hover:text-[var(--text-primary)]">{ro.nav.search}</Link>
              <PWAInstallButton />
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[var(--text-muted)]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <a
                href={ENTITY_LINKS.githubRepo}
                rel="me noopener noreferrer"
                target="_blank"
                className="hover:text-[var(--text-primary)] transition-colors"
              >
                GitHub
              </a>
              <a
                href={ENTITY_LINKS.huggingFaceOrg}
                rel="me noopener noreferrer"
                target="_blank"
                className="hover:text-[var(--text-primary)] transition-colors"
              >
                Hugging Face
              </a>
              <a
                href={ENTITY_LINKS.huggingFaceSpace}
                rel="me noopener noreferrer"
                target="_blank"
                className="hover:text-[var(--text-primary)] transition-colors"
              >
                HF Space
              </a>
              <a
                href={ENTITY_LINKS.deepWiki}
                rel="noopener noreferrer"
                target="_blank"
                className="hover:text-[var(--text-primary)] transition-colors"
              >
                DeepWiki
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
              <a href="/llms.txt" className="hover:text-[var(--text-primary)] transition-colors">llms.txt</a>
              <a href="/rss.xml" className="hover:text-[var(--text-primary)] transition-colors">rss.xml</a>
              <a href="/sitemap.xml" className="hover:text-[var(--text-primary)] transition-colors">sitemap.xml</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-md"
        aria-label="Navigare mobilă"
      >
        <div className="grid grid-cols-5 h-14 text-[11px]">
          {[
            { href: '/', label: ro.nav.home, icon: Home },
            { href: '/servere', label: ro.nav.servers, icon: Server },
            { href: '/forum', label: ro.nav.forum, icon: MessageSquare },
            { href: '/membri', label: ro.nav.members, icon: Users },
            { href: '/status', label: ro.nav.status, icon: Activity },
          ].map((item) => {
            const Icon = item.icon;
            const active = item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 ${
                  active ? 'text-[var(--accent)] font-semibold' : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <CommandPalette />
      <OfflineBanner />
    </div>
  );
}
