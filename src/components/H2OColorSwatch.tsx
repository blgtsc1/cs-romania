'use client';

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { Paintbrush, X } from 'lucide-react';

interface AccentPreset {
  id: string;
  label: string;
  accent: string;
  accentTop: string;
  accentHover: string;
  accentFg: string;
}

const H2O_PRESETS: AccentPreset[] = [
  { id: 'orange', label: 'Orange', accent: '#ff5722', accentTop: '#ff9800', accentHover: '#ffb23e', accentFg: '#ffffff' },
  { id: 'red', label: 'Red', accent: '#ff3d00', accentTop: '#ff6e40', accentHover: '#ff8a65', accentFg: '#ffffff' },
  { id: 'yellow', label: 'Yellow', accent: '#f5b800', accentTop: '#ffeb3b', accentHover: '#fff176', accentFg: '#141414' },
  { id: 'green', label: 'Green', accent: '#7cb342', accentTop: '#9ccc65', accentHover: '#aed581', accentFg: '#ffffff' },
  { id: 'blue', label: 'Blue', accent: '#03a9f4', accentTop: '#29b6f6', accentHover: '#4fc3f7', accentFg: '#ffffff' },
  { id: 'purple', label: 'Purple', accent: '#8e24aa', accentTop: '#ab47bc', accentHover: '#ce93d8', accentFg: '#ffffff' },
  { id: 'pink', label: 'Hot Pink', accent: '#e91e63', accentTop: '#f06292', accentHover: '#f48fb1', accentFg: '#ffffff' },
  { id: 'nuclear', label: 'Nuclear', accent: '#00e676', accentTop: '#69f0ae', accentHover: '#b9f6ca', accentFg: '#141414' },
];

const STORAGE_KEY = 'csro-h2o-accent';
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || 'orange';
  } catch {
    return 'orange';
  }
}

function getServerSnapshot(): string {
  return 'orange';
}

function applyPreset(preset: AccentPreset) {
  const root = document.documentElement;
  root.style.setProperty('--accent', preset.accent);
  root.style.setProperty('--accent-top', preset.accentTop);
  root.style.setProperty('--accent-hover', preset.accentHover);
  root.style.setProperty('--accent-fg', preset.accentFg);
}

export function H2OColorSwatch() {
  const [open, setOpen] = useState(false);
  const activeId = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    const found = H2O_PRESETS.find((p) => p.id === activeId) ?? H2O_PRESETS[0];
    applyPreset(found);
  }, [activeId]);

  const selectPreset = (preset: AccentPreset) => {
    applyPreset(preset);
    try {
      window.localStorage.setItem(STORAGE_KEY, preset.id);
    } catch {
      // Ignore storage errors
    }
    listeners.forEach((cb) => cb());
  };

  return (
    <div className="hidden xl:flex fixed left-0 top-32 z-40 items-start">
      {open && (
        <div className="w-[132px] bg-[#161616] border border-white/10 shadow-2xl p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-display uppercase tracking-wider text-white/60 px-1 pb-1 border-b border-white/10">
            <span>Culoare H2O</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Închide selector culoare"
              className="text-white/60 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            {H2O_PRESETS.map((preset) => {
              const active = preset.id === activeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => selectPreset(preset)}
                  className={`w-full py-1.5 px-2 text-xs font-display font-semibold uppercase tracking-wide text-center transition-transform hover:brightness-110 cursor-pointer ${
                    active ? 'ring-2 ring-white' : ''
                  }`}
                  style={{
                    background: `linear-gradient(180deg, ${preset.accentTop} 0%, ${preset.accent} 100%)`,
                    color: preset.accentFg,
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title="Selector culoare accent H2O"
        aria-label="Selector culoare accent H2O"
        className="w-9 h-9 flex items-center justify-center text-white shadow-lg transition-transform hover:brightness-110 cursor-pointer"
        style={{
          background: 'linear-gradient(180deg, var(--accent-top) 0%, var(--accent) 100%)',
        }}
      >
        <Paintbrush className="w-4 h-4" />
      </button>
    </div>
  );
}
