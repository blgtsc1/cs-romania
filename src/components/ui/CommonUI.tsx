'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react';
import { ro } from '@/src/i18n/ro';

export function CountUpNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    let raf = 0;
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 380;
    const startTime = performance.now();

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Number((start + diff * eased).toFixed(Number.isInteger(value) ? 0 : 2)));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span className="tabular-nums font-mono">
      {Number.isInteger(value) ? Math.round(display).toLocaleString('ro-RO') : display.toFixed(2)}
      {suffix}
    </span>
  );
}

export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div className="cs-card p-5 space-y-3 animate-pulse" aria-busy="true" aria-label={ro.common.loading}>
      <div className="h-4 w-1/3 rounded bg-[var(--bg-elevated)]" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-3 w-full rounded bg-[var(--bg-elevated)] opacity-80" />
      ))}
    </div>
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} rows={2} />
      ))}
    </div>
  );
}

export function ErrorRetryState({
  message = 'A apărut o eroare la încărcarea datelor.',
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="cs-card p-8 text-center space-y-4">
      <AlertTriangle className="w-8 h-8 mx-auto text-[var(--danger)]" aria-hidden="true" />
      <p className="text-sm text-[var(--text-secondary)]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="cs-btn-secondary inline-flex items-center gap-2 px-4 py-2 text-sm whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4" />
          {ro.common.retry}
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="cs-card p-10 text-center space-y-3">
      <Inbox className="w-8 h-8 mx-auto text-[var(--text-muted)]" aria-hidden="true" />
      <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
      {description && <p className="text-sm text-[var(--text-muted)] max-w-md mx-auto">{description}</p>}
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function StatusText({
  status,
  live = false,
}: {
  status: 'online' | 'offline' | 'maintenance' | 'inactive' | 'verified' | 'pending' | 'under_review' | 'rejected' | 'banned';
  live?: boolean;
}) {
  const map: Record<string, { label: string; color: string }> = {
    online: { label: 'Online', color: 'var(--success)' },
    offline: { label: 'Offline', color: 'var(--danger)' },
    maintenance: { label: 'Mentenanță', color: 'var(--warning)' },
    inactive: { label: 'Inactiv', color: 'var(--text-muted)' },
    verified: { label: 'Verificat', color: 'var(--success)' },
    pending: { label: 'În așteptare', color: 'var(--warning)' },
    under_review: { label: 'În verificare', color: 'var(--warning)' },
    rejected: { label: 'Respins', color: 'var(--danger)' },
    banned: { label: 'Blocat', color: 'var(--danger)' },
  };
  const info = map[status] ?? { label: status, color: 'var(--text-muted)' };
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap" style={{ color: info.color }}>
      <span
        className={`w-2 h-2 rounded-full inline-block ${live && status === 'online' ? 'animate-pulse' : ''}`}
        style={{ backgroundColor: info.color }}
        aria-hidden="true"
      />
      {info.label}
    </span>
  );
}
