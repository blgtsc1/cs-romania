'use client';

import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '@/src/hooks/usePWAInstall';
import { ro } from '@/src/i18n/ro';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIosGuide, setShowIosGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="cs-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
        {ro.common.installPwa}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIosGuide(true)}
          className="cs-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-[var(--accent)]" />
          Instalează (iOS)
        </button>

        {showIosGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
            <div className="cs-card w-full max-w-sm p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">Instalează CS Romania pe iOS</h3>
                <button
                  type="button"
                  onClick={() => setShowIosGuide(false)}
                  aria-label="Închide"
                  className="p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="list-decimal list-inside space-y-2 text-sm text-[var(--text-secondary)]">
                <li>Apasă butonul <strong>Partajare (Share)</strong> din bara Safari.</li>
                <li>Derulează și selectează <strong>Adaugă pe ecranul principal</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="cs-btn-primary w-full py-2 text-sm"
              >
                Am înțeles
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;
  return (
    <div className="fixed bottom-16 md:bottom-4 left-4 z-50 flex items-center gap-2 rounded-[var(--radius-btn)] bg-[var(--warning)] px-3 py-1.5 text-xs font-semibold text-black shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      Mod offline — se folosesc datele locale.
    </div>
  );
}
