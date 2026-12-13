'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Check, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { createForumThread, fetchForumIndex, getMockDb } from '@/src/api/client';
import { isMemberBanned } from '@/src/lib/domain-rules';
import { persistForumThreadToFirestore } from '@/src/lib/firebaseService';
import { ro } from '@/src/i18n/ro';
import { useAppStore } from '@/src/store/useAppStore';
import type { ThreadPrefix } from '@/src/types/domain';
import { RichEditor } from '@/src/components/ui/RichEditor';

const DRAFT_KEY = 'new-forum-thread';

export default function NewThreadPage() {
  const router = useRouter();
  const session = useAppStore((s) => s.session);
  const savedDraft = useAppStore((s) => s.drafts[DRAFT_KEY]);
  const saveDraft = useAppStore((s) => s.saveDraft);
  const clearDraft = useAppStore((s) => s.clearDraft);

  const { data: indexData } = useQuery({
    queryKey: ['forum-index'],
    queryFn: fetchForumIndex,
  });

  const [forumId, setForumId] = useState('forum-4');
  const [title, setTitle] = useState(savedDraft?.title ?? '');
  const [prefix, setPrefix] = useState<string>(savedDraft?.prefix ?? '');
  const [tags, setTags] = useState(savedDraft?.tags ?? 'cs16, rehlds');
  const [body, setBody] = useState(savedDraft?.body ?? '');
  const [includePoll, setIncludePoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollMulti, setPollMulti] = useState(false);
  const [pollOptions, setPollOptions] = useState(['de_dust2', 'de_inferno']);
  const [draftIndicator, setDraftIndicator] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Autosave draft to localStorage (via Zustand persist)
  useEffect(() => {
    if (!title && !body) return;
    const t = setTimeout(() => {
      saveDraft(DRAFT_KEY, { title, body, prefix, tags });
      setDraftIndicator(true);
    }, 650);
    return () => clearTimeout(t);
  }, [title, body, prefix, tags, saveDraft]);

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="cs-card p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold">{ro.auth.loginPromptAction}</h1>
          <Link href="/autentificare" className="cs-btn-primary inline-block px-5 py-2 text-xs">
            {ro.nav.login}
          </Link>
        </div>
      </div>
    );
  }

  const member = getMockDb().members.find((m) => m.id === session.userId);
  if (isMemberBanned(member)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="cs-card p-8 text-center text-sm text-[var(--danger)]">{ro.auth.bannedBanner}</div>
      </div>
    );
  }

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 5) {
      toast.error('Titlul trebuie să aibă cel puțin 5 caractere.');
      return;
    }
    if (body.trim().length < 10) {
      toast.error('Conținutul mesajului este prea scurt.');
      return;
    }

    setSubmitting(true);
    try {
      const validPollOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
      const thr = await createForumThread({
        forumId,
        title,
        content: body,
        prefix: (prefix || null) as ThreadPrefix,
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        authorId: session.userId,
        authorUsername: session.username,
        poll:
          includePoll && pollQuestion.trim() && validPollOpts.length >= 2
            ? { question: pollQuestion.trim(), multipleChoice: pollMulti, options: validPollOpts }
            : undefined,
      });
      let savedInCloud = false;
      try {
        savedInCloud = await persistForumThreadToFirestore(thr, body);
      } catch (cloudErr) {
        console.error('Firestore forum thread sync error:', cloudErr);
      }
      clearDraft(DRAFT_KEY);
      toast.success(savedInCloud ? 'Subiect publicat și salvat în Firestore!' : 'Subiect publicat!');
      router.push(`/forum/subiect/${thr.id}`);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-3xl font-bold">Creează subiect nou</h1>
          <p className="text-xs text-[var(--text-muted)]">Editor Tiptap cu previzualizare sanitizată și salvare automată ciornă.</p>
        </div>
        {draftIndicator && (
          <span className="inline-flex items-center gap-1 text-xs text-[var(--success)]">
            <Check className="w-3.5 h-3.5" />
            {ro.forum.draftSaved}
          </span>
        )}
      </div>

      <form onSubmit={handlePublish} className="cs-card p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2 space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Secțiune forum</label>
            <select
              value={forumId}
              onChange={(e) => setForumId(e.target.value)}
              className="cs-input w-full px-3 py-2 text-sm"
            >
              {(indexData?.forums ?? []).map((f) => (
                <option key={f.id} value={f.id}>{f.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-[var(--text-secondary)]">Prefix</label>
            <select
              value={prefix}
              onChange={(e) => setPrefix(e.target.value)}
              className="cs-input w-full px-3 py-2 text-sm"
            >
              <option value="">Fără prefix</option>
              <option value="Întrebare">[Întrebare]</option>
              <option value="Ghid">[Ghid]</option>
              <option value="Important">[Important]</option>
              <option value="Rezolvat">[Rezolvat]</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">Titlu subiect</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="ex: Ghid optimizare ReAPI și plugins.ini pentru 32/32"
            className="cs-input w-full px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">Conținut</label>
          <RichEditor value={body} onChange={setBody} />
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[var(--text-secondary)]">Etichete (separate prin virgulă)</label>
          <input value={tags} onChange={(e) => setTags(e.target.value)} className="cs-input w-full px-3 py-2 text-sm" />
        </div>

        {/* Optional Poll Builder */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={includePoll} onChange={(e) => setIncludePoll(e.target.checked)} />
            <span>Atașează un sondaj la acest subiect</span>
          </label>

          {includePoll && (
            <div className="p-4 rounded bg-[var(--bg-elevated)] space-y-3 text-sm">
              <input
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                placeholder="Întrebarea sondajului…"
                className="cs-input w-full px-3 py-2 text-sm"
              />
              <label className="inline-flex items-center gap-2 text-xs">
                <input type="checkbox" checked={pollMulti} onChange={(e) => setPollMulti(e.target.checked)} />
                <span>Permite alegere multiplă</span>
              </label>
              <div className="space-y-2">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex gap-2">
                    <input
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      placeholder={`Opțiunea ${idx + 1}`}
                      className="cs-input flex-1 px-3 py-1.5 text-xs"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 text-[var(--danger)]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                  className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" /> Adaugă opțiune
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Link href="/forum" className="cs-btn-secondary px-4 py-2 text-xs">Anulează</Link>
          <button type="submit" disabled={submitting} className="cs-btn-primary px-5 py-2 text-xs">
            {submitting ? 'Se publică…' : 'Publică subiectul'}
          </button>
        </div>
      </form>
    </div>
  );
}
