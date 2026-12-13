import React from 'react';
import Link from 'next/link';
import { Compass } from 'lucide-react';
import { ro } from '@/src/i18n/ro';

export default function NotFound() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20">
      <div className="cs-card p-8 text-center space-y-4">
        <Compass className="w-10 h-10 mx-auto text-[var(--accent)]" />
        <h1 className="font-display text-3xl font-bold">{ro.auth.notFoundTitle}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{ro.auth.notFoundDesc}</p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/" className="cs-btn-primary px-5 py-2 text-xs">
            {ro.common.backHome}
          </Link>
          <Link href="/servere" className="cs-btn-secondary px-5 py-2 text-xs">
            {ro.nav.servers}
          </Link>
        </div>
      </div>
    </div>
  );
}
