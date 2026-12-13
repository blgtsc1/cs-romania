'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'A apărut o eroare neașteptată.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'A apărut o eroare la încărcarea datelor.';
      if (this.state.message.includes('permission') || this.state.message.includes('PERMISSION_DENIED')) {
        friendly = 'Nu ai permisiunile necesare pentru această operațiune. Verifică autentificarea și confirmarea adresei de email.';
      } else if (this.state.message.includes('Quota exceeded')) {
        friendly = 'Limita zilnică Firestore a fost atinsă temporar. Încearcă din nou mai târziu.';
      }

      return (
        <div className="max-w-xl mx-auto px-4 py-16">
          <div className="cs-card p-8 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 mx-auto text-[var(--warning)]" />
            <h2 className="font-display text-2xl font-bold">Ceva nu a funcționat corect</h2>
            <p className="text-sm text-[var(--text-secondary)]">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                if (typeof window !== 'undefined') window.location.reload();
              }}
              className="cs-btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reîncarcă pagina
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
