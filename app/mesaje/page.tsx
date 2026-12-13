'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react';
import { fetchConversations, sendDirectMessage } from '@/src/api/client';
import { formatRoTime } from '@/src/lib/time';
import { useAppStore } from '@/src/store/useAppStore';
import { SkeletonCard } from '@/src/components/ui/CommonUI';

export default function MessagesPage() {
  const session = useAppStore((s) => s.session);
  const queryClient = useQueryClient();

  const [selectedId, setSelectedId] = useState<string>('conv-1');
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);

  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['conversations'],
    queryFn: fetchConversations,
    enabled: Boolean(session),
  });

  const sendMutation = useMutation({
    mutationFn: () => sendDirectMessage(selectedId, session!.username, text),
    onSuccess: () => {
      setText('');
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      // Simulated typing indicator + reply
      setTyping(true);
      setTimeout(async () => {
        const active = conversations.find((c) => c.id === selectedId);
        if (active) {
          await sendDirectMessage(
            selectedId,
            active.participantUsername,
            'Am primit mesajul! Ne auzim pe server sau pe TeamSpeak în câteva minute.'
          );
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
        setTyping(false);
      }, 1800);
    },
  });

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="cs-card p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold">Mesaje private</h1>
          <p className="text-sm text-[var(--text-secondary)]">Autentifică-te pentru a accesa mesageria comunității.</p>
          <Link href="/autentificare" className="cs-btn-primary inline-block px-5 py-2 text-xs">Autentificare</Link>
        </div>
      </div>
    );
  }

  if (isLoading) return <div className="max-w-5xl mx-auto px-4 py-8"><SkeletonCard rows={5} /></div>;

  const active = conversations.find((c) => c.id === selectedId) ?? conversations[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <h1 className="font-display text-3xl font-bold">Mesaje private</h1>

      <div className="cs-card grid grid-cols-1 md:grid-cols-12 min-h-[520px] overflow-hidden">
        {/* Conversations Pane */}
        <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]">
          {conversations.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`w-full text-left p-4 flex items-center justify-between gap-3 transition-colors ${
                active?.id === c.id ? 'bg-[var(--bg-elevated)]' : 'hover:bg-[var(--bg-elevated)]/50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className="w-9 h-9 rounded-full text-xs font-bold text-white flex items-center justify-center uppercase shrink-0"
                  style={{ backgroundColor: c.participantAvatarColor }}
                >
                  {c.participantUsername.slice(0, 2)}
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{c.participantUsername}</div>
                  <div className="text-xs text-[var(--text-muted)] truncate">
                    {c.messages[c.messages.length - 1]?.text}
                  </div>
                </div>
              </div>
              {c.unreadCount > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-bold flex items-center justify-center">
                  {c.unreadCount}
                </span>
              )}
            </button>
          ))}
        </aside>

        {/* Active Conversation */}
        <div className="md:col-span-8 flex flex-col">
          {active && (
            <>
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">{active.participantUsername}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {active.participantOnline ? 'Online acum' : 'Offline'}
                  </div>
                </div>
              </div>

              <div className="flex-1 p-5 space-y-3 overflow-y-auto max-h-[380px]">
                {active.messages.map((m) => {
                  const mine = m.senderUsername === session.username || m.senderUsername === 'vlad_awp';
                  return (
                    <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[78%] rounded-[var(--radius-card)] px-3.5 py-2.5 text-sm space-y-1 ${
                          mine
                            ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        <p>{m.text}</p>
                        <p className={`text-[10px] font-mono ${mine ? 'opacity-80' : 'text-[var(--text-muted)]'}`}>
                          {formatRoTime(m.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                {typing && (
                  <div className="text-xs text-[var(--text-muted)] italic">
                    {active.participantUsername} scrie…
                  </div>
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!text.trim()) return;
                  sendMutation.mutate();
                }}
                className="p-3.5 border-t border-[var(--border-subtle)] flex gap-2"
              >
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Scrie un mesaj…"
                  className="cs-input flex-1 px-3 py-2 text-sm"
                />
                <button type="submit" disabled={sendMutation.isPending} className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
                  <Send className="w-3.5 h-3.5" />
                  Trimite
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
