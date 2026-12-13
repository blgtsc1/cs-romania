# Security Policy — CS Romania

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.x` (`main`) | Yes |

## Security Architecture

CS Romania implements defense-in-depth across client, API, and database layers:

1. **Zero Secrets in Source Control**
   - All secrets and project credentials (`GEMINI_API_KEY`, `ADMIN_API_SECRET`, `FIREBASE_ADMIN_EMAILS`, `NEXT_PUBLIC_FIREBASE_*`) are loaded strictly from environment variables (see `.env.example`).
   - Local `.env*`, `firebase-applet-config.json`, private scripts, archives, and runtime logs are excluded via `.gitignore`.
2. **Server-Side Authentication on Admin Routes**
   - `/api/admin/status` and administrative AI actions (`triage_report` on `/api/ai`) enforce `verifyAdminRequest()` (`lib/server-auth.ts`).
   - Accepted credentials: verified Firebase Admin ID Token (`Authorization: Bearer <token>` with `emailVerified === true` and allowlisted admin email) or constant-time verified `x-admin-secret` header for local cron/monitoring jobs.
   - Unauthenticated requests always return `HTTP 401`.
3. **API Rate Limiting**
   - `/api/ai` enforces a sliding-window IP rate limit (`lib/rate-limit.ts`, 20 requests / 10 minutes per IP) returning `HTTP 429` with `Retry-After`.
4. **Hardened Firestore Security Rules & PII Isolation**
   - Default-deny catch-all rule (`allow read, write: if false;`).
   - Strict separation between `/publicProfiles/{uid}` (public non-PII) and `/userPrivate/{uid}` (email & favorites, owner/admin `get` only, `list` disabled).
   - Full schema validation, immutable ownership/timestamp fields, and verified-email checks (detailed in [security_spec.md](security_spec.md)).
5. **Sanitized User Content & Security Headers**
   - Forum Markdown is sanitized with `rehype-sanitize` before rendering.
   - HTTP responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy`, and `Permissions-Policy`.

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for suspected security vulnerabilities.

Instead, report vulnerabilities privately via GitHub Security Advisories:
- https://github.com/blgtsc1/cs-romania/security/advisories/new

Please include:
- A clear description of the issue and affected route/file.
- Minimal reproduction steps or proof-of-concept.
- Potential impact assessment.

We aim to acknowledge reports within 48 hours and release a fix as soon as possible.
