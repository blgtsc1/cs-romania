'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BellOff,
  CheckCircle2,
  Edit3,
  Flag,
  History,
  Loader2,
  Lock,
  Paperclip,
  Quote,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  createForumReply,
  editForumPost,
  fetchThreadDetail,
  getMockDb,
  markThreadSolved,
  reportTarget,
  togglePostReaction,
  toggleThreadSubscription,
  voteThreadPoll,
} from '@/src/api/client';
import { checkPostRateLimit, isMemberBanned } from '@/src/lib/domain-rules';
import { ro } from '@/src/i18n/ro';
import { formatRoDate, formatRoDateTime } from '@/src/lib/time';
import { useAppStore } from '@/src/store/useAppStore';
import { EmptyState, ErrorRetryState, SkeletonList } from '@/src/components/ui/CommonUI';
import { SafeMarkdown } from '@/src/components/ui/SafeMarkdown';
import { RichEditor } from '@/src/components/ui/RichEditor';

const REACTIONS: Array<'👍' | '❤️' | '😂' | '😮'> = ['👍', '❤️', '😂', '😮'];

export default function ThreadViewPage() {
  const params = useParams<{ id: string }>();
  const threadId = params.id;
  const queryClient = useQueryClient();

  const session = useAppStore((s) => s.session);
  const lastPostTs = useAppStore((s) => s.lastPostTimestampMs);
  const recordPostTimestamp = useAppStore((s) => s.recordPostTimestamp);

  const [replyText, setReplyText] = useState('');
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [historyPostId, setHistoryPostId] = useState<string | null>(null);
  const [selectedPollOpts, setSelectedPollOpts] = useState<string[]>([]);
  const [aiSummary, setAiSummary] = useState<{ bullets: string[]; offlineMode: boolean } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  useEffect(() => {
    const tick = () => {
      const check = checkPostRateLimit(lastPostTs);
      setCooldownSec(check.remainingSeconds);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [lastPostTs]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['thread', threadId],
    queryFn: () => fetchThreadDetail(threadId),
  });

  const replyMutation = useMutation({
    mutationFn: () =>
      createForumReply({
        threadId,
        authorId: session!.userId,
        authorUsername: session!.username,
        content: replyText,
      }),
    onSuccess: () => {
      recordPostTimestamp();
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['thread', threadId] });
      toast.success('Răspuns publicat!');
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const reactionMutation = useMutation({
    mutationFn: ({ postId, emoji }: { postId: string; emoji: '👍' | '❤️' | '😂' | '😮' }) =>
      togglePostReaction(postId, emoji, session!.userId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['thread', threadId] }),
  });

  const editMutation = useMutation({
    mutationFn: ({ postId, content }: { postId: string; content: string }) =>
      editForumPost(postId, session!.username, content),
    onSuccess: () => {
      setEditingPostId(null);
      queryClient.invalidateQueries({ queryKey: ['thread', threadId] });
      toast.success('Postare actualizată (istoricul editărilor a fost salvat).');
    },
  });

  const handleAiSummary = async () => {
    if (!data) return;
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'summarize_thread',
          payload: {
            title: data.thread.title,
            posts: data.posts.map((p) => `${p.authorUsername}: ${p.content}`),
          },
        }),
      });
      const json = await res.json();
      setAiSummary(json);
    } catch {
      toast.error('Nu s-a putut genera rezumatul AI.');
    } finally {
      setAiLoading(false);
    }
  };

  if (isLoading) return <div className="max-w-5xl mx-auto px-4 py-8"><SkeletonList count={4} /></div>;
  if (isError) return <div className="max-w-5xl mx-auto px-4 py-8"><ErrorRetryState onRetry={() => refetch()} /></div>;
  if (!data) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8">
        <EmptyState title="Subiectul nu a fost găsit" action={<Link href="/forum" className="cs-btn-primary px-4 py-2 text-xs">Înapoi la forum</Link>} />
      </div>
    );
  }

  const { thread, forum, posts, authorsMap } = data;
  const db = getMockDb();
  const currentMember = session ? db.members.find((m) => m.id === session.userId) : null;
  const banned = isMemberBanned(currentMember);
  const isThreadAuthor = Boolean(session && (thread.authorId === session.userId || thread.authorUsername === session.username));
  const isSubscribed = Boolean(session && thread.subscriberIds.includes(session.userId));

  const totalPollVotes = thread.poll
    ? thread.poll.options.reduce((sum, opt) => sum + opt.voterIds.length, 0)
    : 0;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Breadcrumbs */}
      <nav aria-label="Navigare ierarhică" className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
        <Link href="/forum" className="hover:text-[var(--text-primary)]">Forum</Link>
        <span>/</span>
        {forum && (
          <>
            <Link href={`/forum/${forum.id}`} className="hover:text-[var(--text-primary)]">{forum.name}</Link>
            <span>/</span>
          </>
        )}
        <span className="text-[var(--text-secondary)] truncate">{thread.title}</span>
      </nav>

      {/* Thread Header */}
      <div className="cs-card p-5 space-y-3">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
              {thread.prefix && <span className="font-mono font-semibold text-[var(--accent)]">[{thread.prefix}]</span>}
              {thread.solved && (
                <span className="inline-flex items-center gap-1 text-[var(--success)] font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Rezolvat
                </span>
              )}
              {thread.locked && (
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <Lock className="w-3.5 h-3.5" /> Închis
                </span>
              )}
              <span>·</span>
              <span>de {thread.authorUsername}</span>
              <span>·</span>
              <span>{formatRoDateTime(thread.createdAt)}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">{thread.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleAiSummary}
              disabled={aiLoading}
              className="cs-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
            >
              {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />}
              {ro.forum.aiSummary}
            </button>
            {session && (
              <button
                type="button"
                onClick={async () => {
                  const res = await toggleThreadSubscription(thread.id, session.userId);
                  queryClient.invalidateQueries({ queryKey: ['thread', threadId] });
                  toast.success(res.subscribed ? 'Te-ai abonat la notificările acestui subiect.' : 'Abonare anulată.');
                }}
                className="cs-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
              >
                {isSubscribed ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                {isSubscribed ? 'Dezabonează-te' : 'Abonează-te'}
              </button>
            )}
            {isThreadAuthor && !thread.solved && (
              <button
                type="button"
                onClick={async () => {
                  await markThreadSolved(thread.id);
                  queryClient.invalidateQueries({ queryKey: ['thread', threadId] });
                  toast.success('Subiect marcat ca rezolvat.');
                }}
                className="cs-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {ro.forum.markSolved}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* AI Summary Box */}
      {aiSummary && (
        <div className="cs-card p-5 space-y-3 border-[var(--accent)]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[var(--accent)]" />
              Rezumat AI (5 puncte)
            </span>
            <span className="text-[var(--text-muted)]">
              {aiSummary.offlineMode ? ro.forum.offlineAiLabel : ro.forum.aiGeneratedBadge}
            </span>
          </div>
          <ul className="list-disc list-inside space-y-1.5 text-sm text-[var(--text-secondary)]">
            {aiSummary.bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </div>
      )}

      {/* Poll Widget */}
      {thread.poll && (
        <div className="cs-card p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold text-base">{thread.poll.question}</h2>
            <span className="text-xs font-mono text-[var(--text-muted)]">{totalPollVotes} voturi</span>
          </div>
          <div className="space-y-2.5">
            {thread.poll.options.map((opt) => {
              const pct = totalPollVotes > 0 ? Math.round((opt.voterIds.length / totalPollVotes) * 100) : 0;
              const checked = selectedPollOpts.includes(opt.id);
              return (
                <label key={opt.id} className="block space-y-1 cursor-pointer">
                  <div className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <input
                        type={thread.poll!.multipleChoice ? 'checkbox' : 'radio'}
                        name="thread-poll"
                        checked={checked}
                        onChange={() => {
                          if (thread.poll!.multipleChoice) {
                            setSelectedPollOpts((prev) =>
                              prev.includes(opt.id) ? prev.filter((id) => id !== opt.id) : [...prev, opt.id]
                            );
                          } else {
                            setSelectedPollOpts([opt.id]);
                          }
                        }}
                      />
                      <span className="text-[var(--text-primary)] font-medium">{opt.label}</span>
                    </span>
                    <span className="font-mono tabular-nums text-[var(--text-muted)]">
                      {opt.voterIds.length} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                    <div className="h-full bg-[var(--accent)] transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </label>
              );
            })}
          </div>
          {session ? (
            <button
              type="button"
              disabled={selectedPollOpts.length === 0}
              onClick={async () => {
                await voteThreadPoll(thread.id, selectedPollOpts, session.userId);
                queryClient.invalidateQueries({ queryKey: ['thread', threadId] });
                toast.success('Votul tău a fost înregistrat.');
              }}
              className="cs-btn-primary px-4 py-1.5 text-xs disabled:opacity-50"
            >
              Votează în sondaj
            </button>
          ) : (
            <p className="text-xs text-[var(--text-muted)]">Autentifică-te pentru a vota în sondaj.</p>
          )}
        </div>
      )}

      {/* Posts List */}
      <div className="space-y-4">
        {posts.map((post, idx) => {
          const author = authorsMap[post.authorUsername];
          const canEdit = Boolean(
            session &&
              !banned &&
              (session.userId === post.authorId || session.role === 'admin' || session.role === 'moderator')
          );

          return (
            <article key={post.id} className="cs-card grid grid-cols-1 md:grid-cols-12 overflow-hidden">
              {/* Author Sidebar Card */}
              <aside className="md:col-span-3 p-4 bg-[var(--bg-elevated)]/60 border-b md:border-b-0 md:border-r border-[var(--border-subtle)] flex md:flex-col items-center md:items-start gap-3">
                <span
                  className="w-11 h-11 rounded-full text-sm font-bold text-white flex items-center justify-center uppercase shrink-0"
                  style={{ backgroundColor: author?.avatarColor ?? '#f59e0b' }}
                >
                  {post.authorUsername.slice(0, 2)}
                </span>
                <div className="min-w-0 space-y-0.5 text-xs">
                  <Link
                    href={`/membri/${post.authorUsername}`}
                    className="font-semibold text-sm text-[var(--text-primary)] hover:text-[var(--accent)] block truncate"
                  >
                    {post.authorUsername}
                  </Link>
                  <div className="text-[var(--accent)] font-medium">{author?.rankTitle ?? 'Membru'}</div>
                  <div className="text-[var(--text-muted)] font-mono tabular-nums pt-1 hidden md:block">
                    <div>Reputație: {author?.reputation ?? 0}</div>
                    <div>Postări: {author?.postCount ?? 1}</div>
                    {author && <div>Membru din: {formatRoDate(author.joinedAt)}</div>}
                  </div>
                </div>
              </aside>

              {/* Post Body */}
              <div className="md:col-span-9 p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)] border-b border-[var(--border-subtle)] pb-2">
                    <span>#{idx + 1} · {formatRoDateTime(post.createdAt)}</span>
                    {post.editHistory.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setHistoryPostId(historyPostId === post.id ? null : post.id)}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                      >
                        <History className="w-3.5 h-3.5" />
                        Editat ({post.editHistory.length})
                      </button>
                    )}
                  </div>

                  {historyPostId === post.id && post.editHistory.length > 0 && (
                    <div className="p-3 rounded bg-[var(--bg-elevated)] text-xs space-y-2 border border-[var(--border-subtle)]">
                      <p className="font-semibold text-[var(--text-primary)]">Istoric editări:</p>
                      {post.editHistory.map((h, i) => (
                        <div key={i} className="text-[var(--text-muted)]">
                          <div>{formatRoDateTime(h.editedAt)} ({h.editedBy}):</div>
                          <div className="italic line-through">{h.previousContent}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {editingPostId === post.id ? (
                    <div className="space-y-2">
                      <textarea
                        rows={4}
                        value={editingText}
                        onChange={(e) => setEditingText(e.target.value)}
                        className="cs-input w-full p-3 text-sm"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => editMutation.mutate({ postId: post.id, content: editingText })}
                          className="cs-btn-primary px-3 py-1.5 text-xs"
                        >
                          Salvează editarea
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPostId(null)}
                          className="cs-btn-secondary px-3 py-1.5 text-xs"
                        >
                          Anulează
                        </button>
                      </div>
                    </div>
                  ) : (
                    <SafeMarkdown content={post.content} />
                  )}

                  {post.attachments && post.attachments.length > 0 && (
                    <div className="pt-2 space-y-1">
                      {post.attachments.map((att) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => toast.info(`Descărcare simulată: ${att.name} (${att.sizeKb} KB)`)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono border border-[var(--border-subtle)] rounded bg-[var(--bg-elevated)] hover:border-[var(--accent)]"
                        >
                          <Paperclip className="w-3.5 h-3.5 text-[var(--accent)]" />
                          {att.name} ({att.sizeKb} KB)
                        </button>
                      ))}
                    </div>
                  )}

                  {author?.signature && (
                    <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-muted)] font-mono">
                      {author.signature}
                    </div>
                  )}
                </div>

                {/* Reactions & Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {REACTIONS.map((emoji) => {
                      const users = post.reactions[emoji] ?? [];
                      const reacted = Boolean(session && users.includes(session.userId));
                      return (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            if (!session) {
                              toast.error('Autentifică-te pentru a reacționa.');
                              return;
                            }
                            reactionMutation.mutate({ postId: post.id, emoji });
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs border transition-colors ${
                            reacted
                              ? 'border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)]'
                          }`}
                        >
                          <span>{emoji}</span>
                          <span className="font-mono tabular-nums">{users.length}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                    {session && !banned && !thread.locked && (
                      <button
                        type="button"
                        onClick={() => {
                          setReplyText((prev) => `${prev}\n> **${post.authorUsername} a scris:**\n> ${post.content.slice(0, 140)}\n\n`);
                          toast.info('Citat inserat în răspunsul rapid.');
                        }}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                      >
                        <Quote className="w-3.5 h-3.5" /> Citează
                      </button>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPostId(post.id);
                          setEditingText(post.content);
                        }}
                        className="inline-flex items-center gap-1 hover:text-[var(--text-primary)]"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Editează
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await reportTarget({
                          targetType: 'post',
                          targetId: post.id,
                          targetLabel: `Mesaj în "${thread.title}"`,
                          threadId: thread.id,
                          reporterUsername: session?.username ?? 'vizitator',
                          reason: 'Raport conținut postare forum',
                          excerpt: post.content.slice(0, 180),
                        });
                        toast.success('Postare raportată moderatorilor.');
                      }}
                      className="inline-flex items-center gap-1 hover:text-[var(--danger)]"
                    >
                      <Flag className="w-3.5 h-3.5" /> Raportează
                    </button>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Quick Reply Box */}
      <div className="cs-card p-5 space-y-4">
        <h2 className="font-display text-xl font-bold">{ro.forum.quickReply}</h2>
        {!session ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2">
            <p className="text-sm text-[var(--text-secondary)]">{ro.auth.loginPromptReply}.</p>
            <Link href="/autentificare" className="cs-btn-primary px-4 py-2 text-xs self-start">
              {ro.nav.login}
            </Link>
          </div>
        ) : banned ? (
          <p className="text-sm text-[var(--danger)]">{ro.auth.bannedBanner}</p>
        ) : thread.locked ? (
          <p className="text-sm text-[var(--text-muted)]">Acest subiect este închis și nu mai acceptă răspunsuri noi.</p>
        ) : (
          <div className="space-y-3">
            <RichEditor value={replyText} onChange={setReplyText} placeholder="Scrie răspunsul tău…" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[var(--text-muted)] font-mono">
                {cooldownSec > 0 ? `Limită anti-spam: așteaptă ${cooldownSec}s…` : ro.forum.rateLimitMsg}
              </span>
              <button
                type="button"
                disabled={cooldownSec > 0 || !replyText.trim() || replyMutation.isPending}
                onClick={() => replyMutation.mutate()}
                className="cs-btn-primary px-5 py-2 text-xs disabled:opacity-50"
              >
                {replyMutation.isPending ? 'Se trimite…' : 'Publică răspunsul'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
