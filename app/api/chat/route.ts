import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { checkSlidingWindowRateLimit, getClientIp } from '@/lib/rate-limit';
import { verifyAdminRequest } from '@/lib/server-auth';

export const dynamic = 'force-dynamic';

export interface ShoutboxMessage {
  id: string;
  username: string;
  role: 'admin' | 'moderator' | 'member' | 'guest';
  avatarColor: string;
  text: string;
  createdAt: string;
}

const MAX_MESSAGES = 80;
const POST_LIMIT_MAX = 10;
const POST_LIMIT_WINDOW_MS = 60 * 1000; // 10 messages / minute per IP
const DATA_FILE = path.join(process.cwd(), 'data', 'private', 'chatbox.json');

const SEED_MESSAGES: ShoutboxMessage[] = [
  {
    id: 'shout-1',
    username: 'KageRO',
    role: 'admin',
    avatarColor: '#ff3d00',
    text: 'Bun venit pe chatbox-ul CS Romania! Căutați jucători pentru mix 5v5 sau aveți întrebări despre ReHLDS / AMX Mod X? Scrieți aici.',
    createdAt: new Date(Date.now() - 48 * 60 * 1000).toISOString(),
  },
  {
    id: 'shout-2',
    username: 'vultur_073',
    role: 'moderator',
    avatarColor: '#4caf50',
    text: 'Se adună lume pe CSRO #1 (de_dust2) — avem 28/32 jucători și ping 14 ms din București. 🔥',
    createdAt: new Date(Date.now() - 32 * 60 * 1000).toISOString(),
  },
  {
    id: 'shout-3',
    username: 'mara_hs90',
    role: 'member',
    avatarColor: '#ff5722',
    text: '+2 pentru mix 5v5 pe TS3 (ts.csromania.online:9987), canalul Mix #1! 🎯',
    createdAt: new Date(Date.now() - 18 * 60 * 1000).toISOString(),
  },
  {
    id: 'shout-4',
    username: 'bogdan_b92',
    role: 'member',
    avatarColor: '#03a9f4',
    text: '@vultur_073 intru acum pe Dust2, ne vedem pe long! GG',
    createdAt: new Date(Date.now() - 7 * 60 * 1000).toISOString(),
  },
];

let memoryMessages: ShoutboxMessage[] | null = null;

function loadMessages(): ShoutboxMessage[] {
  if (memoryMessages) return memoryMessages;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        memoryMessages = parsed.slice(-MAX_MESSAGES);
        return memoryMessages;
      }
    }
  } catch {
    // Fallback to in-memory seed if filesystem is read-only or file invalid
  }
  memoryMessages = [...SEED_MESSAGES];
  return memoryMessages;
}

function saveMessages(list: ShoutboxMessage[]): void {
  const trimmed = list.slice(-MAX_MESSAGES);
  memoryMessages = trimmed;
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(trimmed, null, 2), 'utf8');
  } catch {
    // Keep working in-memory if filesystem write fails
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function sanitizeColor(value: unknown): string {
  const raw = String(value ?? '').trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(raw) ? raw : '#ff5722';
}

export async function GET() {
  const messages = loadMessages();
  return NextResponse.json(
    { messages },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rate = checkSlidingWindowRateLimit(
      `chat:${clientIp}`,
      POST_LIMIT_MAX,
      POST_LIMIT_WINDOW_MS
    );

    if (!rate.allowed) {
      return NextResponse.json(
        {
          error: 'Trimiți mesaje prea repede. Așteaptă câteva secunde (protecție anti-spam).',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': String(rate.retryAfterSeconds),
            'Cache-Control': 'no-store',
          },
        }
      );
    }

    const body = (await req.json()) as {
      username?: string;
      text?: string;
      avatarColor?: string;
      role?: string;
    };

    const text = sanitizeText(body.text, 300);
    if (text.length < 1) {
      return NextResponse.json({ error: 'Mesajul nu poate fi gol.' }, { status: 400 });
    }

    const rawUser = sanitizeText(body.username, 28).replace(/[^a-zA-Z0-9_.\- ]/g, '').trim();
    const username = rawUser.length >= 2 ? rawUser : 'JucatorCS';

    // Only grant admin/moderator tag if server-side admin verification succeeds;
    // otherwise clamp untrusted client role to member/guest.
    let role: ShoutboxMessage['role'] = body.role === 'member' ? 'member' : 'guest';
    if (body.role === 'admin' || body.role === 'moderator') {
      const authCheck = await verifyAdminRequest(req);
      if (authCheck.authorized) {
        role = body.role === 'admin' ? 'admin' : 'moderator';
      } else {
        role = 'member';
      }
    }

    const msg: ShoutboxMessage = {
      id: `shout-${crypto.randomUUID().slice(0, 10)}`,
      username,
      role,
      avatarColor: sanitizeColor(body.avatarColor),
      text,
      createdAt: new Date().toISOString(),
    };

    const next = [...loadMessages(), msg];
    saveMessages(next);

    return NextResponse.json(
      { message: msg, messages: next.slice(-MAX_MESSAGES) },
      { status: 201, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch {
    return NextResponse.json({ error: 'Cerere invalidă.' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: auth.error || 'Doar administratorii pot șterge mesaje din chatbox.' },
      { status: auth.status || 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const { searchParams } = new URL(req.url);
  const id = (searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Parametrul id lipsește.' }, { status: 400 });
  }

  const current = loadMessages();
  const filtered = current.filter((m) => m.id !== id);
  saveMessages(filtered);

  return NextResponse.json(
    { ok: true, messages: filtered },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
