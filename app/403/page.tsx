import React from 'react';
import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { ro } from '@/src/i18n/ro';

export default function ForbiddenPage() {
  return (
    <div className="max-w-xl mx-auto px-4 py-20">
      <div className="cs-card p-8 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 mx-auto text-[var(--danger)]" />
        <h1 className="font-display text-3xl font-bold">{ro.auth.forbiddenTitle}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{ro.auth.forbiddenDesc}</p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/autentificare" className="cs-btn-primary px-5 py-2 text-xs">
            {ro.nav.login}
          </Link>
          <Link href="/" className="cs-btn-secondary px-5 py-2 text-xs">
            {ro.common.backHome}
          </Link>
        </div>
      </div>
    </div>
  );
}
