import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';
import { checkSlidingWindowRateLimit, getClientIp } from '@/lib/rate-limit';
import { verifyAdminRequest } from '@/lib/server-auth';

const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const RATE_LIMIT_MAX_REQUESTS = 20;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const ADMIN_ONLY_ACTIONS = new Set(['triage_report']);

function getClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key === 'YOUR_GEMINI_API_KEY' || key.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: key,
  });
}

function deterministicFallback(action: string, payload: Record<string, unknown>) {
  if (action === 'summarize_thread') {
    const title = String(payload.title ?? 'Subiect forum');
    const posts = Array.isArray(payload.posts) ? payload.posts : [];
    return {
      offlineMode: true,
      bullets: [
        `Subiectul „${title}” reunește ${posts.length} mesaje din comunitatea CS Romania.`,
        'Participanții au discutat parametrii recomandați pentru stabilitate și latență redusă (ReHLDS / ReAPI).',
        'Au fost menționate verificări ale fișierelor de configurare (server.cfg și plugins.ini).',
        'Mai mulți administratori au confirmat îmbunătățiri ale FPS-ului pe nodurile din București și Cluj-Napoca.',
        'Recomandare finală: aplicați modificările treptat și salvați un backup înainte de repornire.',
      ],
    };
  }

  if (action === 'triage_report') {
    const text = `${String(payload.reason ?? '')} ${String(payload.excerpt ?? '')}`.toLowerCase();
    let category: 'spam' | 'toxicity' | 'off-topic' | 'safe' = 'safe';
    let confidence = 0.82;
    let explanation = 'Nu au fost detectate tipare evidente de abuz; conținutul pare conform regulamentului.';

    if (/(boost|promo|gratis|cumpar|vând|vand|site-ul meu|http|link|reducere)/.test(text)) {
      category = 'spam';
      confidence = 0.93;
      explanation = 'Textul conține expresii promoționale sau oferte nesolicitate specifice spam-ului.';
    } else if (/(prost|slab|idi|injur|insult|sterge jocul|toxic|taci)/.test(text)) {
      category = 'toxicity';
      confidence = 0.89;
      explanation = 'S-au identificat expresii ostile sau atacuri la persoană față de alți membri.';
    } else if (/(boti|boți|off-topic|alt subiect|gresit|greșit)/.test(text)) {
      category = 'off-topic';
      confidence = 0.74;
      explanation = 'Raportul indică abateri de la tema discuției sau suspiciuni ce necesită verificare manuală.';
    }

    return {
      offlineMode: true,
      category,
      confidence,
      explanation,
    };
  }

  if (action === 'troubleshoot_server') {
    const logs = Array.isArray(payload.logs) ? payload.logs.map(String) : [];
    const joined = logs.join('\n').toLowerCase();
    const causes: string[] = [];
    const fixes: string[] = [];

    if (joined.includes('ping') || joined.includes('timeout')) {
      causes.push('Latență ridicată detectată pentru jucători sau pierderi temporare de pachete UDP.');
      fixes.push('Verificați setările sv_maxrate 100000 și verificați pluginul High Ping Kicker.');
    }
    if (joined.includes('error') || joined.includes('crash') || joined.includes('offline')) {
      causes.push('Posibil conflict între un plugin AMX Mod X și versiunea curentă de ReGameDLL.');
      fixes.push('Dezactivați temporar ultimul plugin adăugat în addons/amxmodx/configs/plugins.ini și reporniți.');
    }
    if (causes.length === 0) {
      causes.push('Jurnalele recente nu indică erori fatale; activitatea serverului este în parametri normali.');
      fixes.push('Mențineți backup-urile automate zilnice și monitorizați consumul CPU în orele de vârf (19:00–23:00).');
    }

    return {
      offlineMode: true,
      summary: `Analiză locală pe ultimele ${Math.min(30, logs.length)} linii de jurnal.`,
      causes,
      fixes,
    };
  }

  if (action === 'improve_text') {
    const raw = String(payload.text ?? '').trim();
    const cleaned = raw
      .replace(/\s+/g, ' ')
      .replace(/(^\w|[.!?]\s+\w)/g, (m) => m.toUpperCase());
    return {
      offlineMode: true,
      improved: cleaned
        ? `${cleaned}\n\nMulțumesc anticipat pentru răspunsuri și sugestii!`
        : 'Salutare comunitate! Aș aprecia ajutorul vostru în legătură cu configurarea serverului.',
    };
  }

  return { offlineMode: true, message: 'Acțiune necunoscută.' };
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rate = checkSlidingWindowRateLimit(
      `ai:${clientIp}`,
      RATE_LIMIT_MAX_REQUESTS,
      RATE_LIMIT_WINDOW_MS
    );

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: 'Prea multe cereri AI. Încearcă din nou mai târziu.',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rate.retryAfterSeconds),
            'X-RateLimit-Limit': String(rate.limit),
            'X-RateLimit-Remaining': '0',
          },
        }
      );
    }

    const rateHeaders = {
      'X-RateLimit-Limit': String(rate.limit),
      'X-RateLimit-Remaining': String(rate.remaining),
    };

    const body = (await req.json()) as { action?: string; payload?: Record<string, unknown> };
    const action = body.action ?? '';
    const payload = body.payload ?? {};

    const allowedActions = ['summarize_thread', 'triage_report', 'troubleshoot_server', 'improve_text'];
    if (!allowedActions.includes(action)) {
      return NextResponse.json({ error: 'Acțiune AI invalidă.' }, { status: 400, headers: rateHeaders });
    }

    if (ADMIN_ONLY_ACTIONS.has(action)) {
      const authResult = await verifyAdminRequest(req);
      if (!authResult.authorized) {
        return NextResponse.json(
          { error: authResult.error || 'Acces administrativ necesar.' },
          { status: authResult.status || 401, headers: rateHeaders }
        );
      }
    }

    const ai = getClient();
    if (!ai) {
      return NextResponse.json(deterministicFallback(action, payload), { headers: rateHeaders });
    }

    try {
      if (action === 'summarize_thread') {
        const title = String(payload.title ?? '').slice(0, 200);
        const posts = (Array.isArray(payload.posts) ? payload.posts : [])
          .slice(0, 25)
          .map((p) => String(p).slice(0, 400))
          .join('\n---\n');

        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Rezumă următorul subiect de pe forumul CS Romania în exact 5 puncte scurte și clare în limba română (cu diacritice corecte).\nTitlu: ${title}\nMesaje:\n${posts}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                bullets: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['bullets'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{"bullets":[]}').trim()) as { bullets?: string[] };
        return NextResponse.json(
          {
            offlineMode: false,
            bullets: (parsed.bullets ?? []).slice(0, 5),
          },
          { headers: rateHeaders }
        );
      }

      if (action === 'triage_report') {
        const reason = String(payload.reason ?? '').slice(0, 300);
        const excerpt = String(payload.excerpt ?? '').slice(0, 800);

        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Clasifică acest raport de moderare de pe un forum românesc de Counter-Strike. Alege o categorie exactă din: spam, toxicity, off-topic, safe. Oferă o explicație scurtă în română.\nMotiv raport: ${reason}\nConținut raportat: ${excerpt}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                category: {
                  type: Type.STRING,
                  enum: ['spam', 'toxicity', 'off-topic', 'safe'],
                },
                confidence: { type: Type.NUMBER },
                explanation: { type: Type.STRING },
              },
              required: ['category', 'confidence', 'explanation'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          category: 'spam' | 'toxicity' | 'off-topic' | 'safe';
          confidence: number;
          explanation: string;
        };
        return NextResponse.json(
          {
            offlineMode: false,
            category: parsed.category ?? 'safe',
            confidence: Math.min(1, Math.max(0, Number(parsed.confidence ?? 0.8))),
            explanation: parsed.explanation ?? 'Clasificare automată finalizată.',
          },
          { headers: rateHeaders }
        );
      }

      if (action === 'troubleshoot_server') {
        const serverName = String(payload.serverName ?? 'Server CS').slice(0, 120);
        const logs = (Array.isArray(payload.logs) ? payload.logs : [])
          .slice(-30)
          .map((l) => String(l).slice(0, 240))
          .join('\n');

        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Analizează ultimele 30 linii de jurnal ale serverului "${serverName}" (Counter-Strike / TeamSpeak 3) și oferă în română un rezumat scurt, cauze probabile și soluții concrete.\nJurnale:\n${logs}`,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                causes: { type: Type.ARRAY, items: { type: Type.STRING } },
                fixes: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['summary', 'causes', 'fixes'],
            },
          },
        });

        const parsed = JSON.parse((response.text ?? '{}').trim()) as {
          summary: string;
          causes: string[];
          fixes: string[];
        };
        return NextResponse.json(
          {
            offlineMode: false,
            summary: parsed.summary ?? 'Diagnostic finalizat.',
            causes: parsed.causes ?? [],
            fixes: parsed.fixes ?? [],
          },
          { headers: rateHeaders }
        );
      }

      if (action === 'improve_text') {
        const text = String(payload.text ?? '').slice(0, 2000);
        const response = await ai.models.generateContent({
          model: MODEL,
          contents: `Îmbunătățește claritatea, gramatica și diacriticele acestui mesaj pentru forumul CS Romania, păstrând tonul natural și sensul original. Răspunde doar cu textul îmbunătățit.\n\n${text}`,
        });
        return NextResponse.json(
          {
            offlineMode: false,
            improved: (response.text ?? text).trim(),
          },
          { headers: rateHeaders }
        );
      }

      return NextResponse.json(deterministicFallback(action, payload), { headers: rateHeaders });
    } catch {
      return NextResponse.json(deterministicFallback(action, payload), { headers: rateHeaders });
    }
  } catch {
    return NextResponse.json({ error: 'Cerere invalidă.' }, { status: 400 });
  }
}
