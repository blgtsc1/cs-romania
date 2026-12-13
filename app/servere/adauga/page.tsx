'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Copy, Loader2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { getMockDb, submitCommunityServer, verifyCommunityServerNow } from '@/src/api/client';
import { checkServerSubmissionLimit, isMemberBanned, validateServerAddress } from '@/src/lib/domain-rules';
import { persistCommunityServerToFirestore } from '@/src/lib/firebaseService';
import { ro } from '@/src/i18n/ro';
import { useAppStore } from '@/src/store/useAppStore';
import type { GameType, ServerEntry, ServerRegion } from '@/src/types/domain';

const addServerSchema = z.object({
  ip: z.string().min(7, 'Introdu o adresă IP validă (203.0.113.x sau 198.51.100.x).'),
  port: z.coerce.number().int().min(1, 'Port minim 1').max(65535, 'Port maxim 65535'),
  game: z.enum(['cs16', 'cs2', 'ts3']),
  region: z.enum(['București', 'Cluj-Napoca', 'Frankfurt']),
  name: z.string().min(3, 'Numele trebuie să aibă cel puțin 3 caractere.').max(80),
  description: z.string().min(10, 'Descriere minim 10 caractere.').max(300, 'Maxim 300 de caractere.'),
  tags: z.string().optional(),
  contactEmail: z.string().email('Introdu un email de contact valid (nu va fi afișat public).'),
});

type AddServerForm = z.infer<typeof addServerSchema>;

export default function AddServerPage() {
  const session = useAppStore((s) => s.session);
  const submissionTimestamps = useAppStore((s) => s.serverSubmissionTimestampsMs);
  const recordServerSubmission = useAppStore((s) => s.recordServerSubmission);

  const [createdServer, setCreatedServer] = useState<ServerEntry | null>(null);
  const [simulatedHostname, setSimulatedHostname] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [duplicateLink, setDuplicateLink] = useState<{ id: string; message: string } | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<AddServerForm>({
    resolver: zodResolver(addServerSchema) as never,
    defaultValues: {
      ip: '203.0.113.205',
      port: 27015,
      game: 'cs16',
      region: 'București',
      name: '',
      description: '',
      tags: 'public, 24/7, rehlds',
      contactEmail: session?.email ?? '',
    },
  });

  if (!session) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="cs-card p-8 text-center space-y-4">
          <ShieldAlert className="w-8 h-8 mx-auto text-[var(--accent)]" />
          <h1 className="font-display text-2xl font-bold">Autentificare necesară</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Doar membrii autentificați pot adăuga servere în directorul comunității CS Romania.
          </p>
          <Link href="/autentificare" className="cs-btn-primary inline-block px-5 py-2.5 text-sm">
            {ro.nav.login}
          </Link>
        </div>
      </div>
    );
  }

  const db = getMockDb();
  const member = db.members.find((m) => m.id === session.userId);
  if (isMemberBanned(member)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="cs-card p-8 text-center space-y-3">
          <h1 className="font-display text-2xl font-bold text-[var(--danger)]">Cont suspendat</h1>
          <p className="text-sm text-[var(--text-secondary)]">{ro.auth.bannedBanner}</p>
        </div>
      </div>
    );
  }

  const limit = checkServerSubmissionLimit(submissionTimestamps);
  const descLen = (watch('description') ?? '').length;

  const onSubmit = async (values: AddServerForm) => {
    setDuplicateLink(null);
    if (!limit.allowed) {
      toast.error('Ai atins limita de 3 servere adăugate în ultimele 24 de ore.');
      return;
    }

    const addrCheck = validateServerAddress(values.ip, values.port, db.settings.blockedAddresses);
    if (!addrCheck.valid) {
      toast.error(addrCheck.error);
      return;
    }

    try {
      const srv = await submitCommunityServer({
        ip: values.ip,
        port: values.port,
        game: values.game as GameType,
        region: values.region as ServerRegion,
        name: values.name,
        description: values.description,
        tags: (values.tags ?? '')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
        contactEmail: values.contactEmail,
        ownerId: session.userId,
        ownerUsername: session.username,
      });
      recordServerSubmission();
      let savedInCloud = false;
      try {
        savedInCloud = await persistCommunityServerToFirestore(srv);
      } catch (cloudErr) {
        console.error('Firestore community server sync error:', cloudErr);
      }
      setCreatedServer(srv);
      setSimulatedHostname(srv.name);
      setVerifyFeedback(null);
      toast.success(
        savedInCloud
          ? `Server salvat în Firestore! Cod de verificare: ${srv.verificationCode}`
          : `Server înregistrat! Cod de verificare: ${srv.verificationCode}`
      );
    } catch (err) {
      const typed = err as Error & { duplicateId?: string };
      if (typed.duplicateId) {
        setDuplicateLink({ id: typed.duplicateId, message: typed.message });
      }
      toast.error(typed.message || 'Eroare la înregistrarea serverului.');
    }
  };

  const handleVerifyNow = async () => {
    if (!createdServer) return;
    setVerifying(true);
    setVerifyFeedback(null);
    try {
      const res = await verifyCommunityServerNow(createdServer.id, simulatedHostname);
      setCreatedServer(res.server);
      setVerifyFeedback({ ok: res.verified, message: res.message });
      if (res.verified) {
        toast.success('Serverul a fost verificat și publicat!');
      } else {
        toast.error(res.message);
      }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="font-display text-3xl font-bold">Adaugă serverul tău</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Listează serverul tău CS 1.6, CS2 sau TeamSpeak 3 în directorul public CS Romania.
        </p>
      </div>

      {/* Submission Daily Quota */}
      <div className="cs-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <span className="text-[var(--text-secondary)]">
          Limită zilnică: <strong className="text-[var(--text-primary)]">{limit.remainingCount} / 3</strong> înscrieri disponibile azi.
        </span>
        {!limit.allowed && (
          <span className="font-mono text-[var(--warning)]">
            Disponibil din nou în {Math.ceil(limit.retryAfterSeconds / 3600)} ore
          </span>
        )}
      </div>

      {!createdServer ? (
        <form onSubmit={handleSubmit(onSubmit)} className="cs-card p-6 space-y-5">
          <div className="p-3.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-xs text-[var(--text-secondary)]">
            {ro.servers.mockRangeNote}
          </div>

          {duplicateLink && (
            <div className="p-3.5 rounded border border-[var(--danger)] bg-[var(--danger)]/10 text-xs flex items-center justify-between gap-3">
              <span className="text-[var(--text-primary)]">{duplicateLink.message}</span>
              <Link href={`/servere/${duplicateLink.id}`} className="underline font-semibold whitespace-nowrap">
                Vezi listarea existentă
              </Link>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <label htmlFor="ip" className="block text-xs font-medium text-[var(--text-secondary)]">
                IP sau hostname
              </label>
              <input id="ip" {...register('ip')} className="cs-input w-full px-3 py-2 text-sm font-mono" />
              {errors.ip && <p className="text-xs text-[var(--danger)]">{errors.ip.message}</p>}
            </div>
            <div className="space-y-1.5">
              <label htmlFor="port" className="block text-xs font-medium text-[var(--text-secondary)]">
                Port (1–65535)
              </label>
              <input id="port" type="number" {...register('port')} className="cs-input w-full px-3 py-2 text-sm font-mono" />
              {errors.port && <p className="text-xs text-[var(--danger)]">{errors.port.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="game" className="block text-xs font-medium text-[var(--text-secondary)]">Joc</label>
              <select id="game" {...register('game')} className="cs-input w-full px-3 py-2 text-sm">
                <option value="cs16">Counter-Strike 1.6</option>
                <option value="cs2">Counter-Strike 2</option>
                <option value="ts3">TeamSpeak 3</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="region" className="block text-xs font-medium text-[var(--text-secondary)]">Regiune</label>
              <select id="region" {...register('region')} className="cs-input w-full px-3 py-2 text-sm">
                <option value="București">București</option>
                <option value="Cluj-Napoca">Cluj-Napoca</option>
                <option value="Frankfurt">Frankfurt</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="name" className="block text-xs font-medium text-[var(--text-secondary)]">
              Nume public server
            </label>
            <input
              id="name"
              placeholder="ex: DUST2.CLAN-RO.ONLINE — Public Clasic"
              {...register('name')}
              className="cs-input w-full px-3 py-2 text-sm"
            />
            {errors.name && <p className="text-xs text-[var(--danger)]">{errors.name.message}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <label htmlFor="description" className="font-medium text-[var(--text-secondary)]">Descriere</label>
              <span className="font-mono text-[var(--text-muted)]">{descLen}/300</span>
            </div>
            <textarea
              id="description"
              rows={3}
              {...register('description')}
              placeholder="Prezintă modul de joc, pluginurile și regulile serverului…"
              className="cs-input w-full p-3 text-sm"
            />
            {errors.description && <p className="text-xs text-[var(--danger)]">{errors.description.message}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="tags" className="block text-xs font-medium text-[var(--text-secondary)]">
                Etichete (separate prin virgulă)
              </label>
              <input id="tags" {...register('tags')} className="cs-input w-full px-3 py-2 text-sm" />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="contactEmail" className="block text-xs font-medium text-[var(--text-secondary)]">
                Email de contact (privat, nu se afișează public)
              </label>
              <input id="contactEmail" type="email" {...register('contactEmail')} className="cs-input w-full px-3 py-2 text-sm" />
              {errors.contactEmail && <p className="text-xs text-[var(--danger)]">{errors.contactEmail.message}</p>}
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting || !limit.allowed}
            className="cs-btn-primary px-6 py-2.5 text-sm disabled:opacity-50"
          >
            {isSubmitting ? 'Se înregistrează…' : 'Continuă spre verificare'}
          </button>
        </form>
      ) : (
        /* Verification Step */
        <div className="cs-card p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[var(--accent)]" />
                Verificare proprietate server
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Status curent: <strong>{createdServer.verificationStatus === 'verified' ? 'Verificat' : 'În verificare'}</strong>
              </p>
            </div>
            {createdServer.verificationCode && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(createdServer.verificationCode!);
                  toast.success(`Cod copiat: ${createdServer.verificationCode}`);
                }}
                className="cs-btn-secondary inline-flex items-center gap-2 px-3 py-1.5 font-mono text-sm font-bold text-[var(--accent)]"
              >
                {createdServer.verificationCode}
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <p className="text-sm text-[var(--text-secondary)]">
            Adaugă codul <code className="font-mono font-bold text-[var(--accent)]">{createdServer.verificationCode}</code> în hostname-ul serverului tău, apoi apasă <strong>{ro.servers.verifyNow}</strong>.
          </p>

          <div className="space-y-2">
            <label htmlFor="simHost" className="block text-xs font-medium text-[var(--text-secondary)]">
              Simulare hostname server (pentru testare în modul demonstrativ)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="simHost"
                value={simulatedHostname}
                onChange={(e) => setSimulatedHostname(e.target.value)}
                className="cs-input flex-1 px-3 py-2 text-sm font-mono"
              />
              <button
                type="button"
                onClick={() =>
                  setSimulatedHostname((prev) =>
                    prev.includes(createdServer.verificationCode ?? '')
                      ? prev
                      : `${prev} ${createdServer.verificationCode}`
                  )
                }
                className="cs-btn-secondary px-3 py-2 text-xs whitespace-nowrap"
              >
                Inserează codul automat
              </button>
            </div>
          </div>

          {verifyFeedback && (
            <div
              className={`p-3.5 rounded text-xs flex items-center gap-2 ${
                verifyFeedback.ok
                  ? 'bg-[var(--success)]/15 border border-[var(--success)] text-[var(--text-primary)]'
                  : 'bg-[var(--danger)]/15 border border-[var(--danger)] text-[var(--text-primary)]'
              }`}
            >
              {verifyFeedback.ok && <CheckCircle2 className="w-4 h-4 text-[var(--success)] shrink-0" />}
              <span>{verifyFeedback.message}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            {createdServer.verificationStatus !== 'verified' ? (
              <button
                type="button"
                disabled={verifying}
                onClick={handleVerifyNow}
                className="cs-btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm"
              >
                {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
                {verifying ? 'Se verifică hostname-ul…' : ro.servers.verifyNow}
              </button>
            ) : (
              <Link href={`/servere/${createdServer.id}`} className="cs-btn-primary px-5 py-2.5 text-sm">
                Deschide pagina serverului
              </Link>
            )}
            <Link href="/cont/servere-comunitate" className="cs-btn-secondary px-4 py-2.5 text-sm">
              Vezi „Serverele mele”
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
