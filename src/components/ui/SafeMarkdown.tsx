'use client';

import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { sanitizeSchema } from '@/src/lib/domain-rules';

/**
 * Renders user-authored markdown strictly through remark-gfm + rehype-sanitize.
 * Supports ||spoiler|| blocks safely without dangerouslySetInnerHTML.
 */
export function SafeMarkdown({ content }: { content: string }) {
  const segments = content.split(/(\|\|[^|]+\|\|)/g);

  return (
    <div className="prose prose-sm max-w-none text-[var(--text-secondary)] prose-headings:text-[var(--text-primary)] prose-strong:text-[var(--text-primary)] prose-code:text-[var(--accent)] prose-code:font-mono prose-pre:bg-[var(--bg-canvas)] prose-pre:border prose-pre:border-[var(--border-subtle)] prose-a:text-[var(--accent)]">
      {segments.map((seg, idx) => {
        if (seg.startsWith('||') && seg.endsWith('||') && seg.length > 4) {
          return <SpoilerBlock key={idx} text={seg.slice(2, -2)} />;
        }
        return (
          <ReactMarkdown
            key={idx}
            remarkPlugins={[remarkGfm]}
            rehypePlugins={[[rehypeSanitize, sanitizeSchema]]}
          >
            {seg}
          </ReactMarkdown>
        );
      })}
    </div>
  );
}

function SpoilerBlock({ text }: { text: string }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <button
      type="button"
      onClick={() => setRevealed((v) => !v)}
      className="my-2 block w-full text-left px-3 py-2 border border-[var(--border-subtle)] rounded bg-[var(--bg-elevated)] text-xs"
    >
      <span className="font-semibold text-[var(--text-primary)] mr-2">
        {revealed ? 'Ascunde spoiler:' : 'Arată spoiler:'}
      </span>
      <span className={revealed ? 'text-[var(--text-secondary)]' : 'blur-sm select-none text-[var(--text-muted)]'}>
        {text}
      </span>
    </button>
  );
}
