import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import type {
  BracketMatch,
  ForumPermissionSet,
  HostedServer,
  Member,
  Role,
  ServerEntry,
  Ts3Channel,
  Ts3Client,
  VerificationStatus,
} from '@/src/types/domain';

/* -------------------------------------------------------------------------- */
/* 1. Permission Matrix & Role Hierarchy                                      */
/* -------------------------------------------------------------------------- */

const ROLE_WEIGHT: Record<Role, number> = {
  guest: 0,
  member: 1,
  moderator: 2,
  admin: 3,
};

export const DEFAULT_FORUM_PERMISSIONS: Record<Role, ForumPermissionSet> = {
  guest: {
    view: true,
    post: false,
    reply: false,
    editOwn: false,
    moderate: false,
    attachFiles: false,
  },
  member: {
    view: true,
    post: true,
    reply: true,
    editOwn: true,
    moderate: false,
    attachFiles: true,
  },
  moderator: {
    view: true,
    post: true,
    reply: true,
    editOwn: true,
    moderate: true,
    attachFiles: true,
  },
  admin: {
    view: true,
    post: true,
    reply: true,
    editOwn: true,
    moderate: true,
    attachFiles: true,
  },
};

export type AppAction =
  | 'view_public'
  | 'reply_forum'
  | 'create_thread'
  | 'add_server'
  | 'open_hosting_panel'
  | 'access_admin'
  | 'moderate_reports'
  | 'send_hosted_rcon'
  | 'refund_order'
  | 'edit_site_settings';

export function hasAppPermission(
  role: Role,
  action: AppAction,
  isBanned: boolean = false
): boolean {
  if (action === 'view_public') return true;
  if (role === 'guest') return false;
  if (isBanned && (action === 'reply_forum' || action === 'create_thread' || action === 'add_server')) {
    return false;
  }

  switch (action) {
    case 'reply_forum':
    case 'create_thread':
    case 'add_server':
    case 'open_hosting_panel':
      return ROLE_WEIGHT[role] >= ROLE_WEIGHT.member;
    case 'access_admin':
    case 'moderate_reports':
      return ROLE_WEIGHT[role] >= ROLE_WEIGHT.moderator;
    case 'send_hosted_rcon':
    case 'refund_order':
    case 'edit_site_settings':
      return role === 'admin';
    default:
      return false;
  }
}

export function canBanTarget(actorRole: Role, targetRole: Exclude<Role, 'guest'>): boolean {
  if (actorRole === 'admin') return targetRole !== 'admin';
  if (actorRole === 'moderator') return targetRole === 'member';
  return false;
}

export function checkForumPermission(
  permissions: Record<Role, ForumPermissionSet>,
  role: Role,
  perm: keyof ForumPermissionSet,
  isBanned: boolean = false
): boolean {
  if (isBanned && (perm === 'post' || perm === 'reply' || perm === 'editOwn' || perm === 'attachFiles')) {
    return false;
  }
  return Boolean(permissions[role]?.[perm]);
}

export function inferRoleFromEmail(email: string): Exclude<Role, 'guest'> {
  const prefix = email.trim().toLowerCase().split('@')[0] ?? '';
  if (prefix.startsWith('admin')) return 'admin';
  if (prefix.startsWith('mod')) return 'moderator';
  return 'member';
}

/* -------------------------------------------------------------------------- */
/* 2. Ban Duration Logic                                                      */
/* -------------------------------------------------------------------------- */

export type BanDurationPreset = '1d' | '7d' | 'permanent';

export function computeBanEndDate(
  preset: BanDurationPreset,
  now: Date = new Date()
): string | null {
  if (preset === 'permanent') return null;
  const days = preset === '1d' ? 1 : 7;
  return new Date(now.getTime() + days * 24 * 60 * 60 * 1000).toISOString();
}

export function isMemberBanned(member: Pick<Member, 'ban'> | null | undefined, now: Date = new Date()): boolean {
  if (!member?.ban) return false;
  if (member.ban.endsAt === null) return true;
  return new Date(member.ban.endsAt).getTime() > now.getTime();
}

/* -------------------------------------------------------------------------- */
/* 3. Markdown Sanitizer (rehype-sanitize mandatory)                          */
/* -------------------------------------------------------------------------- */

export const sanitizeSchema = {
  ...defaultSchema,
  protocols: {
    ...defaultSchema.protocols,
    href: ['http', 'https', 'mailto'],
    src: ['http', 'https'],
  },
  tagNames: (defaultSchema.tagNames ?? []).filter(
    (tag) => tag !== 'script' && tag !== 'iframe' && tag !== 'object' && tag !== 'embed'
  ),
};

export function sanitizeMarkdownToHtml(markdown: string): string {
  const file = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSanitize, sanitizeSchema)
    .use(rehypeStringify)
    .processSync(markdown);
  return String(file);
}

/* -------------------------------------------------------------------------- */
/* 4. Rate Limiter (20s post cooldown & 3 server submissions/day)             */
/* -------------------------------------------------------------------------- */

export const POST_COOLDOWN_MS = 20_000;
export const MAX_SERVER_SUBMISSIONS_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export function checkPostRateLimit(
  lastPostTimestampMs: number | null,
  nowMs: number = Date.now()
): { allowed: boolean; remainingSeconds: number } {
  if (lastPostTimestampMs === null) {
    return { allowed: true, remainingSeconds: 0 };
  }
  const elapsed = nowMs - lastPostTimestampMs;
  if (elapsed >= POST_COOLDOWN_MS) {
    return { allowed: true, remainingSeconds: 0 };
  }
  return {
    allowed: false,
    remainingSeconds: Math.ceil((POST_COOLDOWN_MS - elapsed) / 1000),
  };
}

export function checkServerSubmissionLimit(
  submissionTimestampsMs: number[],
  nowMs: number = Date.now()
): { allowed: boolean; remainingCount: number; retryAfterSeconds: number } {
  const recent = submissionTimestampsMs
    .filter((ts) => nowMs - ts < DAY_MS)
    .sort((a, b) => a - b);

  if (recent.length < MAX_SERVER_SUBMISSIONS_PER_DAY) {
    return {
      allowed: true,
      remainingCount: MAX_SERVER_SUBMISSIONS_PER_DAY - recent.length,
      retryAfterSeconds: 0,
    };
  }
  const oldest = recent[0];
  const retryAfterSeconds = Math.max(1, Math.ceil((oldest + DAY_MS - nowMs) / 1000));
  return {
    allowed: false,
    remainingCount: 0,
    retryAfterSeconds,
  };
}

/* -------------------------------------------------------------------------- */
/* 5. IP & Port Validation + Duplicate Detection                              */
/* -------------------------------------------------------------------------- */

const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

export function parseIpv4(ip: string): [number, number, number, number] | null {
  const match = ip.trim().match(IPV4_REGEX);
  if (!match) return null;
  const octets = match.slice(1).map(Number);
  if (octets.some((o) => Number.isNaN(o) || o < 0 || o > 255)) return null;
  return octets as [number, number, number, number];
}

export function isPrivateOrReservedIpv4(ip: string): boolean {
  const octets = parseIpv4(ip);
  if (!octets) return false;
  const [a, b] = octets;
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 0 || a >= 224) return true; // unspecified / multicast / reserved
  return false;
}

export function isAllowedMockIpv4(ip: string): boolean {
  const octets = parseIpv4(ip);
  if (!octets) return false;
  const [a, b, c] = octets;
  // RFC 5737 TEST-NET-2 (198.51.100.0/24) & TEST-NET-3 (203.0.113.0/24)
  return (a === 203 && b === 0 && c === 113) || (a === 198 && b === 51 && c === 100);
}

export function validateServerAddress(
  ipOrHost: string,
  port: number,
  blockedAddresses: string[] = []
): { valid: boolean; error?: string } {
  const trimmed = ipOrHost.trim();
  if (!trimmed) {
    return { valid: false, error: 'Introdu o adresă IP validă.' };
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    return { valid: false, error: 'Portul trebuie să fie între 1 și 65535.' };
  }

  const key = `${trimmed}:${port}`;
  if (blockedAddresses.includes(key)) {
    return { valid: false, error: 'Această adresă IP:port este blocată de administrație.' };
  }

  if (trimmed.toLowerCase() === 'localhost' || trimmed.toLowerCase().endsWith('.local')) {
    return { valid: false, error: 'Adresele locale sau private sunt respinse.' };
  }

  if (isPrivateOrReservedIpv4(trimmed)) {
    return {
      valid: false,
      error: 'Intervalele IP private/rezervate (10.x, 127.x, 169.254.x, 172.16-31.x, 192.168.x) nu sunt permise.',
    };
  }

  if (!isAllowedMockIpv4(trimmed)) {
    return {
      valid: false,
      error: 'În modul demonstrativ sunt acceptate doar adresele din 203.0.113.0/24 sau 198.51.100.0/24.',
    };
  }

  return { valid: true };
}

export function findDuplicateServer(
  servers: Pick<ServerEntry, 'id' | 'name' | 'ip' | 'port'>[],
  ip: string,
  port: number,
  ignoreServerId?: string
): Pick<ServerEntry, 'id' | 'name' | 'ip' | 'port'> | undefined {
  const normIp = ip.trim();
  return servers.find(
    (s) => s.id !== ignoreServerId && s.ip.trim() === normIp && s.port === port
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Verification State Transitions, Report & Offline/Inactive Thresholds    */
/* -------------------------------------------------------------------------- */

export function generateVerificationCode(seedInput?: number): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let seed = seedInput ?? Math.floor(Math.random() * 1_000_000);
  let code = '';
  for (let i = 0; i < 4; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    code += alphabet[seed % alphabet.length];
  }
  return `CSRO-${code}`;
}

export function verifyServerHostname(
  currentHostname: string,
  expectedCode: string
): { verified: boolean; nextStatus: VerificationStatus; message: string } {
  const hasCode = currentHostname.toUpperCase().includes(expectedCode.toUpperCase());
  if (hasCode) {
    return {
      verified: true,
      nextStatus: 'verified',
      message: 'Server verificat cu succes! Acum este vizibil în directorul public.',
    };
  }
  return {
    verified: false,
    nextStatus: 'under_review',
    message: `Codul ${expectedCode} nu a fost găsit în hostname-ul serverului. Adaugă-l și încearcă din nou.`,
  };
}

export function applyServerAddressEdit(
  server: Pick<ServerEntry, 'ip' | 'port' | 'verificationStatus' | 'verificationCode'>,
  newIp: string,
  newPort: number
): {
  requiresReverification: boolean;
  verificationStatus: VerificationStatus;
  verificationCode: string | undefined;
} {
  const changed = server.ip !== newIp || server.port !== newPort;
  if (!changed) {
    return {
      requiresReverification: false,
      verificationStatus: server.verificationStatus,
      verificationCode: server.verificationCode,
    };
  }
  return {
    requiresReverification: true,
    verificationStatus: 'under_review',
    verificationCode: generateVerificationCode(),
  };
}

export const REPORT_HIDE_THRESHOLD = 5;
export const OFFLINE_FAILURE_THRESHOLD = 3;
export const INACTIVE_DAYS_THRESHOLD = 7;

export function shouldHideServerByReports(openReportCount: number): boolean {
  return openReportCount >= REPORT_HIDE_THRESHOLD;
}

export function evaluateServerHealthTick(params: {
  source: ServerEntry['source'];
  consecutiveFailures: number;
  failedThisTick: boolean;
  offlineSince: string | null | undefined;
  nowMs?: number;
}): {
  status: ServerEntry['status'];
  consecutiveFailures: number;
  offlineSince: string | null;
} {
  const nowMs = params.nowMs ?? Date.now();
  if (!params.failedThisTick) {
    return {
      status: 'online',
      consecutiveFailures: 0,
      offlineSince: null,
    };
  }

  const failures = params.consecutiveFailures + 1;
  if (failures < OFFLINE_FAILURE_THRESHOLD) {
    return {
      status: 'online',
      consecutiveFailures: failures,
      offlineSince: params.offlineSince ?? null,
    };
  }

  const offlineSince = params.offlineSince ?? new Date(nowMs).toISOString();
  const offlineDays = (nowMs - new Date(offlineSince).getTime()) / DAY_MS;

  if (params.source === 'community' && offlineDays >= INACTIVE_DAYS_THRESHOLD) {
    return {
      status: 'inactive',
      consecutiveFailures: failures,
      offlineSince,
    };
  }

  return {
    status: 'offline',
    consecutiveFailures: failures,
    offlineSince,
  };
}

/* -------------------------------------------------------------------------- */
/* 7. Player-Count Daily Curve (Europe/Bucharest)                             */
/* -------------------------------------------------------------------------- */

/**
 * Returns occupancy factor (0.08 to 0.96) based on Europe/Bucharest hour (0-23).
 * Low at night (02:00-07:00), strong peak between 19:00 and 23:00.
 */
export function getBucharestDailyCurveFactor(hour: number): number {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const curve: Record<number, number> = {
    0: 0.42,
    1: 0.28,
    2: 0.18,
    3: 0.12,
    4: 0.09,
    5: 0.08,
    6: 0.11,
    7: 0.16,
    8: 0.24,
    9: 0.31,
    10: 0.38,
    11: 0.45,
    12: 0.52,
    13: 0.56,
    14: 0.61,
    15: 0.66,
    16: 0.72,
    17: 0.78,
    18: 0.84,
    19: 0.92,
    20: 0.96,
    21: 0.95,
    22: 0.91,
    23: 0.86,
  };
  return curve[h] ?? 0.5;
}

export function computeTargetPlayerCount(
  maxPlayers: number,
  bucharestHour: number,
  jitter: number = 0 // -0.1 to +0.1
): number {
  const factor = Math.max(0, Math.min(1, getBucharestDailyCurveFactor(bucharestHour) + jitter));
  return Math.max(0, Math.min(maxPlayers, Math.round(maxPlayers * factor)));
}

/* -------------------------------------------------------------------------- */
/* 8. Tournament Bracket Progression                                          */
/* -------------------------------------------------------------------------- */

export function advanceBracketMatch(
  matches: BracketMatch[],
  matchId: string,
  scoreA: number | null,
  scoreB: number | null
): { ok: boolean; error?: string; matches: BracketMatch[] } {
  if (scoreA === null || scoreB === null || Number.isNaN(scoreA) || Number.isNaN(scoreB)) {
    return {
      ok: false,
      error: 'Introdu ambele scoruri înainte de a avansa meciul.',
      matches,
    };
  }
  if (scoreA < 0 || scoreB < 0) {
    return {
      ok: false,
      error: 'Scorurile nu pot fi negative.',
      matches,
    };
  }
  if (scoreA === scoreB) {
    return {
      ok: false,
      error: 'Un meci eliminatoriu nu se poate termina la egalitate.',
      matches,
    };
  }

  const target = matches.find((m) => m.id === matchId);
  if (!target) {
    return { ok: false, error: 'Meciul nu a fost găsit.', matches };
  }
  if (!target.teamAId || !target.teamBId) {
    return { ok: false, error: 'Ambele echipe trebuie stabilite înainte de a avansa meciul.', matches };
  }

  const winnerId = scoreA > scoreB ? target.teamAId : target.teamBId;
  const updated = matches.map((m) =>
    m.id === matchId ? { ...m, scoreA, scoreB, winnerId } : { ...m }
  );

  // Propagate winner to next round
  if (target.round < 3) {
    const nextRound = (target.round + 1) as 2 | 3;
    const nextSlot = Math.floor(target.slot / 2);
    const isTop = target.slot % 2 === 0;
    const nextMatch = updated.find((m) => m.round === nextRound && m.slot === nextSlot);
    if (nextMatch) {
      if (isTop) {
        nextMatch.teamAId = winnerId;
      } else {
        nextMatch.teamBId = winnerId;
      }
      // Reset downstream winner if teams changed
      nextMatch.scoreA = null;
      nextMatch.scoreB = null;
      nextMatch.winnerId = null;
    }
  }

  return { ok: true, matches: updated };
}

/* -------------------------------------------------------------------------- */
/* 9. RCON (CS 1.6) & ServerQuery (TS3) Command Formatting                    */
/* -------------------------------------------------------------------------- */

export interface RconResult {
  output: string;
  level: 'info' | 'chat' | 'warn' | 'error';
  mutation?: {
    currentMap?: string;
    kickPlayer?: string;
    serverPassword?: string;
  };
}

export function executeCs16RconCommand(
  rawCommand: string,
  server: Pick<HostedServer, 'name' | 'ip' | 'port' | 'currentMap' | 'playersOnline' | 'maxPlayers' | 'mapPool' | 'playerList'>
): RconResult {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { output: 'Comandă goală. Încearcă: status, changelevel <hartă>, kick <nume>, say <mesaj>, sv_password <valoare>, maps *', level: 'warn' };
  }

  const [cmd, ...args] = trimmed.split(/\s+/);
  const lower = cmd.toLowerCase();

  switch (lower) {
    case 'status': {
      const header = [
        `hostname:  ${server.name}`,
        `version :  48/1.1.2.7/Stdio 8684 secure (10)`,
        `tcp/ip  :  ${server.ip}:${server.port}`,
        `map     :  ${server.currentMap} at: 0 x, 0 y, 0 z`,
        `players :  ${server.playersOnline} active (${server.maxPlayers} max)`,
        `#      name userid uniqueid frag time ping`,
      ];
      const rows = server.playerList.slice(0, 12).map(
        (p, idx) =>
          `# ${String(idx + 1).padStart(2, ' ')} "${p.name}" ${100 + idx} STEAM_0:1:MASKED ${p.kills} ${p.connectedMinutes}:00 ${p.ping}`
      );
      return { output: [...header, ...rows].join('\n'), level: 'info' };
    }
    case 'changelevel': {
      const map = args[0];
      if (!map) {
        return { output: 'Utilizare: changelevel <nume_hartă>', level: 'error' };
      }
      if (!server.mapPool.includes(map)) {
        return {
          output: `Eroare: Harta "${map}" nu există pe server. Disponibile: ${server.mapPool.join(', ')}`,
          level: 'error',
        };
      }
      return {
        output: `Schimbare hartă în curs → ${map} (ReHLDS fast reload)...`,
        level: 'info',
        mutation: { currentMap: map },
      };
    }
    case 'kick': {
      const playerName = args.join(' ').replace(/^"|"$/g, '');
      if (!playerName) {
        return { output: 'Utilizare: kick <nume_jucător>', level: 'error' };
      }
      const found = server.playerList.find(
        (p) => p.name.toLowerCase() === playerName.toLowerCase()
      );
      if (!found) {
        return { output: `Jucătorul "${playerName}" nu este conectat.`, level: 'warn' };
      }
      return {
        output: `Kicked "${found.name}" (motiv: RCON admin kick)`,
        level: 'warn',
        mutation: { kickPlayer: found.name },
      };
    }
    case 'say': {
      const msg = args.join(' ');
      if (!msg) return { output: 'Utilizare: say <mesaj>', level: 'error' };
      return { output: `[ADMIN] Console: ${msg}`, level: 'chat' };
    }
    case 'sv_password': {
      const pwd = args[0] ?? '';
      return {
        output: pwd
          ? `sv_password actualizată ("***" setată).`
          : `sv_password eliminată (server public).`,
        level: 'info',
        mutation: { serverPassword: pwd },
      };
    }
    case 'maps': {
      const pattern = args[0] ?? '*';
      const list = server.mapPool
        .filter((m) => pattern === '*' || m.includes(pattern.replace('*', '')))
        .map((m) => `  ${m}.bsp`)
        .join('\n');
      return {
        output: `------------- Hărți (${pattern}) -------------\n${list || '  (niciuna)'}`,
        level: 'info',
      };
    }
    default:
      return {
        output: `Unknown command "${cmd}". Comenzi RCON suportate: status, changelevel <map>, kick <name>, say <text>, sv_password <value>, maps *`,
        level: 'error',
      };
  }
}

function escapeTs3Value(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/\s/g, '\\s').replace(/\|/g, '\\p');
}

export interface ServerQueryResult {
  output: string;
  needsConfirmation?: boolean;
  mutation?: {
    kickClid?: number;
    stopServer?: boolean;
  };
}

export function executeTs3ServerQuery(
  rawCommand: string,
  server: {
    name: string;
    port: number;
    maxPlayers: number;
    ts3Version?: string;
    channels: Ts3Channel[];
    clients: Ts3Client[];
  },
  confirmed: boolean = false
): ServerQueryResult {
  const trimmed = rawCommand.trim();
  if (!trimmed) {
    return { output: 'error id=256 msg=command\\snot\\sfound' };
  }
  const [cmd, ...args] = trimmed.split(/\s+/);
  const lower = cmd.toLowerCase();

  switch (lower) {
    case 'help':
      return {
        output:
          'Available ServerQuery commands: serverinfo, clientlist, channellist, clientkick clid=<id>, serverstop, help\nerror id=0 msg=ok',
      };
    case 'serverinfo': {
      const line = [
        `virtualserver_name=${escapeTs3Value(server.name)}`,
        `virtualserver_port=${server.port}`,
        `virtualserver_clientsonline=${server.clients.length}`,
        `virtualserver_maxclients=${server.maxPlayers}`,
        `virtualserver_channelsonline=${server.channels.length}`,
        `virtualserver_version=${escapeTs3Value(server.ts3Version ?? '3.13.7')}`,
        `virtualserver_status=online`,
      ].join(' ');
      return { output: `${line}\nerror id=0 msg=ok` };
    }
    case 'clientlist': {
      const line = server.clients
        .map(
          (c) =>
            `clid=${c.clid} cid=${c.cid} client_nickname=${escapeTs3Value(c.nickname)} client_away=${c.away ? 1 : 0} client_type=0`
        )
        .join('|');
      return { output: `${line}\nerror id=0 msg=ok` };
    }
    case 'channellist': {
      const line = server.channels
        .map(
          (ch) =>
            `cid=${ch.cid} pid=${ch.pid} channel_order=${ch.order} channel_name=${escapeTs3Value(ch.name)} total_clients=${
              server.clients.filter((c) => c.cid === ch.cid).length
            }`
        )
        .join('|');
      return { output: `${line}\nerror id=0 msg=ok` };
    }
    case 'clientkick': {
      const clidArg = args.find((a) => a.startsWith('clid=')) ?? args[0];
      const clid = Number(clidArg?.replace('clid=', ''));
      if (!clid || Number.isNaN(clid)) {
        return { output: 'error id=1538 msg=invalid\\sparameter' };
      }
      const target = server.clients.find((c) => c.clid === clid);
      if (!target) {
        return { output: 'error id=512 msg=invalid\\sclientID' };
      }
      return {
        output: `notifyclientleftview clid=${clid} reasonid=5 reasonmsg=Kicked\\sby\\sServerQuery\nerror id=0 msg=ok`,
        mutation: { kickClid: clid },
      };
    }
    case 'serverstop': {
      if (!confirmed) {
        return {
          output: 'Confirmare necesară pentru oprirea instanței TeamSpeak 3 (serverstop).',
          needsConfirmation: true,
        };
      }
      return {
        output: 'virtualserver_status=offline\nerror id=0 msg=ok',
        mutation: { stopServer: true },
      };
    }
    default:
      return { output: `error id=256 msg=command\\snot\\sfound` };
  }
}
