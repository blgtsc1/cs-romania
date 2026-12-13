'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Edit3, Loader2, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  deleteCommunityServer,
  fetchCommunityServersByOwner,
  updateCommunityServer,
  verifyCommunityServerNow,
} from '@/src/api/client';
import { useAppStore } from '@/src/store/useAppStore';
import type { ServerEntry } from '@/src/types/domain';
import { EmptyState, ErrorRetryState, SkeletonList, StatusText } from '@/src/components/ui/CommonUI';

export default function MyCommunityServersPage() {
  const session = useAppStore((s) => s.session);
  const queryClient = useQueryClient();

  const [editing, setEditing] = useState<ServerEntry | null>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '', ip: '', port: 27015, tags: '' });
  const [verifyHostname, setVerifyHostname] = useState<Record<string, string>>({});
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  const { data: servers = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['my-community-servers', session?.userId],
    queryFn: () => fetchCommunityServersByOwner(session!.userId),
    enabled: Boolean(session),
  });

  const updateMutation = useMutation({
    mutationFn: () =>
      updateCommunityServer(editing!.id, {
        name: editForm.name,
        description: editForm.description,
        ip: editForm.ip,
        port: Number(editForm.port),
        tags: editForm.tags.split(',').map((t) => t.trim()).filter(Boolean),
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['my-community-servers'] });
      toast.success(
        res.requiresReverification
          ? `IP/Port modificat! Serverul necesită reverificare cu codul ${res.server.verificationCode}.`
          : 'Server actualizat cu succes.'
      );
      setEditing(null);
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteCommunityServer(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-community-servers'] });
      toast.success('Server șters din lista ta.');
    },
  });

  const handleVerify = async (srv: ServerEntry) => {
    setVerifyingId(srv.id);
    try {
      const host = verifyHostname[srv.id] ?? `${srv.name} ${srv.verificationCode ?? ''}`;
      const res = await verifyCommunityServerNow(srv.id, host);
      queryClient.invalidateQueries({ queryKey: ['my-community-servers'] });
      if (res.verified) toast.success(res.message);
      else toast.error(res.message);
    } finally {
      setVerifyingId(null);
    }
  };

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="cs-card p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold">Autentificare necesară</h1>
          <Link href="/autentificare" className="cs-btn-primary inline-block px-5 py-2.5 text-sm">
            Autentificare
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Serverele mele comunitare</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Gestionează serverele înscrise de tine, verifică codul CSRO-XXXX sau actualizează datele.
          </p>
        </div>
        <Link href="/servere/adauga" className="cs-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs">
          <Plus className="w-4 h-4" />
          Adaugă server nou
        </Link>
      </div>

      {isError ? (
        <ErrorRetryState onRetry={() => refetch()} />
      ) : isLoading ? (
        <SkeletonList count={3} />
      ) : servers.length === 0 ? (
        <EmptyState
          title="Nu ai servere comunitare înscrise"
          description="Adaugă serverul tău de CS 1.6, CS2 sau TeamSpeak 3 pentru a fi monitorizat în director."
          action={<Link href="/servere/adauga" className="cs-btn-primary px-4 py-2 text-xs">Adaugă primul server</Link>}
        />
      ) : (
        <div className="space-y-4">
          {servers.map((srv) => (
            <div key={srv.id} className="cs-card p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <StatusText status={srv.verificationStatus} />
                    <span>·</span>
                    <span className="font-mono text-[var(--text-muted)]">{srv.ip}:{srv.port}</span>
                    <span>·</span>
                    <span className="uppercase font-mono text-[var(--text-muted)]">{srv.game}</span>
                  </div>
                  <h2 className="text-base font-semibold text-[var(--text-primary)]">{srv.name}</h2>
                  <p className="text-xs text-[var(--text-secondary)]">{srv.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(srv);
                      setEditForm({
                        name: srv.name,
                        description: srv.description,
                        ip: srv.ip,
                        port: srv.port,
                        tags: srv.tags.join(', '),
                      });
                    }}
                    className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Editează
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(srv.id)}
                    className="cs-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 text-xs text-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Șterge
                  </button>
                </div>
              </div>

              {srv.verificationStatus !== 'verified' && srv.verificationCode && (
                <div className="p-3.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] space-y-2.5 text-xs">
                  <p className="text-[var(--text-secondary)]">
                    Cod necesar în hostname: <strong className="font-mono text-[var(--accent)]">{srv.verificationCode}</strong>
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={verifyHostname[srv.id] ?? `${srv.name} ${srv.verificationCode}`}
                      onChange={(e) => setVerifyHostname((prev) => ({ ...prev, [srv.id]: e.target.value }))}
                      className="cs-input flex-1 px-3 py-1.5 font-mono text-xs"
                    />
                    <button
                      type="button"
                      disabled={verifyingId === srv.id}
                      onClick={() => handleVerify(srv)}
                      className="cs-btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs whitespace-nowrap"
                    >
                      {verifyingId === srv.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      Verifică acum
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4" role="dialog" aria-modal="true">
          <div className="cs-card w-full max-w-md p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Editează serverul</h2>
            <p className="text-xs text-[var(--warning)]">
              Atenție: modificarea adresei IP sau a portului va trimite serverul înapoi la verificare.
            </p>
            <div className="space-y-3 text-sm">
              <input
                value={editForm.name}
                onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Nume server"
                className="cs-input w-full px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  value={editForm.ip}
                  onChange={(e) => setEditForm((f) => ({ ...f, ip: e.target.value }))}
                  placeholder="203.0.113.x"
                  className="col-span-2 cs-input px-3 py-2 text-sm font-mono"
                />
                <input
                  type="number"
                  value={editForm.port}
                  onChange={(e) => setEditForm((f) => ({ ...f, port: Number(e.target.value) }))}
                  className="cs-input px-3 py-2 text-sm font-mono"
                />
              </div>
              <textarea
                rows={3}
                value={editForm.description}
                onChange={(e) => setEditForm((f) => ({ ...f, description: e.target.value }))}
                className="cs-input w-full p-3 text-sm"
              />
              <input
                value={editForm.tags}
                onChange={(e) => setEditForm((f) => ({ ...f, tags: e.target.value }))}
                placeholder="public, 24/7"
                className="cs-input w-full px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="cs-btn-secondary px-4 py-2 text-xs">
                Anulează
              </button>
              <button
                type="button"
                disabled={updateMutation.isPending}
                onClick={() => updateMutation.mutate()}
                className="cs-btn-primary px-4 py-2 text-xs"
              >
                Salvează modificările
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
