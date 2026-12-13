# CS Romania — Comunitatea Counter-Strike din România

[![Live Portal](https://img.shields.io/badge/Live-csromania.online-f59e0b?style=flat-square)](https://csromania.online)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981.svg?style=flat-square)](LICENSE)
[![Next.js 15](https://img.shields.io/badge/Next.js-15-000000.svg?style=flat-square&logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6.svg?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore%20%26%20Auth-ffca28.svg?style=flat-square&logo=firebase&logoColor=black)](https://firebase.google.com)
[![Hugging Face](https://img.shields.io/badge/Hugging%20Face-cs--romania-FFD21E.svg?style=flat-square&logo=huggingface&logoColor=black)](https://huggingface.co/spaces/blgtsc1/cs-romania)
[![DeepWiki](https://img.shields.io/badge/DeepWiki-Docs-6366f1.svg?style=flat-square)](https://deepwiki.com/blgtsc1/cs-romania)
[![llms.txt](https://img.shields.io/badge/AI%20Index-llms.txt-22d3ee.svg?style=flat-square)](https://csromania.online/llms.txt)

> **RO:** **CS Romania** (`csromania.online`) este o platformă web open-source pentru comunitatea Counter-Strike din România — combinând un director live de servere **CS 1.6**, **CS2** și **TeamSpeak 3**, un forum tehnic dedicat **AMX Mod X**, **ReHLDS** & **ReAPI**, monitorizare de status rețea, profiluri de membri, PWA instalabil și asistență AI bazată pe **Google Gemini** (cu mod offline determinist în limba română).
>
> **EN:** **CS Romania** (`csromania.online`) is an open-source Romanian Counter-Strike community platform featuring a live server browser for **CS 1.6**, **CS2**, and **TeamSpeak 3**, a technical **AMX Mod X / ReHLDS / ReAPI** forum, real-time network status monitoring, installable PWA support, hardened Firebase Auth/Firestore security rules, and **Google Gemini AI** helpers with deterministic Romanian offline fallback.

---

## Linkuri oficiale & Indexare (Official Links & Discovery)

| Resursă / Resource | URL |
| --- | --- |
| **Portal Live** | https://csromania.online |
| **GitHub Repository** | https://github.com/blgtsc1/cs-romania |
| **Hugging Face Profile** | https://huggingface.co/blgtsc1 |
| **Hugging Face Space** | https://huggingface.co/spaces/blgtsc1/cs-romania |
| **DeepWiki Architecture** | https://deepwiki.com/blgtsc1/cs-romania |
| **AI Index (`llms.txt`)** | https://csromania.online/llms.txt |
| **XML Sitemap** | https://csromania.online/sitemap.xml |
| **RSS 2.0 Feed** | https://csromania.online/rss.xml |
| **Robots Policy** | https://csromania.online/robots.txt |

---

## Funcționalități principale (Key Features)

- **Director live de servere (`/servere`, `/servere/[id]`, `/servere/adauga`)**
  - Monitorizare pentru servere **Counter-Strike 1.6**, **Counter-Strike 2** și **TeamSpeak 3** în noduri din București, Cluj-Napoca și Frankfurt.
  - Filtrare după joc, mod, regiune, hartă, latență și status, copiere rapidă `connect IP:PORT`, grafice de activitate 24h / heatmap 7 zile și verificare proprietate prin cod `CSRO-XXXX`.
- **Forum tehnic & comunitate (`/forum`, `/forum/[forumId]`, `/forum/subiect/[id]`, `/forum/nou`)**
  - Categorii pentru AMX Mod X, ReHLDS, ReAPI, hărți, clanuri, turnee 5v5 și administrare servere.
  - Editor Markdown securizat (`rehype-sanitize`), sistem de sondaje, prefixe (`Rezolvat`, `Ghid`, `Întrebare`, `Important`) și protecție anti-spam (cooldown 20s).
- **Asistent AI integrat (`/api/ai`)**
  - Rezumat automat în 5 puncte pentru subiecte de forum (`summarize_thread`).
  - Diagnostic inteligent pentru jurnalele serverelor CS/TS3 (`troubleshoot_server`).
  - Îmbunătățirea clarității și diacriticelor în mesaje (`improve_text`).
  - Clasificare/triage AI pentru coada de moderare (`triage_report`, protejat server-side cu autentificare admin).
  - Funcționează cu `GEMINI_API_KEY` sau cu fallback determinist local în limba română (fără erori când cheia nu este configurată).
- **Panou Staff & Moderare (`/admin`, `/api/admin/status`)**
  - Coadă de moderare, aprobare servere comunitare, gestionare membri/roluri, turnee și jurnal de audit.
- **PWA, Teme multiple & Căutare rapidă (`Ctrl+K`)**
  - 3 teme vizuale (`Tactical Dark`, `Neon Cyber`, `Clean Light`), manifest PWA complet și Command Palette global.
- **SEO & AI Discovery nativ**
  - Date structurate **JSON-LD** (`Organization`, `WebSite`, `SoftwareApplication`, `SearchAction`) cu graf bidirecțional `sameAs` + `rel="me"`.
  - Rute live dedicate: `/llms.txt`, `/robots.txt` (permisiuni explicite pentru `Googlebot`, `Google-Extended`, `Bingbot`, `OAI-SearchBot`, `ChatGPT-User`, `GPTBot`, `PerplexityBot`, `ClaudeBot`, `Applebot-Extended`), `/sitemap.xml` și `/rss.xml`.

---

## Arhitectură & Stack Tehnologic

```text
cs-romania/
├── app/
│   ├── api/
│   │   ├── ai/route.ts              # Rate-limited AI endpoint (+ admin auth for triage_report)
│   │   └── admin/status/route.ts    # Server-side protected admin health & metrics endpoint
│   ├── llms.txt/route.ts            # Dynamic AI crawler index
│   ├── robots.txt/route.ts          # Explicit Search + AI crawler allowlist
│   ├── rss.xml/route.ts             # Dynamic RSS 2.0 feed
│   ├── sitemap.ts                   # Dynamic XML sitemap
│   ├── layout.tsx                   # SEO metadata + JSON-LD entity graph
│   ├── servere/                     # Live server browser, details & community submission
│   ├── forum/                       # Categories, threads, composer
│   ├── membri/                      # Community members & profiles
│   ├── status/                      # Network uptime & incident status
│   └── admin/                       # Staff dashboard & moderation queue
├── lib/
│   ├── rate-limit.ts                # Sliding-window IP rate limiter
│   ├── server-auth.ts               # Firebase ID Token & x-admin-secret verifier
│   └── site-config.ts               # Canonical domain & bidirectional entity links
├── src/
│   ├── firebase.ts                  # Env-driven Firebase Auth & Firestore client
│   ├── components/                  # AppShell, Providers, Admin UI, RichEditor, SafeMarkdown
│   ├── lib/                         # Domain rules, Firestore service & Vitest test suites
│   ├── data/seed.ts                 # Deterministic community & telemetry seed
│   └── sim/                         # Live simulation engine & event bus
├── firestore.rules                  # Strict Firestore Security Rules v2 (default-deny + PII split)
└── security_spec.md                 # Security invariants & adversarial test matrix
```

---

## Instalare & Rulare Locală (Quick Start)

### Cerințe (Prerequisites)
- **Node.js 20+** și **npm**

### Pași
```bash
git clone https://github.com/blgtsc1/cs-romania.git
cd cs-romania
npm install
cp .env.example .env.local
```

Completează variabilele din `.env.local` (vezi `.env.example` pentru documentația completă), apoi rulează:

```bash
# Mod dezvoltare
npm run dev

# Verificări calitate (lint, typecheck, teste unitare & reguli Firestore)
npm run lint
npm run typecheck
npm test

# Build producție
npm run build
npm run start
```

---

## Securitate (Security Highlights)

- **Zero secrete în codul sursă:** toate cheile API (`GEMINI_API_KEY`, configurația Firebase `NEXT_PUBLIC_FIREBASE_*`, email-ul admin și `ADMIN_API_SECRET`) sunt încărcate exclusiv din variabile de mediu.
- **Autentificare server-side pe rutele administrative:** `/api/admin/status` și acțiunea de moderare `triage_report` din `/api/ai` necesită fie un **Firebase ID Token** valid (`Authorization: Bearer <token>`) pentru un cont admin verificat, fie header-ul `x-admin-secret` (pentru job-uri cron / ops locale). Cererile neautentificate primesc `HTTP 401`.
- **Rate limiting pe API-ul AI:** `/api/ai` aplică o fereastră glisantă per IP (20 cereri / 10 minute) cu răspuns `HTTP 429` și header `Retry-After`.
- **Izolare PII în Firestore:** colecțiile publice (`/publicProfiles`) nu conțin date personale; email-urile și preferințele private sunt izolate în `/userPrivate/{uid}` cu acces strict owner/admin și `allow list: if false`.

Pentru detalii complete și raportarea vulnerabilităților, vezi [SECURITY.md](SECURITY.md) și [security_spec.md](security_spec.md).

---

## Licență

Distribuit sub licența **MIT**. Vezi fișierul [LICENSE](LICENSE) pentru detalii.
