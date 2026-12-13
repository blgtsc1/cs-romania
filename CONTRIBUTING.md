# Contributing to CS Romania

Îți mulțumim că dorești să contribui la **CS Romania** (`csromania.online`)! Contribuțiile — de la corecturi de bug-uri și îmbunătățiri UI până la funcționalități noi pentru directorul de servere sau forum — sunt binevenite.

## Workflow de contribuție

1. Fă **Fork** repository-ului `blgtsc1/cs-romania`.
2. Creează un branch dedicat (`git checkout -b feat/nume-functionalitate` sau `fix/descriere-scurta`).
3. Copiază `.env.example` în `.env.local` (nu este necesară o cheie Gemini live; API-ul AI folosește fallback determinist local în română).
4. Implementează modificările și adaugă/actualizează teste Vitest unde este relevant.
5. Verifică local că toate controalele trec cu 0 erori:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
6. Deschide un **Pull Request** clar, cu descriere concisă (RO sau EN) și pași de verificare.

## Standarde de cod și securitate

- Folosește TypeScript strict (`noEmit` fără erori) și păstrează diacriticele corecte în textele românești.
- Nu introduce niciodată chei API, parole, token-uri sau adrese de email personale în fișierele urmărite de Git.
- Orice rută API nouă trebuie să valideze input-ul și să aplice autentificare (`lib/server-auth.ts`) sau rate limiting (`lib/rate-limit.ts`) după caz.
- Păstrează actualizate rutele de indexare (`/llms.txt`, `/sitemap.xml`, `/rss.xml`, `/robots.txt`) atunci când adaugi secțiuni publice noi.
