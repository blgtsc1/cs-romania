'use client';

import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AtSign,
  Loader2,
  MessageCircle,
  Minus,
  Plus,
  RefreshCw,
  Send,
  Shield,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { auth } from '@/src/firebase';
import { useAppStore } from '@/src/store/useAppStore';

interface ShoutboxMessage {
  id: string;
  username: string;
  role: 'admin' | 'moderator' | 'member' | 'guest';
  avatarColor: string;
  text: string;
  createdAt: string;
}

const QUICK_EMOJIS = ['🎯', '🔥', '💀', '🏆', '😂', '👍', '⚡', '🎮'];
const QUICK_SNIPPETS = ['+1 mix 5v5', 'GG!', 'HF', 'de_dust2'];
const NICK_STORAGE_KEY = 'csro-chatbox-guest-nick';
const nickListeners = new Set<() => void>();

function subscribeNick(cb: () => void) {
  nickListeners.add(cb);
  return () => nickListeners.delete(cb);
}

function getNickSnapshot(): string {
  try {
    return window.localStorage.getItem(NICK_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function getNickServerSnapshot(): string {
  return '';
}

function writeStoredNick(val: string) {
  try {
    window.localStorage.setItem(NICK_STORAGE_KEY, val);
  } catch {
    // Ignore storage errors
  }
  nickListeners.forEach((cb) => cb());
}

async function fetchChatMessages(): Promise<ShoutboxMessage[]> {
  const res = await fetch('/api/chat', { cache: 'no-store' });
  if (!res.ok) throw new Error('Nu s-au putut încărca mesajele.');
  const json = (await res.json()) as { messages?: ShoutboxMessage[] };
  return json.messages ?? [];
}

function formatChatTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ro-RO', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Bucharest',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function CommunityShoutbox({ onlineCount = 14 }: { onlineCount?: number }) {
  const session = useAppStore((s) => s.session);
  const queryClient = useQueryClient();

  const [collapsed, setCollapsed] = useState(false);
  const [text, setText] = useState('');
  const guestNick = useSyncExternalStore(subscribeNick, getNickSnapshot, getNickServerSnapshot);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const { data: messages = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ['community-shoutbox'],
    queryFn: fetchChatMessages,
    refetchInterval: 5000,
  });

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || collapsed) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length, collapsed]);

  const postMutation = useMutation({
    mutationFn: async (payload: { username: string; text: string; avatarColor: string; role: string }) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { messages?: ShoutboxMessage[]; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Nu s-a putut trimite mesajul.');
      }
      return json.messages ?? [];
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['community-shoutbox'], updated);
      setText('');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Eroare la trimiterea mesajului.');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const headers: Record<string, string> = {};
      const idToken = await auth.currentUser?.getIdToken().catch(() => undefined);
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
      const res = await fetch(`/api/chat?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers,
      });
      const json = (await res.json()) as { messages?: ShoutboxMessage[]; error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Necesită autentificare admin verificată.');
      }
      return json.messages ?? [];
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['community-shoutbox'], updated);
      toast.success('Mesaj șters din chatbox.');
    },
    onError: (err) => {
      toast.error(err instanceof Error ? err.message : 'Nu s-a putut șterge mesajul.');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned || postMutation.isPending) return;

    const nick = session ? session.username : guestNick.trim() || 'VizitatorCS';

    postMutation.mutate({
      username: nick,
      text: cleaned,
      avatarColor: session?.avatarColor || '#ff5722',
      role: session ? session.role : 'guest',
    });
  };

  const insertToken = (token: string) => {
    setText((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${token} `.slice(0, 300));
    inputRef.current?.focus();
  };

  const isStaff = session?.role === 'admin' || session?.role === 'moderator';

  return (
    <section className="cs-card overflow-hidden" aria-label="Chatbox comunitate IPS / phpBB">
      {/* H2O Diagonal-Striped Shoutbox Header */}
      <div className="h2o-cat-header flex items-stretch justify-between">
        <div className="flex items-center min-w-0">
          <div className="h2o-forum-id w-[56px] min-h-[52px] shrink-0 flex items-center justify-center">
            <MessageCircle className="w-5 h-5 text-[var(--accent)]" />
          </div>
          <div className="px-4 py-3 flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <h2 className="font-display text-lg font-medium uppercase tracking-[0.06em] text-[var(--text-primary)]">
              Chatbox Comunitate
            </h2>
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-black/25 border border-white/10 font-mono text-[11px] text-[var(--text-secondary)]">
              <span className="w-2 h-2 rounded-full bg-[#4caf50] animate-pulse" aria-hidden="true" />
              <Users className="w-3 h-3 text-[var(--accent)]" />
              <span>{onlineCount} online</span>
            </span>
            <span className="hidden md:inline text-xs text-[var(--text-muted)]">
              Discuții live, căutare mix 5v5 și suport rapid
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 pr-2.5 shrink-0">
          <button
            type="button"
            onClick={() => refetch()}
            title="Reîmprospătează chatbox-ul"
            aria-label="Reîmprospătează chatbox-ul"
            className="w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin text-[var(--accent)]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Restrânge sau extinde Chatbox"
            className="w-8 h-8 flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--accent)] cursor-pointer"
          >
            {collapsed ? <Plus className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div>
          {/* Shoutbox Message Feed (IPS / phpBB mChat classic compact rows) */}
          <div
            ref={scrollRef}
            className="h-[290px] overflow-y-auto divide-y divide-[var(--border-subtle)] bg-[#262626]/65"
          >
            {isLoading ? (
              <div className="h-full flex items-center justify-center gap-2 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                <span>Se încarcă mesajele din chatbox...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--text-muted)]">
                Niciun mesaj încă. Fii primul care salută comunitatea!
              </div>
            ) : (
              messages.map((msg) => {
                const roleColor =
                  msg.role === 'admin'
                    ? 'text-[#ff3d00] font-bold'
                    : msg.role === 'moderator'
                      ? 'text-[#4caf50] font-semibold'
                      : msg.role === 'member'
                        ? 'text-[var(--accent)] font-semibold'
                        : 'text-[var(--text-secondary)] font-medium';

                return (
                  <div
                    key={msg.id}
                    className="group px-4 py-2.5 flex items-start justify-between gap-3 hover:bg-black/15 transition-colors text-xs sm:text-[13px]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span
                        className="w-6 h-6 rounded-full text-[10px] font-bold text-white flex items-center justify-center uppercase shrink-0 mt-0.5"
                        style={{ backgroundColor: msg.avatarColor || '#ff5722' }}
                        aria-hidden="true"
                      >
                        {msg.username.slice(0, 2)}
                      </span>

                      <div className="min-w-0 flex-1 leading-relaxed break-words">
                        <span className="inline-flex items-center gap-1.5 mr-2 align-baseline">
                          {msg.role !== 'guest' ? (
                            <Link href={`/membri/${encodeURIComponent(msg.username)}`} className={`${roleColor} hover:underline`}>
                              {msg.username}
                            </Link>
                          ) : (
                            <span className={roleColor}>{msg.username}</span>
                          )}
                          {msg.role === 'admin' && (
                            <span className="px-1 py-0.2 bg-[#ff3d00]/20 border border-[#ff3d00]/40 text-[#ff6e40] font-display text-[10px] font-bold uppercase tracking-wider">
                              ADMIN
                            </span>
                          )}
                          {msg.role === 'moderator' && (
                            <span className="px-1 py-0.2 bg-[#4caf50]/20 border border-[#4caf50]/40 text-[#81c784] font-display text-[10px] font-bold uppercase tracking-wider">
                              MOD
                            </span>
                          )}
                          <span className="text-white/25">:</span>
                        </span>
                        <span className="text-[var(--text-primary)]/90">{msg.text}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      <button
                        type="button"
                        onClick={() => insertToken(`@${msg.username}`)}
                        title={`Menționează pe @${msg.username}`}
                        aria-label={`Menționează pe @${msg.username}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[var(--text-muted)] hover:text-[var(--accent)] transition-opacity cursor-pointer"
                      >
                        <AtSign className="w-3.5 h-3.5" />
                      </button>
                      {isStaff && (
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(msg.id)}
                          disabled={deleteMutation.isPending}
                          title="Șterge mesaj (Staff)"
                          aria-label="Șterge mesaj"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[var(--text-muted)] hover:text-[var(--danger)] transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <time className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
                        {formatChatTime(msg.createdAt)}
                      </time>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Quick Emoji & CS Tags Toolbar */}
          <div className="px-4 py-2 bg-black/20 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertToken(emoji)}
                  className="w-7 h-7 flex items-center justify-center bg-white/[0.04] hover:bg-white/[0.12] transition-colors cursor-pointer"
                  aria-label={`Inserează ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
              <span className="mx-1 text-white/15">|</span>
              {QUICK_SNIPPETS.map((snippet) => (
                <button
                  key={snippet}
                  type="button"
                  onClick={() => insertToken(snippet)}
                  className="px-2 py-1 bg-white/[0.05] hover:bg-[var(--accent)]/25 hover:text-[var(--accent-hover)] text-[11px] font-mono text-[var(--text-secondary)] transition-colors cursor-pointer"
                >
                  {snippet}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[var(--text-muted)] font-mono">
              {isStaff && (
                <span className="inline-flex items-center gap-1 text-[var(--accent)]">
                  <Shield className="w-3 h-3" />
                  Mod activ
                </span>
              )}
              <span>{text.length}/300</span>
            </div>
          </div>

          {/* Chatbox Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-3 sm:px-4 bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            {!session && (
              <input
                type="text"
                value={guestNick}
                onChange={(e) => writeStoredNick(e.target.value.slice(0, 24))}
                placeholder="Nickname (ex: PlayerRO)"
                aria-label="Nickname chatbox"
                className="cs-input px-3 py-2 text-xs sm:w-44 shrink-0"
              />
            )}

            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 300))}
              placeholder={
                session
                  ? `Scrie un mesaj ca ${session.username}... (Enter pentru trimitere)`
                  : 'Scrie un mesaj în chatbox... (Enter pentru trimitere)'
              }
              aria-label="Mesaj chatbox"
              className="cs-input px-3.5 py-2 text-xs sm:text-sm flex-1"
            />

            <div className="flex items-center gap-2 shrink-0">
              {!session && (
                <Link
                  href="/autentificare"
                  className="cs-btn-secondary px-3 py-2 text-xs whitespace-nowrap text-center"
                >
                  Login
                </Link>
              )}
              <button
                type="submit"
                disabled={!text.trim() || postMutation.isPending}
                className="cs-btn-primary px-4 py-2 text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 cursor-pointer flex-1 sm:flex-initial"
              >
                {postMutation.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Trimite</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
