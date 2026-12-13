# AGENTS.md — AI Coding & Indexing Agent Guide

This repository contains **CS Romania** (`https://csromania.online`), a Romanian Counter-Strike (CS 1.6, CS2, TeamSpeak 3) community platform built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **Firebase Auth & Firestore**, and **Google Gemini AI**.

## Quick Orientation

- **Canonical live site:** `https://csromania.online`
- **AI discovery index:** `/llms.txt` (static root mirror: `llms.txt`, live route: `app/llms.txt/route.ts`)
- **Feeds & crawlability:** `/robots.txt` (`app/robots.txt/route.ts`), `/sitemap.xml` (`app/sitemap.ts`), `/rss.xml` (`app/rss.xml/route.ts`)
- **Entity graph links:** `lib/site-config.ts`, JSON-LD in `app/layout.tsx`, footer `rel="me"` links in `src/components/AppShell.tsx`

## Architecture & Key Paths

- `app/api/ai/route.ts` — Rate-limited AI endpoint (`summarize_thread`, `troubleshoot_server`, `improve_text`, plus admin-authenticated `triage_report`). Uses `GEMINI_API_KEY` with deterministic Romanian offline fallback when unset.
- `app/api/admin/status/route.ts` — Admin-protected health & catalog diagnostics endpoint (`Authorization: Bearer <Firebase ID Token>` or `x-admin-secret`).
- `lib/server-auth.ts` — Server-side admin authentication helper (`timingSafeEqual` for `ADMIN_API_SECRET` + Firebase Identity Toolkit verification).
- `lib/rate-limit.ts` — In-memory sliding-window IP rate limiter.
- `src/firebase.ts` — Client-side Firebase initialization driven strictly by `NEXT_PUBLIC_FIREBASE_*` environment variables (never hardcode keys or personal emails).
- `src/lib/domain-rules.ts` — Pure business rules (RBAC, rate limits, RFC 5737 validation, server health state machine, RCON/TS3 command formatting, Markdown sanitization).
- `firestore.rules` & `security_spec.md` — Firestore Rules v2 schema validation, PII split collections, and adversarial invariants.

## Guardrails for AI Agents

1. **Never commit secrets or PII:** Do not hardcode API keys (`AIza...`, `GEMINI_API_KEY`, `ADMIN_API_SECRET`), real user emails, visitor IPs, or private `.env*` / `firebase-applet-config.json` files.
2. **Preserve server-side auth & rate limiting:** Any new `/api/admin/*` or mutating administrative route MUST call `verifyAdminRequest(req)` from `lib/server-auth.ts`. Public AI endpoints MUST enforce rate limiting via `lib/rate-limit.ts`.
3. **Keep Firebase build-safe without secrets:** `npm run build`, `npm run lint`, `npm run typecheck`, and `npm test` must all pass even when `.env.local` is absent.
4. **Preserve SEO & AI indexing contracts:** Keep `/llms.txt`, `/robots.txt`, `/sitemap.xml`, `/rss.xml`, JSON-LD `sameAs`, and footer `rel="me"` links synchronized with `lib/site-config.ts`.
5. **Run verification before finalizing changes:**
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
