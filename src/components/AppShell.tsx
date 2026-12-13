'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertOctagon,
  ArrowUp,
  Bell,
  BookOpen,
  ChevronDown,
  Globe,
  Home,
  LogOut,
  Mail,
  Menu,
  MessageSquare,
  Plus,
  Power,
  Rss,
  Search,
  Server,
  Shield,
  Sparkles,
  User,
  UserPlus,
  Users,
  Wrench,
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
import { H2OParticles } from './H2OParticles';
import { H2OColorSwatch } from './H2OColorSwatch';

const THEME_OPTIONS: Array<{ id: ThemeId; label: string; dot1: string; dot2: string }> = [
  { id: 'tactical-dark', label: 'H2O Action Dark', dot1: '#1e1e1e', dot2: '#ff5722' },
  { id: 'neon-cyber', label: 'Neon Cyber', dot1: '#12101d', dot2: '#a855f7' },
  { id: 'clean-light', label: 'Clean Light', dot1: '#f1f3f5', dot2: '#ff5722' },
];

const TOP_NAV_LINKS = [
  { href: '/', label: 'Acasă' },
  { href: '/servere', label: 'Servere' },
  { href: '/forum', label: 'Forum' },
  { href: '/membri', label: 'Membri' },
  { href: '/status', label: 'Status' },
];

function getBreadcrumbs(pathname: string): Array<{ label: string; href: string }> {
  const crumbs: Array<{ label: string; href: string }> = [{ label: 'Acasă', href: '/' }];
  if (pathname === '/') {
    crumbs.push({ label: 'Index Comunitate', href: '/' });
    return crumbs;
  }
  const map: Record<string, string> = {
    servere: 'Director Servere',
    adauga: 'Adaugă Server',
    forum: 'Forum Comunitar',
    nou: 'Subiect Nou',
    subiect: 'Discuție',
    membri: 'Membri',
    status: 'Status Rețea',
    cauta: 'Căutare',
    autentificare: 'Autentificare',
    cont: 'Contul Meu',
    mesaje: 'Mesaje Private',
    notificari: 'Notificări',
    admin: 'Panou Staff',
  };
  const parts = pathname.split('/').filter(Boolean);
  let acc = '';
  for (const part of parts) {
    acc += `/${part}`;
    const decoded = decodeURIComponent(part);
    crumbs.push({
      label: map[decoded] || decoded.replace(/-/g, ' '),
      href: acc,
    });
  }
  return crumbs;
}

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
  const [quickLinksOpen, setQuickLinksOpen] = useState(false);
  const [resending, setResending] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const { firebaseUser, emailVerified, resendVerification } = useFirebaseAuth();

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
  const breadcrumbs = getBreadcrumbs(pathname);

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
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Status / Maintenance / Verification Banners */}
      {maintenanceOn && (
        <div className="bg-[var(--warning)] text-black px-4 py-2 text-xs font-semibold flex items-center justify-center gap-2 z-50">
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>Mod mentenanță activ: {db.settings.maintenanceMessage}</span>
        </div>
      )}

      {banned && currentMember?.ban && (
        <div className="bg-[var(--danger)] text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 z-50">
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
        <div className="bg-[#2a1512] border-b border-[var(--accent)]/40 px-4 py-2 text-xs flex flex-wrap items-center justify-center gap-3 text-white/90 z-50">
          <span>
            Confirmă adresa de email (<strong className="text-white">{session.email}</strong>) pentru a salva serverele și postările în Firestore.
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
            className="text-[var(--accent-hover)] font-semibold hover:underline disabled:opacity-50"
          >
            {resending ? 'Se trimite…' : 'Retrimite emailul'}
          </button>
        </div>
      )}

      {/* ====================================================================
          H2O Action Gaming Full-Bleed Hero Header (#000000 + wallpaper + mesh)
          ==================================================================== */}
      <header className="relative bg-black overflow-hidden">
        {/* Background Arena Image (H2O opacity 0.30) */}
        <div className="absolute inset-0 pointer-events-none">
          <Image
            src="/images/hero-arena.jpg"
            alt="CS Romania Arena"
            fill
            priority
            referrerPolicy="no-referrer"
            className="object-cover object-center opacity-30"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/35 to-black/85" />
        </div>

        {/* Wireframe Polygon / Nodes Canvas (H2O particles-js aesthetic) */}
        <H2OParticles />

        {/* Top Utility Bar (H2O .top_bar — 1200px centered, 2px top active bar) */}
        <div className="relative z-20 max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="h-[56px] flex items-center justify-between gap-4">
            <nav className="flex items-center gap-5 sm:gap-7 h-full overflow-x-auto no-scrollbar" aria-label="Navigare principală">
              {TOP_NAV_LINKS.map((item) => {
                const active =
                  item.href === '/'
                    ? pathname === '/'
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`h-full inline-flex items-center font-display text-sm sm:text-base font-bold uppercase tracking-[0.08em] whitespace-nowrap border-t-2 transition-colors ${
                      active
                        ? 'text-[var(--accent)] border-[var(--accent)]'
                        : 'text-white/90 border-transparent hover:text-[var(--accent)] hover:border-[var(--accent)]/60'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Right Utility Icons (Social + Search + Notifications) */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <a
                href={ENTITY_LINKS.githubRepo}
                target="_blank"
                rel="me noopener noreferrer"
                aria-label="GitHub CS Romania"
                title="GitHub Repository"
                className="hidden md:inline-flex w-9 h-9 items-center justify-center text-white/80 hover:text-[var(--accent)] transition-colors"
              >
                <Globe className="w-4 h-4" />
              </a>
              <a
                href={ENTITY_LINKS.huggingFaceSpace}
                target="_blank"
                rel="me noopener noreferrer"
                aria-label="Hugging Face Space"
                title="Hugging Face Space"
                className="hidden md:inline-flex w-9 h-9 items-center justify-center text-white/80 hover:text-[var(--accent)] transition-colors"
              >
                <Sparkles className="w-4 h-4" />
              </a>
              <a
                href="/rss.xml"
                aria-label="Flux RSS"
                title="RSS 2.0 Feed"
                className="hidden md:inline-flex w-9 h-9 items-center justify-center text-white/80 hover:text-[var(--accent)] transition-colors"
              >
                <Rss className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                aria-label="Căutare rapidă (Ctrl+K)"
                title="Căutare rapidă (Ctrl+K)"
                className="w-9 h-9 inline-flex items-center justify-center text-white/85 hover:text-[var(--accent)] transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>

              {/* Notifications Dropdown */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((v) => !v);
                    setUserMenuOpen(false);
                    setQuickLinksOpen(false);
                  }}
                  aria-label="Notificări"
                  className="relative w-9 h-9 inline-flex items-center justify-center text-white/85 hover:text-[var(--accent)] transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[var(--accent)] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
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
                      className="cs-card absolute right-0 mt-2 w-80 sm:w-96 p-3 z-50 border border-white/15"
                    >
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[var(--border-subtle)]">
                        <span className="font-display text-sm font-bold uppercase tracking-wider">{ro.nav.notifications}</span>
                        <Link
                          href="/notificari"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-[var(--accent)] hover:text-[var(--accent-hover)]"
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
                              className="block py-2.5 px-1.5 hover:bg-black/15 transition-colors"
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
            </div>
          </div>

          {/* Centered H2O Hero Title & Subtitle */}
          <div className="py-7 sm:py-10 pb-14 sm:pb-16 text-center select-none">
            <Link href="/" className="inline-block group">
              <div className="font-display text-4xl sm:text-5xl font-normal uppercase tracking-[0.12em] text-white group-hover:text-white/95 transition-colors">
                CS ROMANIA<span className="h2o-cursor ml-1">_</span>
              </div>
            </Link>
            <p className="mt-2 text-xs sm:text-sm text-white/45 max-w-2xl mx-auto font-light tracking-wide">
              Comunitatea Counter-Strike din România · Director live CS 1.6, CS2 &amp; TeamSpeak 3 · Forum AMX Mod X &amp; ReHLDS
            </p>
          </div>
        </div>
      </header>

      {/* ====================================================================
          Floating Primary Action Navbar (overlaps bottom of hero -36px)
          Wrapped in H2O's signature 8px orange L-shaped .h2o-corner-wrapper
          ==================================================================== */}
      <div className="relative z-30 max-w-[1200px] w-full mx-auto px-4 sm:px-6 -mt-9">
        <div className="h2o-corner-wrapper">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-card)] min-h-[62px] flex items-center justify-between gap-2 pl-2 sm:pl-4">
            {/* Left Action Items: QUICK LINKS + Servere + Forum */}
            <div className="flex items-center gap-1 sm:gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setQuickLinksOpen((v) => !v);
                    setUserMenuOpen(false);
                    setNotifOpen(false);
                  }}
                  className="inline-flex items-center gap-2 px-3 py-2.5 font-display text-sm sm:text-base font-medium uppercase tracking-[0.06em] text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors cursor-pointer"
                >
                  <Menu className="w-4 h-4 text-[var(--text-secondary)]" />
                  <span>Linkuri rapide</span>
                </button>

                <AnimatePresence>
                  {quickLinksOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      className="cs-card absolute left-0 mt-2 w-60 p-1.5 z-50 border border-white/15 text-xs"
                    >
                      {[
                        { href: '/servere', label: 'Director Servere Live', icon: Server },
                        { href: '/servere/adauga', label: 'Adaugă Server Comunitar', icon: Plus },
                        { href: '/forum', label: 'Index Forum AMX / ReHLDS', icon: MessageSquare },
                        { href: '/forum/nou', label: 'Deschide Subiect Nou', icon: BookOpen },
                        { href: '/membri', label: 'Membri & Clasament', icon: Users },
                        { href: '/status', label: 'Status Rețea & Noduri', icon: Activity },
                        { href: '/cauta', label: 'Căutare Avansată', icon: Search },
                      ].map((entry) => {
                        const Icon = entry.icon;
                        return (
                          <Link
                            key={entry.href}
                            href={entry.href}
                            onClick={() => setQuickLinksOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2 text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-black/15 transition-colors font-display text-sm uppercase tracking-wide"
                          >
                            <Icon className="w-3.5 h-3.5 text-[var(--accent)]" />
                            <span>{entry.label}</span>
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                href="/servere/adauga"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2.5 font-display text-sm sm:text-base font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Adaugă server</span>
              </Link>

              <Link
                href="/forum/nou"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2.5 font-display text-sm sm:text-base font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Subiect nou</span>
              </Link>
            </div>

            {/* Right Items: Theme Mode + Register / Account + Signature Orange CTA */}
            <div className="flex items-center gap-2 sm:gap-3 h-[62px]">
              {/* Theme Switcher Dots */}
              <div
                className="hidden sm:flex items-center gap-1 p-1 bg-black/20 border border-white/10"
                role="radiogroup"
                aria-label="Mod vizual"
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
                      className={`w-5 h-5 flex items-center justify-center cursor-pointer transition-transform ${
                        selected ? 'ring-1 ring-[var(--accent)] scale-105' : 'opacity-70 hover:opacity-100'
                      }`}
                    >
                      <span className="w-3.5 h-3.5 overflow-hidden flex border border-white/25" aria-hidden="true">
                        <span className="w-1/2 h-full" style={{ backgroundColor: opt.dot1 }} />
                        <span className="w-1/2 h-full" style={{ backgroundColor: opt.dot2 }} />
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="hidden lg:block">
                <PWAInstallButton />
              </div>

              {session ? (
                <div className="relative h-full flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen((v) => !v);
                      setNotifOpen(false);
                      setQuickLinksOpen(false);
                    }}
                    className="h2o-gradient-cta h-full px-4 sm:px-5 inline-flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <span
                      className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center uppercase bg-black/25 shrink-0"
                    >
                      {session.username.slice(0, 2)}
                    </span>
                    <span className="hidden sm:inline max-w-[110px] truncate">{session.username}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>

                  <AnimatePresence>
                    {userMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        className="cs-card absolute right-0 top-full mt-2 w-56 p-1.5 z-50 text-sm border border-white/15"
                      >
                        <div className="px-3 py-2 border-b border-[var(--border-subtle)] mb-1">
                          <p className="font-display font-bold text-sm uppercase text-[var(--text-primary)] truncate">
                            {session.displayName}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)] capitalize">Rol: {session.role}</p>
                        </div>
                        <Link
                          href="/cont"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-black/15"
                        >
                          <User className="w-3.5 h-3.5" />
                          {ro.nav.account}
                        </Link>
                        <Link
                          href="/cont/servere-comunitate"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-black/15"
                        >
                          <Server className="w-3.5 h-3.5" />
                          Serverele mele
                        </Link>
                        <Link
                          href="/mesaje"
                          onClick={() => setUserMenuOpen(false)}
                          className="flex items-center gap-2 px-3 py-2 text-xs text-[var(--text-secondary)] hover:text-[var(--accent)] hover:bg-black/15"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          {ro.nav.messages}
                        </Link>
                        {(session.role === 'admin' || session.role === 'moderator') && (
                          <Link
                            href="/admin"
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-[var(--accent)] hover:bg-black/15"
                          >
                            <Shield className="w-3.5 h-3.5" />
                            {ro.nav.admin}
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[var(--danger)] hover:bg-black/15 mt-1 border-t border-[var(--border-subtle)] cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          {ro.nav.logout}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="flex items-center h-full">
                  <Link
                    href="/autentificare?mode=register"
                    className="hidden sm:inline-flex items-center gap-1.5 px-4 h-full font-display text-sm sm:text-base font-medium uppercase tracking-[0.06em] text-[var(--text-secondary)] hover:text-[var(--accent)] transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Înregistrare</span>
                  </Link>
                  <Link
                    href="/autentificare"
                    className="h2o-gradient-cta h-full px-5 sm:px-6 inline-flex items-center gap-2 text-sm sm:text-base whitespace-nowrap"
                  >
                    <Power className="w-4 h-4" />
                    <span>Login</span>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* H2O Orange Breadcrumbs Bar */}
      <div className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 pt-5 pb-2">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 font-display text-sm sm:text-base tracking-wide">
          {breadcrumbs.map((crumb, idx) => (
            <React.Fragment key={`${crumb.href}-${idx}`}>
              {idx > 0 && (
                <span className="text-[var(--text-muted)] font-mono text-xs mx-0.5" aria-hidden="true">
                  {'//'}
                </span>
              )}
              <Link
                href={crumb.href}
                className="text-[var(--accent)] hover:text-[var(--accent-hover)] transition-colors capitalize"
              >
                {crumb.label}
              </Link>
            </React.Fragment>
          ))}
        </nav>
      </div>

      {/* Floating Left H2O Accent Color Preset Switcher */}
      <H2OColorSwatch />

      {/* Main Content */}
      <main className="flex-1 pb-20 lg:pb-12">{children}</main>

      {/* ====================================================================
          H2O Action Gaming Footer (#nav-footer + Social Circle Strip + Copyright)
          ==================================================================== */}
      <footer className="mt-8 border-t border-[var(--border-subtle)] bg-[#191919] text-[var(--text-secondary)] pb-20 lg:pb-0">
        {/* Footer Navbar */}
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/[0.05] font-display text-sm tracking-wide">
          <div className="flex items-center gap-1.5">
            <Link href="/" className="text-[var(--accent)] hover:text-[var(--accent-hover)]">
              Acasă
            </Link>
            <span className="text-white/30 font-mono text-xs">{'//'}</span>
            <Link href="/forum" className="text-[var(--accent)] hover:text-[var(--accent-hover)]">
              Forum Index
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <Link href="/servere" className="text-[var(--accent)] hover:text-[var(--accent-hover)]">
              Servere
            </Link>
            <Link href="/forum" className="text-[var(--accent)] hover:text-[var(--accent-hover)]">
              Forum
            </Link>
            <Link href="/membri" className="text-[var(--accent)] hover:text-[var(--accent-hover)]">
              Membri
            </Link>
            <Link href="/status" className="text-[var(--accent)] hover:text-[var(--accent-hover)]">
              Status
            </Link>
            <a href="/llms.txt" className="text-[var(--accent)] hover:text-[var(--accent-hover)] font-mono text-xs">
              llms.txt
            </a>
            <a href="/rss.xml" className="text-[var(--accent)] hover:text-[var(--accent-hover)] font-mono text-xs">
              rss.xml
            </a>
            <a href="/sitemap.xml" className="text-[var(--accent)] hover:text-[var(--accent-hover)] font-mono text-xs">
              sitemap.xml
            </a>
            <span className="text-xs text-white/35 font-sans">Europe/Bucharest</span>
          </div>
        </div>

        {/* Social & Bidirectional Entity Graph Circular Icons Strip (H2O style) */}
        <div className="py-7 border-b border-white/[0.04]">
          <div className="max-w-[1200px] mx-auto px-4 flex flex-wrap items-center justify-center gap-4">
            <a
              href={ENTITY_LINKS.githubRepo}
              rel="me noopener noreferrer"
              target="_blank"
              title="GitHub Repository"
              className="inline-flex items-center gap-2 px-4 h-11 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/85 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white transition-colors font-display text-xs font-bold uppercase tracking-wider"
            >
              <Globe className="w-4 h-4" />
              <span>GitHub</span>
            </a>
            <a
              href={ENTITY_LINKS.huggingFaceOrg}
              rel="me noopener noreferrer"
              target="_blank"
              title="Hugging Face Profile"
              className="inline-flex items-center gap-2 px-4 h-11 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/85 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white transition-colors font-display text-xs font-bold uppercase tracking-wider"
            >
              <Sparkles className="w-4 h-4" />
              <span>Hugging Face</span>
            </a>
            <a
              href={ENTITY_LINKS.huggingFaceSpace}
              rel="me noopener noreferrer"
              target="_blank"
              title="Hugging Face Space"
              className="inline-flex items-center gap-2 px-4 h-11 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/85 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white transition-colors font-display text-xs font-bold uppercase tracking-wider"
            >
              <Server className="w-4 h-4" />
              <span>HF Space</span>
            </a>
            <a
              href={ENTITY_LINKS.deepWiki}
              rel="noopener noreferrer"
              target="_blank"
              title="DeepWiki Documentation"
              className="inline-flex items-center gap-2 px-4 h-11 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/85 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white transition-colors font-display text-xs font-bold uppercase tracking-wider"
            >
              <BookOpen className="w-4 h-4" />
              <span>DeepWiki</span>
            </a>
            <a
              href="/rss.xml"
              title="Flux RSS 2.0"
              className="inline-flex items-center gap-2 px-4 h-11 rounded-full bg-white/[0.05] border border-white/[0.08] text-white/85 hover:bg-[var(--accent)] hover:border-[var(--accent)] hover:text-white transition-colors font-display text-xs font-bold uppercase tracking-wider"
            >
              <Rss className="w-4 h-4" />
              <span>RSS</span>
            </a>
          </div>
        </div>

        {/* Copyright Bar */}
        <div className="py-4 px-4 text-center text-xs text-white/40">
          <span>
            <strong className="text-[var(--accent)] font-display uppercase tracking-wider">{ro.brand.name}</strong> · {ro.brand.footerNotice} ·{' '}
            <a
              href={ENTITY_LINKS.githubRepo}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--accent)] hover:text-[var(--accent-hover)]"
            >
              MIT Open Source
            </a>
          </span>
        </div>
      </footer>

      {/* H2O Fixed Bottom-Right Orange Scroll-To-Top Square Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Înapoi sus"
          className="hidden lg:flex fixed bottom-5 right-5 z-40 w-10 h-10 items-center justify-center text-white shadow-lg transition-colors cursor-pointer"
          style={{ backgroundColor: 'var(--accent)' }}
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[#1a1a1a]/95 backdrop-blur-md"
        aria-label="Navigare mobilă"
      >
        <div className="grid grid-cols-5 h-14 text-[11px] font-display uppercase tracking-wide">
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
                  active ? 'text-[var(--accent)] font-bold' : 'text-[var(--text-muted)]'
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
