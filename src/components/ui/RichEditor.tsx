'use client';

import React, { useState } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import LinkExtension from '@tiptap/extension-link';
import ImageExtension from '@tiptap/extension-image';
import Placeholder from '@tiptap/extension-placeholder';
import {
  Bold,
  Italic,
  List,
  Code,
  Quote,
  Link as LinkIcon,
  Image as ImageIcon,
  EyeOff,
  Sparkles,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ro } from '@/src/i18n/ro';
import { SafeMarkdown } from './SafeMarkdown';

interface RichEditorProps {
  value: string;
  onChange: (markdownText: string) => void;
  placeholder?: string;
  showPreviewTab?: boolean;
  showAiImprove?: boolean;
}

export function RichEditor({
  value,
  onChange,
  placeholder = 'Scrie mesajul tău aici…',
  showPreviewTab = true,
  showAiImprove = true,
}: RichEditorProps) {
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [improving, setImproving] = useState(false);
  const [aiBadge, setAiBadge] = useState<string | null>(null);
  const [linkInput, setLinkInput] = useState('');
  const [imageInput, setImageInput] = useState('');
  const [activePopover, setActivePopover] = useState<'none' | 'link' | 'image'>('none');

  const editor = useEditor({
    extensions: [
      StarterKit,
      LinkExtension.configure({ openOnClick: false }),
      ImageExtension,
      Placeholder.configure({ placeholder }),
    ],
    content: value || '',
    immediatelyRender: false,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getText({ blockSeparator: '\n\n' }));
    },
  });

  const insertSnippet = (snippet: string) => {
    if (!editor) return;
    editor.chain().focus().insertContent(snippet).run();
    onChange(editor.getText({ blockSeparator: '\n\n' }));
  };

  const handleApplyLink = () => {
    const url = linkInput.trim();
    if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) {
      toast.error('Folosește un link valid (http:// sau https://).');
      return;
    }
    insertSnippet(` [link](${url}) `);
    setLinkInput('');
    setActivePopover('none');
  };

  const handleApplyImage = () => {
    const url = imageInput.trim();
    if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) {
      toast.error('Folosește o adresă URL validă de imagine (https://).');
      return;
    }
    insertSnippet(`\n![imagine](${url})\n`);
    setImageInput('');
    setActivePopover('none');
  };

  const handleImproveText = async () => {
    const current = value.trim();
    if (!current) {
      toast.error('Scrie câteva cuvinte înainte de a cere îmbunătățirea textului.');
      return;
    }
    setImproving(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'improve_text', payload: { text: current } }),
      });
      const data = (await res.json()) as { improved?: string; offlineMode?: boolean };
      if (data.improved) {
        onChange(data.improved);
        editor?.commands.setContent(data.improved);
        setAiBadge(data.offlineMode ? ro.forum.offlineAiLabel : ro.forum.aiGeneratedBadge);
        toast.success('Text îmbunătățit cu succes.');
      }
    } catch {
      toast.error('Nu s-a putut contacta asistentul AI.');
    } finally {
      setImproving(false);
    }
  };

  return (
    <div className="border border-[var(--border-subtle)] rounded-[var(--radius-card)] bg-[var(--bg-elevated)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBold().run()}
            title="Aldin"
            aria-label="Aldin"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Bold className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleItalic().run()}
            title="Cursiv"
            aria-label="Cursiv"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Italic className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBulletList().run()}
            title="Listă"
            aria-label="Listă"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <List className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
            title="Bloc cod"
            aria-label="Bloc cod"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Code className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            title="Citat"
            aria-label="Citat"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <Quote className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePopover((p) => (p === 'link' ? 'none' : 'link'))}
            title="Adaugă link"
            aria-label="Adaugă link"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <LinkIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setActivePopover((p) => (p === 'image' ? 'none' : 'image'))}
            title="Imagine prin URL"
            aria-label="Imagine prin URL"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ImageIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => insertSnippet(' ||text ascuns spoiler|| ')}
            title="Spoiler"
            aria-label="Spoiler"
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <EyeOff className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          {aiBadge && <span className="text-xs text-[var(--text-muted)]">{aiBadge}</span>}
          {showAiImprove && (
            <button
              type="button"
              disabled={improving}
              onClick={handleImproveText}
              className="cs-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs whitespace-nowrap"
            >
              {improving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />}
              {ro.forum.improveText}
            </button>
          )}
          {showPreviewTab && (
            <div className="inline-flex rounded border border-[var(--border-subtle)] overflow-hidden text-xs">
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`px-2.5 py-1 ${mode === 'edit' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-medium' : 'text-[var(--text-secondary)]'}`}
              >
                Editor
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`px-2.5 py-1 ${mode === 'preview' ? 'bg-[var(--accent)] text-[var(--accent-fg)] font-medium' : 'text-[var(--text-secondary)]'}`}
              >
                Previzualizare
              </button>
            </div>
          )}
        </div>
      </div>

      {activePopover === 'link' && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <input
            type="url"
            value={linkInput}
            onChange={(e) => setLinkInput(e.target.value)}
            placeholder="https://exemplu.ro"
            className="cs-input flex-1 px-2.5 py-1 text-xs"
          />
          <button type="button" onClick={handleApplyLink} className="cs-btn-primary px-3 py-1 text-xs">
            Inserează
          </button>
        </div>
      )}

      {activePopover === 'image' && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <input
            type="url"
            value={imageInput}
            onChange={(e) => setImageInput(e.target.value)}
            placeholder="https://exemplu.ro/captura.png"
            className="cs-input flex-1 px-2.5 py-1 text-xs"
          />
          <button type="button" onClick={handleApplyImage} className="cs-btn-primary px-3 py-1 text-xs">
            Inserează imagine
          </button>
        </div>
      )}

      <div className="p-3.5 text-sm">
        {mode === 'edit' ? (
          <EditorContent editor={editor} />
        ) : value.trim() ? (
          <SafeMarkdown content={value} />
        ) : (
          <p className="text-xs text-[var(--text-muted)]">Nimic de previzualizat încă.</p>
        )}
      </div>
    </div>
  );
}
