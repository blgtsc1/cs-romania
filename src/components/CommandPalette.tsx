'use client';

import React, { useEffect, useState } from 'react';
import { Command } from 'cmdk';
import { useRouter } from 'next/navigation';
import {
  Search,
  Server,
  MessageSquare,
  Users,
  Activity,
  Shield,
  Clock,
  Home,
  User,
} from 'lucide-react';
import { useAppStore } from '@/src/store/useAppStore';
import { getMockDb } from '@/src/api/client';
import { ro } from '@/src/i18n/ro';

const QUICK_PAGES = [
  { label: 'Acasă', href: '/', icon: Home },
  { label: 'Director servere', href: '/servere', icon: Server },
  { label: 'Adaugă server comunitar', href: '/servere/adauga', icon: Server },
  { label: 'Forum comunitar', href: '/forum', icon: MessageSquare },
  { label: 'Membri comunitate', href: '/membri', icon: Users },
  { label: 'Status servicii', href: '/status', icon: Activity },
  { label: 'Căutare avansată', href: '/cauta', icon: Search },
  { label: 'Contul meu', href: '/cont', icon: User },
  { label: 'Serverele mele comunitare', href: '/cont/servere-comunitate', icon: Server },
  { label: 'Panou staff', href: '/admin', icon: Shield },
];

export function CommandPalette() {
  const router = useRouter();
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const recentSearches = useAppStore((s) => s.recentSearches);
  const addRecentSearch = useAppStore((s) => s.addRecentSearch);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  if (!open) return null;

  const db = getMockDb();
  const q = search.trim().toLowerCase();
  const servers = db.servers
    .filter((s) => s.verificationStatus === 'verified')
    .filter((s) => !q || `${s.name} ${s.currentMap} ${s.ip}`.toLowerCase().includes(q))
    .slice(0, 6);
  const threads = db.threads
    .filter((t) => !q || t.title.toLowerCase().includes(q))
    .slice(0, 6);
  const members = db.members
    .filter((m) => !q || `${m.username} ${m.displayName}`.toLowerCase().includes(q))
    .slice(0, 5);

  const go = (href: string, term?: string) => {
    if (term) addRecentSearch(term);
    setOpen(false);
    setSearch('');
    router.push(href);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-4 pt-[12vh]"
      onClick={() => setOpen(false)}
      role="dialog"
      aria-modal="true"
      aria-label="Paletă de comenzi"
    >
      <div
        className="cs-card w-full max-w-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="w-full" shouldFilter={false}>
          <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] px-4 py-3">
            <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            <Command.Input
              value={search}
              onValueChange={setSearch}
              placeholder={ro.nav.commandPlaceholder}
              className="w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
              autoFocus
            />
            <kbd className="text-[11px] font-mono text-[var(--text-muted)] px-1.5 py-0.5 border border-[var(--border-subtle)] rounded">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-2 space-y-2 text-sm">
            {!q && recentSearches.length > 0 && (
              <Command.Group heading="Căutări recente" className="px-2 py-1 text-xs text-[var(--text-muted)]">
                {recentSearches.map((term) => (
                  <Command.Item
                    key={term}
                    onSelect={() => go(`/cauta?q=${encodeURIComponent(term)}`, term)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded cursor-pointer text-[var(--text-secondary)] aria-selected:bg-[var(--bg-elevated)] aria-selected:text-[var(--text-primary)]"
                  >
                    <Clock className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    <span>{term}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            <Command.Group heading="Pagini" className="px-2 py-1 text-xs text-[var(--text-muted)]">
              {QUICK_PAGES.filter((p) => !q || p.label.toLowerCase().includes(q)).map((page) => {
                const Icon = page.icon;
                return (
                  <Command.Item
                    key={page.href}
                    onSelect={() => go(page.href)}
                    className="flex items-center gap-2.5 px-2.5 py-2 rounded cursor-pointer text-[var(--text-secondary)] aria-selected:bg-[var(--bg-elevated)] aria-selected:text-[var(--text-primary)]"
                  >
                    <Icon className="w-4 h-4 text-[var(--accent)]" />
                    <span>{page.label}</span>
                  </Command.Item>
                );
              })}
            </Command.Group>

            {servers.length > 0 && (
              <Command.Group heading="Servere live" className="px-2 py-1 text-xs text-[var(--text-muted)]">
                {servers.map((srv) => (
                  <Command.Item
                    key={srv.id}
                    onSelect={() => go(`/servere/${srv.id}`, srv.name)}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded cursor-pointer text-[var(--text-secondary)] aria-selected:bg-[var(--bg-elevated)] aria-selected:text-[var(--text-primary)]"
                  >
                    <span className="truncate">{srv.name}</span>
                    <span className="font-mono text-xs text-[var(--text-muted)] shrink-0">
                      {srv.playersOnline}/{srv.maxPlayers} · {srv.currentMap}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {threads.length > 0 && (
              <Command.Group heading="Subiecte forum" className="px-2 py-1 text-xs text-[var(--text-muted)]">
                {threads.map((thr) => (
                  <Command.Item
                    key={thr.id}
                    onSelect={() => go(`/forum/subiect/${thr.id}`, thr.title)}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded cursor-pointer text-[var(--text-secondary)] aria-selected:bg-[var(--bg-elevated)] aria-selected:text-[var(--text-primary)]"
                  >
                    <span className="truncate">{thr.title}</span>
                    <span className="text-xs text-[var(--text-muted)] shrink-0">{thr.replyCount} răsp.</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {members.length > 0 && (
              <Command.Group heading="Membri" className="px-2 py-1 text-xs text-[var(--text-muted)]">
                {members.map((mem) => (
                  <Command.Item
                    key={mem.id}
                    onSelect={() => go(`/membri/${mem.username}`, mem.username)}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded cursor-pointer text-[var(--text-secondary)] aria-selected:bg-[var(--bg-elevated)] aria-selected:text-[var(--text-primary)]"
                  >
                    <span>{mem.username}</span>
                    <span className="text-xs text-[var(--text-muted)]">{mem.rankTitle}</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
