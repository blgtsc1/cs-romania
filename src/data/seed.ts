import type {
  AlertRule,
  AuditEntry,
  BracketMatch,
  Coupon,
  Forum,
  ForumCategory,
  ForumPost,
  ForumThread,
  HostedServer,
  HostingNode,
  HostingOrder,
  HostingPlan,
  KillFeedEvent,
  Member,
  MessageConversation,
  NewsArticle,
  NotificationItem,
  ReportItem,
  ServerEntry,
  ServerIncident,
  ServerRegion,
  SiteSettings,
  ThreadPrefix,
  Tournament,
  TournamentTeam,
  Ts3Channel,
  Ts3Client,
} from '@/src/types/domain';
import {
  DEFAULT_FORUM_PERMISSIONS,
  generateVerificationCode,
  getBucharestDailyCurveFactor,
} from '@/src/lib/domain-rules';

/* Deterministic PRNG (Mulberry32) */
export function createPrng(seed: number) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function int(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

const BASE_TIME = new Date('2026-12-12T18:00:00+02:00').getTime();

function ago(hours: number): string {
  return new Date(BASE_TIME - hours * 3600_000).toISOString();
}

export const MAP_GRADIENTS: Record<string, string> = {
  de_dust2: 'linear-gradient(135deg, #78350f 0%, #b45309 45%, #1c1917 100%)',
  de_inferno: 'linear-gradient(135deg, #7c2d12 0%, #c2410c 45%, #1f2937 100%)',
  de_nuke: 'linear-gradient(135deg, #1e3a5f 0%, #0369a1 45%, #0f172a 100%)',
  de_train: 'linear-gradient(135deg, #334155 0%, #64748b 45%, #0f172a 100%)',
  de_mirage: 'linear-gradient(135deg, #92400e 0%, #d97706 45%, #292524 100%)',
  de_tuscan: 'linear-gradient(135deg, #713f12 0%, #a16207 45%, #1c1917 100%)',
  cs_office: 'linear-gradient(135deg, #1e293b 0%, #475569 45%, #090d16 100%)',
  aim_map: 'linear-gradient(135deg, #7f1d1d 0%, #b91c1c 45%, #18181b 100%)',
  surf_ski_2: 'linear-gradient(135deg, #0e7490 0%, #0284c7 45%, #0c1929 100%)',
  zm_dust_world: 'linear-gradient(135deg, #14532d 0%, #15803d 45%, #0a1410 100%)',
  de_ancient: 'linear-gradient(135deg, #064e3b 0%, #047857 45%, #111827 100%)',
  de_anubis: 'linear-gradient(135deg, #78350f 0%, #0d9488 50%, #111827 100%)',
  ts3_voice: 'linear-gradient(135deg, #312e81 0%, #4338ca 45%, #0f172a 100%)',
};

const HANDLE_PREFIXES = [
  'Kobra', 'Vultur', 'Tudor', 'Radu', 'Mihai', 'Vlad', 'Dragos', 'Ionut', 'Bogdan', 'Cosmin',
  'Alex', 'Andrei', 'Darius', 'Sorin', 'Ciprian', 'Catalin', 'Stefan', 'Rares', 'Nicu', 'Vali',
  'Flori', 'Elena', 'Ioana', 'Mara', 'Daria', 'Haiduc', 'Dac', 'Bizon', 'Lupul', 'Fulger',
];

const HANDLE_SUFFIXES = [
  'RO', 'AWP', 'CS', '16', 'PRO', 'B', 'CJ', 'TM', 'IS', 'BV', 'CT', 'X', '99', '07', 'GG',
  'K1NG', 'HS', 'TAP', 'ACE', 'VIP',
];

const AVATAR_COLORS = [
  '#d97706', '#0284c7', '#059669', '#7c3aed', '#e11d48', '#2563eb', '#ca8a04', '#0891b2',
];

const CS16_MAPS = ['de_dust2', 'de_inferno', 'de_nuke', 'de_train', 'cs_office', 'aim_map', 'de_tuscan', 'surf_ski_2', 'zm_dust_world'];
const CS2_MAPS = ['de_mirage', 'de_inferno', 'de_nuke', 'de_ancient', 'de_anubis', 'de_dust2'];

const WEAPONS = ['AK-47', 'M4A1', 'AWP', 'Desert Eagle', 'USP', 'FAMAS', 'MP5', 'Glock-18'];

export interface SeedDatabase {
  members: Member[];
  categories: ForumCategory[];
  forums: Forum[];
  threads: ForumThread[];
  posts: ForumPost[];
  servers: ServerEntry[];
  hostedServers: HostedServer[];
  nodes: HostingNode[];
  plans: HostingPlan[];
  coupons: Coupon[];
  orders: HostingOrder[];
  tournaments: Tournament[];
  news: NewsArticle[];
  reports: ReportItem[];
  incidents: ServerIncident[];
  alertRules: AlertRule[];
  auditLog: AuditEntry[];
  notifications: NotificationItem[];
  conversations: MessageConversation[];
  killFeed: KillFeedEvent[];
  settings: SiteSettings;
}

export function generateSeedData(): SeedDatabase {
  const rng = createPrng(20260409);

  /* ------------------------------------------------------------------------ */
  /* 1. 120 Members                                                           */
  /* ------------------------------------------------------------------------ */
  const members: Member[] = [];
  const usedUsernames = new Set<string>();

  const coreStaff: Array<{
    username: string;
    displayName: string;
    role: 'admin' | 'moderator' | 'member';
    rankTitle: string;
    email: string;
  }> = [
    { username: 'admin_mihai', displayName: 'Mihai Ionescu', role: 'admin', rankTitle: 'Fondator & Admin', email: 'admin@csromania.online' },
    { username: 'mod_andreea', displayName: 'Andreea Popescu', role: 'moderator', rankTitle: 'Moderator Global', email: 'mod@csromania.online' },
    { username: 'vlad_awp', displayName: 'Vlad Dumitrescu', role: 'member', rankTitle: 'Veteran CS 1.6', email: 'membru@csromania.online' },
    { username: 'admin_sorin', displayName: 'Sorin Munteanu', role: 'admin', rankTitle: 'Inginer Infrastructură', email: 'admin.sorin@csromania.online' },
    { username: 'mod_radu', displayName: 'Radu Marinescu', role: 'moderator', rankTitle: 'Moderator Forum', email: 'mod.radu@csromania.online' },
    { username: 'mod_cosmin', displayName: 'Cosmin Stanciu', role: 'moderator', rankTitle: 'Verificator Servere', email: 'mod.cosmin@csromania.online' },
  ];

  const rankTitles = ['Recrut', 'Soldat', 'Caporal', 'Sergent', 'Veteran CS 1.6', 'Specialist ReHLDS', 'Căpitan Clan', 'Legendă Public'];
  const badgePool = ['Veteran 2012', 'Organizator Turnee', 'Autor Ghiduri', 'Proprietar Server', 'Top 10 K/D', 'Tester ReAPI', 'Susținător'];

  for (let i = 0; i < 120; i++) {
    const preset = coreStaff[i];
    let username: string;
    if (preset) {
      username = preset.username;
    } else {
      do {
        username = `${pick(rng, HANDLE_PREFIXES).toLowerCase()}_${pick(rng, HANDLE_SUFFIXES).toLowerCase()}${int(rng, 1, 99)}`;
      } while (usedUsernames.has(username));
    }
    usedUsernames.add(username);

    const role: Member['role'] = preset
      ? preset.role
      : i < 10
        ? 'moderator'
        : 'member';

    const isBannedMember = !preset && (i === 18 || i === 47 || i === 89);
    const kd = Number((0.75 + rng() * 1.95).toFixed(2));
    const hours = int(rng, 120, 4800);
    const rep = preset ? int(rng, 450, 1400) : int(rng, 5, 920);
    const postsCount = preset ? int(rng, 180, 950) : int(rng, 1, 420);

    members.push({
      id: `mem-${i + 1}`,
      username,
      displayName: preset ? preset.displayName : username.replace(/_/g, ' '),
      role,
      rankTitle: preset ? preset.rankTitle : pick(rng, rankTitles),
      reputation: rep,
      postCount: postsCount,
      threadCount: Math.max(1, Math.floor(postsCount / int(rng, 4, 12))),
      joinedAt: ago(int(rng, 120, 24000)),
      lastActiveAt: ago(i < 28 ? rng() * 0.4 : int(rng, 1, 400)),
      isOnline: i < 26,
      avatarColor: AVATAR_COLORS[i % AVATAR_COLORS.length],
      coverGradient: MAP_GRADIENTS[pick(rng, CS16_MAPS)],
      signature:
        i % 3 === 0
          ? 'cl_updaterate 101 · ex_interp 0.01 · România CS 1.6 din 2009'
          : i % 3 === 1
            ? 'ReHLDS + ReGameDLL · 1000 FPS stabil în București'
            : 'Ne vedem pe de_dust2 în fiecare seară după 20:00.',
      bio: 'Jucător pasionat de Counter-Strike 1.6 și CS2, activ pe serverele publice și în turneele 5v5 din România.',
      badges: [badgePool[i % badgePool.length], badgePool[(i + 3) % badgePool.length]],
      steamLinked: i < 45,
      steamProfileName: i < 45 ? `${username}_steam` : undefined,
      privateEmail: preset ? preset.email : `${username}@example.test`,
      privateLastIp: `198.51.100.${(i % 200) + 10}`,
      privateSteamId: i < 45 ? `STEAM_0:1:${10000000 + i * 7919}` : undefined,
      stats: {
        kd,
        headshotPct: int(rng, 28, 69),
        hoursPlayed: hours,
        favoriteMap: pick(rng, CS16_MAPS.slice(0, 6)),
        wins: int(rng, 40, 820),
        matches: int(rng, 90, 1400),
        season: 'Sezonul 8 (2026)',
      },
      ban: isBannedMember
        ? {
            reason: i === 89 ? 'Utilizare scripturi interzise pe serverele partenere' : 'Limbaj agresiv repetat pe forum',
            bannedBy: 'mod_andreea',
            startedAt: ago(24),
            endsAt: i === 89 ? null : new Date(BASE_TIME + 5 * 86400_000).toISOString(),
          }
        : undefined,
      mutedUntil: null,
      warnings:
        i % 15 === 0 && !preset
          ? [
              {
                id: `warn-${i}`,
                reason: 'Dublu post în secțiunea de anunțuri',
                issuedBy: 'mod_radu',
                createdAt: ago(160),
                points: 1,
              },
            ]
          : [],
      modNotes: i % 10 === 0 ? ['Membru activ în verificarea pluginurilor AMX Mod X.'] : [],
      followingIds: ['mem-1', 'mem-2', 'mem-3'].filter((id) => id !== `mem-${i + 1}`),
    });
  }

  /* ------------------------------------------------------------------------ */
  /* 2. 4 Hosting Nodes                                                       */
  /* ------------------------------------------------------------------------ */
  const nodes: HostingNode[] = [
    {
      id: 'node-buc-01',
      name: 'RO-BUC-01 (NXDATA)',
      region: 'București',
      status: 'online',
      cpuPct: 44,
      ramPct: 58,
      diskPct: 49,
      capabilities: ['hlds', 'ts3'],
      cs16Count: 14,
      ts3Count: 5,
      uptimePct: 99.98,
    },
    {
      id: 'node-buc-02',
      name: 'RO-BUC-02 (M247)',
      region: 'București',
      status: 'online',
      cpuPct: 37,
      ramPct: 48,
      diskPct: 41,
      capabilities: ['hlds'],
      cs16Count: 11,
      ts3Count: 0,
      uptimePct: 99.94,
    },
    {
      id: 'node-cj-01',
      name: 'RO-CJ-01 (Cluj Fiber)',
      region: 'Cluj-Napoca',
      status: 'online',
      cpuPct: 29,
      ramPct: 42,
      diskPct: 36,
      capabilities: ['hlds', 'ts3'],
      cs16Count: 8,
      ts3Count: 4,
      uptimePct: 99.96,
    },
    {
      id: 'node-fra-01',
      name: 'DE-FRA-01 (Equinix)',
      region: 'Frankfurt',
      status: 'maintenance',
      cpuPct: 18,
      ramPct: 31,
      diskPct: 52,
      capabilities: ['ts3'],
      cs16Count: 0,
      ts3Count: 3,
      uptimePct: 99.82,
    },
  ];

  /* ------------------------------------------------------------------------ */
  /* 3. Servers: 20 Staff-monitored + 12 Community + 6 TS3 = 38 Directory     */
  /* ------------------------------------------------------------------------ */
  const servers: ServerEntry[] = [];
  const regions: ServerRegion[] = ['București', 'Cluj-Napoca', 'Frankfurt'];
  const cs16Modes = ['Public Clasic', 'Respawn / DM', 'Zombie Plague', 'Surf Ski', 'Furien Mod', 'Mix / War 5v5', 'Aim / AWP'];
  const cs2Modes = ['Premier 5v5', 'Retakes', 'Deathmatch FFA', 'Arena 1v1'];
  const allTags = ['public', '24/7', 'deathmatch', 'surf', 'zombie', 'aim', 'rehlds', 'amxmodx'];

  const makePlayers = (count: number) =>
    Array.from({ length: count }, (_, idx) => {
      const m = members[(idx * 7 + int(rng, 0, 50)) % members.length];
      const kills = int(rng, 2, 34);
      const deaths = int(rng, 1, 22);
      return {
        id: `pl-${idx}-${int(rng, 100, 9999)}`,
        name: m.username,
        score: kills * 2 - deaths,
        kills,
        deaths,
        ping: int(rng, 9, 48),
        connectedMinutes: int(rng, 3, 145),
        rank: pick(rng, ['Global', 'Supreme', 'LEM', 'DMG', 'Veteran', 'Top 15']),
        team: (idx % 2 === 0 ? 'CT' : 'T') as 'CT' | 'T',
      };
    });

  const make24h = (maxPlayers: number) =>
    Array.from({ length: 24 }, (_, h) => ({
      hour: `${String(h).padStart(2, '0')}:00`,
      players: Math.round(maxPlayers * Math.min(1, Math.max(0.06, getBucharestDailyCurveFactor(h) + (rng() - 0.5) * 0.14))),
    }));

  const makeHeatmap = () =>
    Array.from({ length: 7 }, () =>
      Array.from({ length: 24 }, (_, h) =>
        Math.round(Math.min(100, Math.max(5, getBucharestDailyCurveFactor(h) * 100 + (rng() - 0.5) * 18)))
      )
    );

  const makeUptime90 = (downChance: number): ('up' | 'degraded' | 'down')[] =>
    Array.from({ length: 90 }, () => {
      const r = rng();
      if (r < downChance) return 'down';
      if (r < downChance * 2.4) return 'degraded';
      return 'up';
    });

  const makeLogs = (mapName: string) => [
    { id: `l-${int(rng, 1000, 99999)}`, at: ago(0.45), level: 'info' as const, message: `ReHLDS 3.13.0.788 pornit pe harta ${mapName} (1000 FPS).` },
    { id: `l-${int(rng, 1000, 99999)}`, at: ago(0.32), level: 'kill' as const, message: `vlad_awp a eliminat kobra_ro cu AWP (headshot).` },
    { id: `l-${int(rng, 1000, 99999)}`, at: ago(0.25), level: 'chat' as const, message: `[CT] tudor_16: rtv băieți, mergem pe de_inferno?` },
    { id: `l-${int(rng, 1000, 99999)}`, at: ago(0.18), level: 'warn' as const, message: `[AMXX] High ping kicker: avertisment pentru jucătorul guest_44 (142ms).` },
    { id: `l-${int(rng, 1000, 99999)}`, at: ago(0.10), level: 'kill' as const, message: `mod_andreea a eliminat darius_hs cu AK-47.` },
    { id: `l-${int(rng, 1000, 99999)}`, at: ago(0.05), level: 'info' as const, message: `Runda 14/30 începută · CT 8 - 6 T.` },
  ];

  const makeTs3Channels = (): Ts3Channel[] => [
    { cid: 1, pid: 0, name: 'Lobby Principal — CS Romania', maxClients: 64, passworded: false, order: 0 },
    { cid: 2, pid: 0, name: 'Mix / Competitive 5v5', maxClients: 20, passworded: false, order: 1 },
    { cid: 3, pid: 2, name: 'Echipa A (CT)', maxClients: 6, passworded: false, order: 2 },
    { cid: 4, pid: 2, name: 'Echipa B (T)', maxClients: 6, passworded: false, order: 3 },
    { cid: 5, pid: 0, name: 'Clanuri Partenere', maxClients: 32, passworded: true, order: 4 },
    { cid: 6, pid: 0, name: 'AFK / Pauză', maxClients: 50, passworded: false, order: 5 },
  ];

  const makeTs3Clients = (count: number): Ts3Client[] =>
    Array.from({ length: count }, (_, idx) => ({
      clid: 10 + idx,
      cid: [1, 3, 4, 5, 6][idx % 5],
      nickname: members[(idx * 5 + 2) % members.length].username,
      away: idx % 6 === 5,
      inputMuted: idx % 5 === 4,
      outputMuted: idx % 7 === 6,
      ping: int(rng, 12, 39),
      idleSeconds: int(rng, 5, 1200),
      group: idx === 0 ? 'Server Admin' : idx < 3 ? 'Channel Admin' : 'Normal',
    }));

  const staffServerNames = [
    'CSRO #1 — Public Clasic București [1000 FPS]',
    'CSRO #2 — Dust2 Only 24/7 [ReHLDS]',
    'CSRO #3 — Respawn CSDM + HS Only',
    'CSRO #4 — Surf Ski 2 + Timer RO',
    'CSRO #5 — Zombie Plague 6.2 Outstanding',
    'CSRO #6 — Mix & Gather 5v5 Cluj',
    'CSRO #7 — AWP & Aim Arena [ReAPI]',
    'CSRO #8 — Furien Clasic 2026',
    'CSRO #9 — Inferno & Nuke 24/7',
    'CSRO #10 — GunGame Turbo RO',
    'CSRO #11 — CS2 Premier Retakes București',
    'CSRO #12 — CS2 Deathmatch FFA 128-tick',
    'CSRO #13 — CS2 Arena 1v1 Cluj',
    'CSRO #14 — CS2 Public Mirage 24/7',
    'CSRO #15 — CS2 Execute Practice Frankfurt',
    'CSRO #16 — CS 1.6 OldSchool 2008',
    'CSRO #17 — CS 1.6 Bhop & Kreedz RO',
    'CSRO #18 — CS 1.6 Deathrun Classic',
    'CSRO #19 — CS2 Wingman 2v2 România',
    'CSRO #20 — CS 1.6 JailBreak RO',
  ];

  staffServerNames.forEach((name, idx) => {
    const isCs2 = name.includes('CS2');
    const game = isCs2 ? 'cs2' : 'cs16';
    const maxPlayers = isCs2 ? pick(rng, [16, 20, 24]) : pick(rng, [24, 32]);
    const isOffline = idx === 17;
    const online = isOffline ? 0 : int(rng, Math.floor(maxPlayers * 0.35), maxPlayers);
    const mapPool = isCs2 ? CS2_MAPS : CS16_MAPS;
    const currentMap = name.includes('Dust2')
      ? 'de_dust2'
      : name.includes('Surf')
        ? 'surf_ski_2'
        : name.includes('Zombie')
          ? 'zm_dust_world'
          : name.includes('AWP')
            ? 'aim_map'
            : pick(rng, mapPool);
    const region = regions[idx % 3];
    const tags = [
      '24/7',
      name.includes('Surf') ? 'surf' : name.includes('Zombie') ? 'zombie' : name.includes('AWP') ? 'aim' : name.includes('Respawn') || name.includes('Deathmatch') ? 'deathmatch' : 'public',
      isCs2 ? 'cs2' : 'rehlds',
    ];

    servers.push({
      id: `srv-staff-${idx + 1}`,
      name,
      ip: `203.0.113.${10 + idx}`,
      port: 27015 + (idx % 4),
      game,
      mode: isCs2 ? pick(rng, cs2Modes) : pick(rng, cs16Modes),
      region,
      source: 'staff',
      status: isOffline ? 'offline' : 'online',
      verificationStatus: 'verified',
      description: `Server oficial CS Romania găzduit în ${region} cu protecție anti-DDoS și administrare activă.`,
      currentMap,
      mapPool,
      playersOnline: online,
      maxPlayers,
      ping: region === 'Frankfurt' ? int(rng, 28, 42) : int(rng, 10, 24),
      fps: isCs2 ? 128 : 1000,
      tickrate: isCs2 ? 128 : 100,
      tags,
      votes: int(rng, 45, 380),
      reportCount: 0,
      hiddenByReports: false,
      consecutiveFailures: isOffline ? 3 : 0,
      offlineSince: isOffline ? ago(2) : null,
      uptime90d: makeUptime90(isOffline ? 0.05 : 0.015),
      players24h: make24h(maxPlayers),
      heatmap7d: makeHeatmap(),
      latencyHistory: Array.from({ length: 16 }, () => int(rng, 11, 34)),
      mapHistory: [
        { map: currentMap, startedAt: ago(0.5), durationMin: 30, peakPlayers: online },
        { map: mapPool[(idx + 1) % mapPool.length], startedAt: ago(1.3), durationMin: 45, peakPlayers: Math.min(maxPlayers, online + 2) },
        { map: mapPool[(idx + 2) % mapPool.length], startedAt: ago(2.2), durationMin: 40, peakPlayers: Math.max(4, online - 3) },
      ],
      playerList: makePlayers(online),
      logs: makeLogs(currentMap),
      createdAt: ago(int(rng, 500, 6000)),
      nodeId: nodes[idx % 3].id,
      mod: isCs2 ? 'none' : idx % 2 === 0 ? 'rehlds-reapi' : 'amxmodx',
      rconStatus: isOffline ? 'disconnected' : 'connected',
    });
  });

  // 12 Community servers (8 verified, 2 pending, 2 under_review — 1 inactive)
  const communityNames = [
    'ARENA.DACIA.RO — Dust2 Clasic',
    'SURF.CARPATI.RO — Surf + Shop',
    'ZM.TRANSILVANIA.RO — Zombie Biohazard',
    'PUBLIC.TIMISOARA.RO — Free VIP Noaptea',
    'AWP.IASI.RO — India & Aim Maps',
    'MIX.CONSTANTA.RO — War 5v5 EAC',
    'CS2.BRASOV.RO — Retakes Competitive',
    'OLD.BUCURESTI.RO — Clasic 1.6 (Inactiv)',
    'FURIEN.CRAIOVA.RO — XP Mod [În verificare]',
    'DR.GALATI.RO — Deathrun AutoBhop [În verificare]',
    'GG.ORADEA.RO — GunGame Rapid [În așteptare]',
    'CS2.SIBIU.RO — Mirage Only [În așteptare]',
  ];

  communityNames.forEach((name, idx) => {
    const isCs2 = name.includes('CS2');
    const owner = members[2 + idx];
    const verificationStatus: ServerEntry['verificationStatus'] =
      idx < 8 ? 'verified' : idx < 10 ? 'under_review' : 'pending';
    const isInactive = idx === 7;
    const maxPlayers = isCs2 ? 20 : 32;
    const online = isInactive || verificationStatus !== 'verified' ? 0 : int(rng, 6, maxPlayers - 2);
    const currentMap = isCs2 ? 'de_mirage' : pick(rng, CS16_MAPS);
    const code = generateVerificationCode(500 + idx);

    servers.push({
      id: `srv-comm-${idx + 1}`,
      name,
      ip: `198.51.100.${20 + idx}`,
      port: 27015,
      game: isCs2 ? 'cs2' : 'cs16',
      mode: isCs2 ? 'Retakes' : pick(rng, cs16Modes),
      region: regions[idx % 2],
      source: 'community',
      status: isInactive ? 'inactive' : 'online',
      verificationStatus,
      verificationCode: verificationStatus === 'verified' ? undefined : code,
      hostnamePreview: verificationStatus === 'verified' ? name : `${name} ${idx === 8 ? code : ''}`.trim(),
      ownerId: owner.id,
      ownerUsername: owner.username,
      contactEmail: owner.privateEmail,
      description: 'Server administrat de comunitatea locală, cu hărți votate de jucători și staff activ pe Discord/TS3.',
      currentMap,
      mapPool: isCs2 ? CS2_MAPS : CS16_MAPS,
      playersOnline: online,
      maxPlayers,
      ping: int(rng, 14, 32),
      fps: isCs2 ? 128 : 500,
      tags: [pick(rng, allTags), 'public', '24/7'],
      votes: int(rng, 12, 195),
      reportCount: idx === 4 ? 2 : 0,
      hiddenByReports: false,
      consecutiveFailures: isInactive ? 12 : 0,
      offlineSince: isInactive ? ago(24 * 9) : null,
      uptime90d: makeUptime90(isInactive ? 0.25 : 0.03),
      players24h: make24h(maxPlayers),
      heatmap7d: makeHeatmap(),
      latencyHistory: Array.from({ length: 16 }, () => int(rng, 15, 38)),
      mapHistory: [{ map: currentMap, startedAt: ago(0.7), durationMin: 35, peakPlayers: online }],
      playerList: makePlayers(online),
      logs: makeLogs(currentMap),
      createdAt: ago(int(rng, 24, 1800)),
      mod: isCs2 ? 'none' : 'amxmodx',
    });
  });

  // 6 TS3 servers
  const ts3Names = [
    'TS.CSROMANIA.ONLINE — Voce Oficială',
    'TS3.MIX-RO.NET — Canale Competitive 5v5',
    'VOICE.CLAN-DACIA.RO — Recrutare & War',
    'TS3.CLUJ-ARENA.RO — Comunitate Ardeal',
    'VOICE.MOLDOVA-CS.RO — Public & Muzică',
    'TS3.TOURNAMENT.RO — Arbitraj & Echipe',
  ];

  ts3Names.forEach((name, idx) => {
    const maxPlayers = pick(rng, [64, 128, 256]);
    const online = int(rng, 8, Math.min(maxPlayers, 62));
    const channels = makeTs3Channels();
    const clients = makeTs3Clients(Math.min(online, 16));

    servers.push({
      id: `srv-ts3-${idx + 1}`,
      name,
      ip: `203.0.113.${80 + idx}`,
      port: 9987,
      game: 'ts3',
      mode: 'Voce TeamSpeak 3',
      region: regions[idx % 3],
      source: idx < 4 ? 'staff' : 'community',
      status: 'online',
      verificationStatus: 'verified',
      ownerId: idx >= 4 ? members[idx].id : undefined,
      ownerUsername: idx >= 4 ? members[idx].username : undefined,
      description: 'Server TeamSpeak 3 cu latență redusă, codec Opus Voice și canale permanente gratuite pentru clanuri.',
      currentMap: 'ts3_voice',
      mapPool: ['ts3_voice'],
      playersOnline: online,
      maxPlayers,
      ping: int(rng, 11, 26),
      tags: ['voce', '24/7', 'clanuri'],
      votes: int(rng, 20, 140),
      reportCount: 0,
      hiddenByReports: false,
      consecutiveFailures: 0,
      offlineSince: null,
      uptime90d: makeUptime90(0.01),
      players24h: make24h(maxPlayers),
      heatmap7d: makeHeatmap(),
      latencyHistory: Array.from({ length: 16 }, () => int(rng, 10, 28)),
      mapHistory: [],
      playerList: [],
      logs: [
        { id: `tsl-${idx}-1`, at: ago(0.4), level: 'info', message: 'VirtualServer started on UDP 9987 (TeamSpeak 3.13.7).' },
        { id: `tsl-${idx}-2`, at: ago(0.2), level: 'info', message: 'Client vlad_awp connected to channel "Lobby Principal".' },
      ],
      createdAt: ago(int(rng, 300, 4500)),
      nodeId: idx % 2 === 0 ? 'node-buc-01' : 'node-cj-01',
      ts3Version: '3.13.7',
      ts3Channels: channels,
      ts3Clients: clients,
    });
  });

  /* ------------------------------------------------------------------------ */
  /* 4. 4 Hosted Customer Servers (2 CS 1.6 + 2 TS3)                          */
  /* ------------------------------------------------------------------------ */
  const hostedServers: HostedServer[] = [
    {
      ...servers[0],
      id: 'hosted-cs16-1',
      name: 'CLAN-VLAD.CSRO — Public 1000 FPS [ReHLDS]',
      ip: '203.0.113.151',
      port: 27015,
      source: 'hosted',
      ownerId: 'mem-3',
      ownerUsername: 'vlad_awp',
      planId: 'plan-cs16-pro',
      planName: 'CS 1.6 Pro',
      billingCycle: 'monthly',
      priceEur: 14,
      autoRestart: true,
      serverPassword: '',
      rconPassword: 'CSRO_RCON_DEMO_9281',
      mod: 'rehlds-reapi',
      rconStatus: 'connected',
      nodeId: 'node-buc-01',
      bannedPlayers: [
        { name: 'aimbot_kid99', reason: 'Aimhack detectat', bannedAt: ago(18) },
      ],
      files: [
        {
          path: 'cfg/server.cfg',
          name: 'server.cfg',
          type: 'file',
          sizeKb: 4,
          updatedAt: ago(5),
          content: `// Configurație principală CS Romania\nhostname "CLAN-VLAD.CSRO — Public 1000 FPS [ReHLDS]"\nmp_timelimit 30\nmp_roundtime 1.75\nmp_freezetime 2\nmp_c4timer 35\nsv_maxrate 100000\nsv_minrate 25000\nsys_ticrate 1000\nsv_allowdownload 1\n`,
        },
        {
          path: 'cfg/mapcycle.txt',
          name: 'mapcycle.txt',
          type: 'file',
          sizeKb: 1,
          updatedAt: ago(12),
          content: `de_dust2\nde_inferno\nde_nuke\nde_train\nde_tuscan\ncs_office\n`,
        },
        {
          path: 'addons/amxmodx/configs/plugins.ini',
          name: 'plugins.ini',
          type: 'file',
          sizeKb: 3,
          updatedAt: ago(30),
          content: `; Pluginuri active AMX Mod X + ReAPI\nadmin.amxx\nadmincmd.amxx\nmapchooser.amxx\nnextmap.amxx\ntimeleft.amxx\nreapi_parachutes.amxx\nhigh_ping_kicker.amxx\n; vip_menu.amxx\n`,
        },
        { path: 'maps/de_dust2.bsp', name: 'de_dust2.bsp', type: 'file', sizeKb: 2450, readOnly: true, updatedAt: ago(400) },
        { path: 'maps/de_inferno.bsp', name: 'de_inferno.bsp', type: 'file', sizeKb: 3120, readOnly: true, updatedAt: ago(400) },
        { path: 'maps/de_nuke.bsp', name: 'de_nuke.bsp', type: 'file', sizeKb: 2890, readOnly: true, updatedAt: ago(400) },
        { path: 'logs/L20261212.log', name: 'L20261212.log', type: 'file', sizeKb: 84, readOnly: true, updatedAt: ago(0.2), content: 'L 12/12/2026 - 17:42:11: Started map "de_dust2"\nL 12/12/2026 - 17:45:02: "vlad_awp" connected\n' },
      ],
      backups: [
        { id: 'bkp-1', createdAt: ago(14), type: 'config_addons', sizeMb: 42, label: 'Backup zilnic automat (cfg + addons)' },
        { id: 'bkp-2', createdAt: ago(72), type: 'full_maps', sizeMb: 618, label: 'Backup complet înainte de update ReAPI' },
      ],
      invoices: [
        { id: 'INV-2026-1201', date: ago(240), planName: 'CS 1.6 Pro (Lunar)', amountEur: 14, status: 'paid' },
        { id: 'INV-2026-1101', date: ago(960), planName: 'CS 1.6 Pro (Lunar)', amountEur: 14, status: 'paid' },
      ],
    },
    {
      ...servers[5],
      id: 'hosted-cs16-2',
      name: 'MIX-ARDEAL.CSRO — 5v5 Competitive',
      ip: '203.0.113.152',
      port: 27015,
      source: 'hosted',
      ownerId: 'mem-1',
      ownerUsername: 'admin_mihai',
      planId: 'plan-cs16-starter',
      planName: 'CS 1.6 Starter',
      billingCycle: 'yearly',
      priceEur: 76,
      autoRestart: true,
      serverPassword: 'mixro',
      rconPassword: 'CSRO_MIX_RCON_4410',
      mod: 'amxmodx',
      rconStatus: 'connected',
      nodeId: 'node-cj-01',
      bannedPlayers: [],
      files: [
        {
          path: 'cfg/server.cfg',
          name: 'server.cfg',
          type: 'file',
          sizeKb: 2,
          updatedAt: ago(10),
          content: `hostname "MIX-ARDEAL.CSRO — 5v5 Competitive"\nsv_password "mixro"\nmp_startmoney 800\nmp_friendlyfire 1\n`,
        },
        {
          path: 'cfg/mapcycle.txt',
          name: 'mapcycle.txt',
          type: 'file',
          sizeKb: 1,
          updatedAt: ago(10),
          content: `de_dust2\nde_inferno\nde_nuke\nde_train\nde_tuscan\n`,
        },
        {
          path: 'addons/amxmodx/configs/plugins.ini',
          name: 'plugins.ini',
          type: 'file',
          sizeKb: 2,
          updatedAt: ago(10),
          content: `mix_maker.amxx\nadmin.amxx\n`,
        },
        { path: 'maps/de_inferno.bsp', name: 'de_inferno.bsp', type: 'file', sizeKb: 3120, readOnly: true, updatedAt: ago(500) },
      ],
      backups: [
        { id: 'bkp-3', createdAt: ago(24), type: 'config_addons', sizeMb: 28, label: 'Backup config Mix 5v5' },
      ],
      invoices: [
        { id: 'INV-2026-0804', date: ago(1800), planName: 'CS 1.6 Starter (Anual)', amountEur: 76, status: 'paid' },
      ],
    },
    {
      ...servers.find((s) => s.game === 'ts3')!,
      id: 'hosted-ts3-1',
      name: 'TS3 Clan Vlad & Prietenii',
      ip: '203.0.113.181',
      port: 9987,
      queryPort: 10011,
      fileTransferPort: 30033,
      source: 'hosted',
      ownerId: 'mem-3',
      ownerUsername: 'vlad_awp',
      planId: 'plan-ts3-pro',
      planName: 'TeamSpeak 3 Pro',
      billingCycle: 'monthly',
      priceEur: 9,
      autoRestart: true,
      serverPassword: '',
      serverQueryPassword: 'TS3_SQ_DEMO_7712',
      fileTransferEnabled: true,
      welcomeMessage: 'Bine ai venit pe TeamSpeak 3 Clan Vlad! Respectă colegii și canalul de mix.',
      defaultChannel: 'Lobby Principal — CS Romania',
      nodeId: 'node-buc-01',
      ts3Channels: makeTs3Channels(),
      ts3Clients: makeTs3Clients(9),
      bannedPlayers: [],
      files: [
        { path: 'icons/admin_shield.png', name: 'admin_shield.png', type: 'file', sizeKb: 12, updatedAt: ago(40) },
        { path: 'icons/ro_flag.png', name: 'ro_flag.png', type: 'file', sizeKb: 8, updatedAt: ago(40) },
        { path: 'avatars/avatar_vlad.jpg', name: 'avatar_vlad.jpg', type: 'file', sizeKb: 46, updatedAt: ago(20) },
        { path: 'logs/ts3server_2026-12-12.log', name: 'ts3server_2026-12-12.log', type: 'file', sizeKb: 38, readOnly: true, updatedAt: ago(0.5), content: '2026-12-12 16:00:01|INFO |VirtualServer|listening on 203.0.113.181:9987\n' },
        { path: 'ts3server.sqlitedb', name: 'ts3server.sqlitedb', type: 'file', sizeKb: 1420, readOnly: true, updatedAt: ago(0.1) },
      ],
      backups: [
        { id: 'bkp-ts-1', createdAt: ago(18), type: 'ts3_db_icons', sizeMb: 18, label: 'Snapshot bază de date + iconițe' },
      ],
      invoices: [
        { id: 'INV-2026-1202', date: ago(190), planName: 'TeamSpeak 3 Pro (Lunar)', amountEur: 9, status: 'paid' },
      ],
    },
    {
      ...servers.find((s) => s.game === 'ts3')!,
      id: 'hosted-ts3-2',
      name: 'TS3 Turneu România Staff',
      ip: '203.0.113.182',
      port: 9987,
      queryPort: 10011,
      fileTransferPort: 30033,
      source: 'hosted',
      ownerId: 'mem-1',
      ownerUsername: 'admin_mihai',
      planId: 'plan-ts3-ultimate',
      planName: 'TeamSpeak 3 Ultimate',
      billingCycle: 'yearly',
      priceEur: 144,
      autoRestart: true,
      serverPassword: '',
      serverQueryPassword: 'TS3_SQ_STAFF_9901',
      fileTransferEnabled: true,
      welcomeMessage: 'Server oficial de voce pentru arbitraj și turnee CS Romania.',
      defaultChannel: 'Lobby Principal — CS Romania',
      nodeId: 'node-cj-01',
      ts3Channels: makeTs3Channels(),
      ts3Clients: makeTs3Clients(12),
      bannedPlayers: [],
      files: [
        { path: 'icons/trophy.png', name: 'trophy.png', type: 'file', sizeKb: 14, updatedAt: ago(100) },
        { path: 'avatars/staff_badge.png', name: 'staff_badge.png', type: 'file', sizeKb: 31, updatedAt: ago(60) },
        { path: 'logs/ts3server_latest.log', name: 'ts3server_latest.log', type: 'file', sizeKb: 62, readOnly: true, updatedAt: ago(1) },
        { path: 'ts3server.sqlitedb', name: 'ts3server.sqlitedb', type: 'file', sizeKb: 2210, readOnly: true, updatedAt: ago(0.2) },
      ],
      backups: [
        { id: 'bkp-ts-2', createdAt: ago(36), type: 'ts3_db_icons', sizeMb: 26, label: 'Backup săptămânal TS3 Staff' },
      ],
      invoices: [
        { id: 'INV-2026-0911', date: ago(1400), planName: 'TeamSpeak 3 Ultimate (Anual)', amountEur: 144, status: 'paid' },
      ],
    },
  ];

  /* ------------------------------------------------------------------------ */
  /* 5. Hosting Plans, Coupons, Orders                                        */
  /* ------------------------------------------------------------------------ */
  const plans: HostingPlan[] = [
    {
      id: 'plan-cs16-starter',
      game: 'cs16',
      tier: 'Starter',
      tagline: 'Pentru servere de mix 5v5 sau comunități mici',
      monthlyEur: 8,
      yearlyEur: 76,
      ramGb: 2,
      cpuCores: '1 vCPU Ryzen 9',
      storageGb: 15,
      maxSlots: 18,
      ddosProtection: 'Anti-DDoS L4/L7 inclus (400 Gbps)',
      backupsIncluded: 2,
      features: ['ReHLDS + ReAPI preinstalat', 'FastDL HTTP inclus', 'Acces RCON web + FTP', 'Port dedicat 27015 UDP'],
    },
    {
      id: 'plan-cs16-pro',
      game: 'cs16',
      tier: 'Pro',
      tagline: 'Cel mai ales pentru servere publice 32/32 la 1000 FPS',
      monthlyEur: 14,
      yearlyEur: 134,
      ramGb: 4,
      cpuCores: '2 vCPU Ryzen 9',
      storageGb: 35,
      maxSlots: 32,
      ddosProtection: 'Anti-DDoS Game Shield (1 Tbps)',
      backupsIncluded: 5,
      highlighted: true,
      features: ['1000 FPS garantat', 'AMX Mod X 1.9 + ReGameDLL', 'FastDL NVMe nelimitat', 'Backup zilnic automat'],
    },
    {
      id: 'plan-cs16-ultimate',
      game: 'cs16',
      tier: 'Ultimate',
      tagline: 'Pentru moduri grele (Zombie Plague, Furien, Surf) cu resurse dedicate',
      monthlyEur: 24,
      yearlyEur: 230,
      ramGb: 8,
      cpuCores: '4 vCPU Ryzen 9',
      storageGb: 80,
      maxSlots: 32,
      ddosProtection: 'Protecție dedicată + filtrare pachete',
      backupsIncluded: 14,
      features: ['CPU prioritar fără throttling', 'Bază de date MySQL inclusă', 'Asistență instalare pluginuri', 'Snapshot la cerere'],
    },
    {
      id: 'plan-ts3-starter',
      game: 'ts3',
      tier: 'Starter',
      tagline: 'Pentru clanuri și echipe competitive de CS',
      monthlyEur: 4,
      yearlyEur: 38,
      ramGb: 1,
      cpuCores: '1 vCPU',
      storageGb: 5,
      maxSlots: 32,
      ddosProtection: 'Protecție UDP anti-flood',
      backupsIncluded: 2,
      features: ['Port 9987 UDP + 10011 ServerQuery', 'Codec Opus Music & Voice', 'Transfer fișiere 30033 TCP'],
    },
    {
      id: 'plan-ts3-pro',
      game: 'ts3',
      tier: 'Pro',
      tagline: 'Pentru comunități cu multiple servere și canale permanente',
      monthlyEur: 9,
      yearlyEur: 86,
      ramGb: 2,
      cpuCores: '2 vCPU',
      storageGb: 15,
      maxSlots: 128,
      ddosProtection: 'Protecție avansată anti-DDoS',
      backupsIncluded: 7,
      highlighted: true,
      features: ['Până la 128 clienți simultan', 'Iconițe și avatare personalizate', 'Snapshot bază de date la un click', 'Latență sub 15ms din România'],
    },
    {
      id: 'plan-ts3-ultimate',
      game: 'ts3',
      tier: 'Ultimate',
      tagline: 'Capacitate mare pentru hub-uri și turnee naționale',
      monthlyEur: 15,
      yearlyEur: 144,
      ramGb: 4,
      cpuCores: '2 vCPU dedicat',
      storageGb: 30,
      maxSlots: 512,
      ddosProtection: 'Game Shield Enterprise',
      backupsIncluded: 14,
      features: ['Până la 512 sloturi voce', 'SLA 99.95% garantat', 'ServerQuery complet', 'Migrare fără downtime între noduri'],
    },
  ];

  const coupons: Coupon[] = [
    { code: 'CSRO20', discountPct: 20, active: true, description: 'Reducere 20% pentru membrii comunității CS Romania' },
    { code: 'REHLDS15', discountPct: 15, active: true, description: '15% reducere pentru servere noi CS 1.6' },
    { code: 'IARNA10', discountPct: 10, active: true, description: 'Promoție sezon 10%' },
  ];

  const orders: HostingOrder[] = [
    { id: 'ORD-8821', customerUsername: 'vlad_awp', serverName: 'CLAN-VLAD.CSRO', game: 'cs16', planName: 'CS 1.6 Pro', amountEur: 14, status: 'paid', createdAt: ago(12), couponUsed: 'CSRO20' },
    { id: 'ORD-8820', customerUsername: 'vlad_awp', serverName: 'TS3 Clan Vlad', game: 'ts3', planName: 'TeamSpeak 3 Pro', amountEur: 9, status: 'paid', createdAt: ago(38) },
    { id: 'ORD-8819', customerUsername: members[8].username, serverName: 'PUBLIC.CLUJ.RO', game: 'cs16', planName: 'CS 1.6 Ultimate', amountEur: 24, status: 'pending', createdAt: ago(52) },
    { id: 'ORD-8818', customerUsername: members[14].username, serverName: 'TS3 Team Alpha', game: 'ts3', planName: 'TeamSpeak 3 Starter', amountEur: 4, status: 'refunded', createdAt: ago(95) },
    { id: 'ORD-8817', customerUsername: members[21].username, serverName: 'SURF.RO #9', game: 'cs16', planName: 'CS 1.6 Starter', amountEur: 8, status: 'failed', createdAt: ago(120) },
    { id: 'ORD-8816', customerUsername: 'admin_mihai', serverName: 'TS3 Turneu România', game: 'ts3', planName: 'TeamSpeak 3 Ultimate', amountEur: 144, status: 'paid', createdAt: ago(200) },
  ];

  /* ------------------------------------------------------------------------ */
  /* 6. Forum: 8 Categories, 24 Forums, 300 Threads + Posts                   */
  /* ------------------------------------------------------------------------ */
  const categorySpecs: Array<{ name: string; desc: string; forums: Array<{ name: string; desc: string; icon: string; color: string }> }> = [
    {
      name: 'Anunțuri',
      desc: 'Informații oficiale, actualizări ale portalului și regulamente.',
      forums: [
        { name: 'Anunțuri oficiale CS Romania', desc: 'Noutăți importante despre platformă, servere oficiale și mentenanță.', icon: 'Megaphone', color: '#f59e0b' },
        { name: 'Regulament și ghid comunitate', desc: 'Regulile forumului, politicilor de moderare și verificare servere.', icon: 'ShieldCheck', color: '#10b981' },
        { name: 'Sugestii și feedback', desc: 'Propuneri pentru funcționalități noi și îmbunătățiri.', icon: 'Lightbulb', color: '#3b82f6' },
      ],
    },
    {
      name: 'Discuții generale',
      desc: 'Tot ce ține de Counter-Strike 1.6, CS2 și scena românească.',
      forums: [
        { name: 'Counter-Strike 1.6', desc: 'Discuții despre jocul clasic, nostalgie, demo-uri și setări.', icon: 'Crosshair', color: '#f59e0b' },
        { name: 'Counter-Strike 2', desc: 'Premier, update-uri Valve, strategii și optimizări FPS.', icon: 'Flame', color: '#ef4444' },
        { name: 'Prezentări membri', desc: 'Salută comunitatea și spune-ne pe ce servere joci.', icon: 'Users', color: '#8b5cf6' },
      ],
    },
    {
      name: 'Servere și tehnic',
      desc: 'Suport tehnic pentru administratori de servere CS și TeamSpeak 3.',
      forums: [
        { name: 'Administrare HLDS & ReHLDS', desc: 'Optimizare tickrate, securitate anti-exploit și configurare server.cfg.', icon: 'Server', color: '#06b6d4' },
        { name: 'Suport TeamSpeak 3', desc: 'Permisiuni, grupuri, ServerQuery și structură canale.', icon: 'Headphones', color: '#6366f1' },
        { name: 'Reclamații și cereri unban', desc: 'Contestații pentru serverele oficiale monitorizate de staff.', icon: 'Scale', color: '#f97316' },
      ],
    },
    {
      name: 'Mapping și modding (AMX Mod X, ReHLDS, ReAPI)',
      desc: 'Dezvoltare pluginuri Pawn, resurse ReAPI și hărți create în România.',
      forums: [
        { name: 'Pluginuri AMX Mod X', desc: 'Cod sursă .sma, compilare și cereri de modificare pluginuri.', icon: 'Code2', color: '#14b8a6' },
        { name: 'ReHLDS, ReGameDLL și ReAPI', desc: 'Module moderne, hook-uri performante și migrări din Fakemeta.', icon: 'Cpu', color: '#f59e0b' },
        { name: 'Hărți și resurse Valve Hammer', desc: 'Proiecte de hărți .bsp, texturi WAD și optimizare r_speeds.', icon: 'Map', color: '#ec4899' },
      ],
    },
    {
      name: 'Tutoriale',
      desc: 'Ghiduri pas cu pas scrise și verificate de membrii comunității.',
      forums: [
        { name: 'Ghiduri configurare client', desc: 'Setări rate, crosshair, bind-uri și rezoluții competitive.', icon: 'BookOpen', color: '#22c55e' },
        { name: 'Tutoriale Linux și găzduire', desc: 'Instalare SteamCMD, scripturi auto-restart și FastDL Nginx.', icon: 'Terminal', color: '#0ea5e9' },
        { name: 'Strategii și tactică 5v5', desc: 'Smoke-uri, flash-uri și poziționare pe hărțile de turneu.', icon: 'Target', color: '#eab308' },
      ],
    },
    {
      name: 'Clanuri și recrutare',
      desc: 'Formează o echipă sau găsește jucători pentru mixuri și ligi.',
      forums: [
        { name: 'Caut echipă / Jucător liber', desc: 'Postează profilul tău, rolul preferat și intervalul orar.', icon: 'UserPlus', color: '#3b82f6' },
        { name: 'Recrutare clanuri CS 1.6 & CS2', desc: 'Prezentări oficiale ale clanurilor active din România.', icon: 'Swords', color: '#ef4444' },
        { name: 'Provocări Mix & PCW', desc: 'Organizează meciuri amicale 5v5 seara.', icon: 'Calendar', color: '#a855f7' },
      ],
    },
    {
      name: 'Turnee',
      desc: 'Competiții organizate de CS Romania, rezultate și înscrieri.',
      forums: [
        { name: 'Cupa de Iarnă CS Romania', desc: 'Înscrieri, program meciuri și comentarii live din bracket.', icon: 'Trophy', color: '#f59e0b' },
        { name: 'Turnee comunitare 1v1 & 2v2', desc: 'Cupe rapide de weekend pe aim_map și awp_india.', icon: 'Award', color: '#10b981' },
        { name: 'Arhivă rezultate și demo-uri', desc: 'HLTV demos și clasamente din sezoanele anterioare.', icon: 'Archive', color: '#64748b' },
      ],
    },
    {
      name: 'Off-topic',
      desc: 'Discuții relaxate în afara hărților de Counter-Strike.',
      forums: [
        { name: 'Hardware și periferice gaming', desc: 'Mouse-uri, monitoare 240Hz, căști și configurații PC.', icon: 'Monitor', color: '#06b6d4' },
        { name: 'Alte jocuri și esports', desc: 'Discuții despre alte titluri competitive și turnee internaționale.', icon: 'Gamepad2', color: '#8b5cf6' },
        { name: 'Cafenea și discuții libere', desc: 'Muzică, filme, meme-uri și conversații zilnice.', icon: 'Coffee', color: '#f97316' },
      ],
    },
  ];

  const categories: ForumCategory[] = categorySpecs.map((c, idx) => ({
    id: `cat-${idx + 1}`,
    name: c.name,
    description: c.desc,
    order: idx,
  }));

  const forums: Forum[] = [];
  categorySpecs.forEach((cat, cIdx) => {
    cat.forums.forEach((f, fIdx) => {
      forums.push({
        id: `forum-${cIdx * 3 + fIdx + 1}`,
        categoryId: `cat-${cIdx + 1}`,
        name: f.name,
        description: f.desc,
        icon: f.icon,
        color: f.color,
        order: fIdx,
        prefixes: ['Întrebare', 'Ghid', 'Rezolvat', 'Important'],
        passwordProtected: false,
        threadCount: 0,
        postCount: 0,
        permissions: structuredClone(DEFAULT_FORUM_PERMISSIONS),
      });
    });
  });

  const sampleThreadTitles = [
    'Cum configurăm ReHLDS + ReAPI pentru 1000 FPS stabil fără choke?',
    'Ghid complet setări cl_updaterate și ex_interp în 2026',
    'Problemă FastDL pe Nginx — fișierele .bsp se descarcă lent',
    'Plugin AMX Mod X: sistem VIP echilibrat fără avantaje exagerate',
    'Recrutăm 2 jucători serioși pentru Cupa de Iarnă 5v5 (rol IGL / Entry)',
    'Comparație ping București vs Frankfurt pe serverele CS2 Premier',
    'Hartă nouă comunitară: de_bucuresti_b2 — aștept feedback pe r_speeds',
    'Cum securizăm ServerQuery TeamSpeak 3 împotriva flood-ului?',
    'Ce mouse și mousepad folosiți pentru sensibilitate mică în CS 1.6?',
    'Rezolvat: crash aleatoriu la schimbarea hărții din cauza ReGameDLL',
    'Propunere: turneu lunar de AWP India 1v1 cu premii găzduire',
    'Analiză demo — poziționare pe B site de_inferno în runde eco',
    'Configurare automată backup pentru servere CS 1.6 cu cron',
    'Caut server Public Clasic fără skinuri și fără parasută',
    'Update regulament verificare servere comunitate (cod CSRO-XXXX)',
  ];

  const sampleBodies = [
    'Salutare tuturor! Am testat ultimele versiuni de **ReHLDS 3.13** și **ReAPI 5.24** pe nodul din București.\n\nAm observat o scădere clară a variației de frame-time atunci când folosim:\n```cfg\nsys_ticrate 1000\nsv_maxrate 100000\nsv_minrate 25000\n```\nVoi ce valori folosiți în `server.cfg` pentru 32/32 jucători?',
    'După câteva seri de teste pe `de_dust2` și `de_inferno`, am compilat lista de pluginuri care chiar merită păstrate pe un server clasic curat:\n\n- **High Ping Kicker** configurat la 130ms\n- **Mapchooser** cu nominalizare și RTV\n- **ReChecker** pentru protecție de bază\n\nOrice sugestie din experiența voastră este binevenită.',
    'Ne pregătim pentru etapa de sferturi din **Cupa de Iarnă CS Romania**. Căutăm o echipă disponibilă pentru două hărți de antrenament diseară la 20:30, ora României (`Europe/Bucharest`).\n\nAvem server de mix dedicat în Cluj-Napoca cu latență sub 18ms.',
    'Am rezolvat eroarea de compilare în AMX Mod X 1.9 înlocuind apelurile vechi `fakemeta` cu hook-urile native din **ReAPI** (`RG_CBasePlayer_Spawn`). Consumul CPU pe nod a scăzut cu aproape 18% în orele de vârf.',
  ];

  const threads: ForumThread[] = [];
  const posts: ForumPost[] = [];
  const prefixes: ThreadPrefix[] = [null, 'Întrebare', 'Ghid', 'Rezolvat', 'Important'];

  const TOTAL_THREADS = 300;
  for (let i = 0; i < TOTAL_THREADS; i++) {
    const forum = forums[i % forums.length];
    const author = members[(i * 3 + int(rng, 0, 20)) % members.length];
    const createdHoursAgo = int(rng, 1, 1400);
    const replyCount = i < 24 ? int(rng, 4, 14) : int(rng, 0, 8);
    const prefix = i % 5 === 0 ? 'Rezolvat' : i % 7 === 0 ? 'Ghid' : i % 4 === 0 ? 'Întrebare' : i < 3 ? 'Important' : pick(rng, prefixes);
    const titleBase = sampleThreadTitles[i % sampleThreadTitles.length];
    const title = i < sampleThreadTitles.length ? titleBase : `${titleBase} (#${i + 1})`;
    const threadId = `thr-${i + 1}`;
    const lastReplier = members[(i * 5 + 1) % members.length];
    const lastReplyHoursAgo = Math.max(0.1, createdHoursAgo - rng() * Math.min(createdHoursAgo, 24));

    const thread: ForumThread = {
      id: threadId,
      forumId: forum.id,
      title,
      prefix,
      tags: i % 2 === 0 ? ['rehlds', 'cs16', 'config'] : ['turneu', 'comunitate'],
      authorId: author.id,
      authorUsername: author.username,
      createdAt: ago(createdHoursAgo),
      lastReplyAt: ago(lastReplyHoursAgo),
      lastReplyBy: replyCount > 0 ? lastReplier.username : author.username,
      viewCount: int(rng, 35, 2850),
      replyCount,
      pinned: i < 4 || (i % 24 === 0 && i < 60),
      locked: i === 2 || i === 19,
      solved: prefix === 'Rezolvat',
      hot: replyCount >= 9,
      subscriberIds: i < 10 ? ['mem-1', 'mem-3'] : [],
      poll:
        i === 0 || i === 3
          ? {
              question: i === 0 ? 'Ce hartă preferi pentru runda de deschidere din Cupa de Iarnă?' : 'Ce versiune AMX Mod X folosești în producție?',
              multipleChoice: false,
              options:
                i === 0
                  ? [
                      { id: 'opt-1', label: 'de_dust2', voterIds: ['mem-1', 'mem-3', 'mem-5', 'mem-8', 'mem-11'] },
                      { id: 'opt-2', label: 'de_inferno', voterIds: ['mem-2', 'mem-4', 'mem-6', 'mem-9', 'mem-12', 'mem-14'] },
                      { id: 'opt-3', label: 'de_nuke', voterIds: ['mem-7', 'mem-10'] },
                      { id: 'opt-4', label: 'de_tuscan', voterIds: ['mem-13', 'mem-15', 'mem-16'] },
                    ]
                  : [
                      { id: 'opt-a', label: 'AMX Mod X 1.9 + ReAPI', voterIds: ['mem-1', 'mem-2', 'mem-3', 'mem-6'] },
                      { id: 'opt-b', label: 'AMX Mod X 1.10 dev', voterIds: ['mem-4', 'mem-5'] },
                      { id: 'opt-c', label: 'Fără mod (Classic)', voterIds: ['mem-7'] },
                    ],
            }
          : undefined,
    };

    threads.push(thread);
    forum.threadCount += 1;
    forum.postCount += 1 + replyCount;

    // Seed full posts for first 40 threads + OP for all 300 threads so any thread opens cleanly
    const opPostId = `post-${threadId}-op`;
    posts.push({
      id: opPostId,
      threadId,
      authorId: author.id,
      authorUsername: author.username,
      content: sampleBodies[i % sampleBodies.length],
      createdAt: thread.createdAt,
      editHistory:
        i === 0
          ? [
              {
                editedAt: ago(createdHoursAgo - 0.5),
                editedBy: author.username,
                previousContent: 'Salutare! Testăm ReHLDS 3.13 pe nodul București, revin cu valorile exacte.',
              },
            ]
          : [],
      reactions: {
        '👍': i < 15 ? ['mem-1', 'mem-2', 'mem-3'] : ['mem-2'],
        '❤️': i < 8 ? ['mem-3'] : [],
        '😂': [],
        '😮': i % 4 === 0 ? ['mem-4'] : [],
      },
      attachments: i % 6 === 0 ? [{ id: `att-${i}`, name: 'server_cfg_sample.cfg', sizeKb: 4 }] : undefined,
    });

    const numSeededReplies = i < 36 ? Math.min(replyCount, 6) : Math.min(replyCount, 2);
    for (let r = 0; r < numSeededReplies; r++) {
      const replier = members[(i + r * 7 + 2) % members.length];
      posts.push({
        id: `post-${threadId}-r${r + 1}`,
        threadId,
        authorId: replier.id,
        authorUsername: replier.username,
        content:
          r % 3 === 0
            ? `Confirm! Pe serverul nostru din București cu \`sys_ticrate 1000\` și ReAPI 5.24 nu mai avem drop-uri nici la 32/32.`
            : r % 3 === 1
              ? `Mulțumesc pentru ghid, foarte clar explicat. Am aplicat setările și ping-ul mediu a scăzut cu ~4ms.`
              : `Recomand și dezactivarea logurilor excesive dacă aveți multe pluginuri active în \`plugins.ini\`.`,
        createdAt: ago(Math.max(0.1, createdHoursAgo - (r + 1) * 1.4)),
        editHistory: [],
        reactions: {
          '👍': r === 0 ? ['mem-1', 'mem-3'] : [],
          '❤️': [],
          '😂': [],
          '😮': [],
        },
      });
    }

    if (!forum.lastPost || new Date(thread.lastReplyAt) > new Date(forum.lastPost.createdAt)) {
      forum.lastPost = {
        threadId: thread.id,
        threadTitle: thread.title,
        authorUsername: thread.lastReplyBy,
        authorAvatarColor: lastReplier.avatarColor,
        createdAt: thread.lastReplyAt,
      };
    }
  }

  /* ------------------------------------------------------------------------ */
  /* 7. Tournaments (8 Teams + Animated Single-Elimination Bracket)           */
  /* ------------------------------------------------------------------------ */
  const teamNames: Array<[string, string]> = [
    ['Dacia Esports', 'DAC'],
    ['Carpați Five', 'CRP'],
    ['București ReHLDS', 'BUC'],
    ['Transilvania Aim', 'TRV'],
    ['Moldova Clutch', 'MLD'],
    ['Dobrogea Force', 'DBG'],
    ['Banat Legends', 'BNT'],
    ['Oltenia Rush', 'OLT'],
  ];

  const teams: TournamentTeam[] = teamNames.map(([name, tag], idx) => ({
    id: `team-${idx + 1}`,
    name,
    tag,
    seed: idx + 1,
    captain: members[idx * 4 + 2].username,
    roster: [
      members[idx * 4 + 2].username,
      members[idx * 4 + 3].username,
      members[idx * 4 + 4].username,
      members[idx * 4 + 5].username,
      members[idx * 4 + 6].username,
    ],
    substitute: members[idx * 4 + 7].username,
    wins: int(rng, 2, 14),
    losses: int(rng, 0, 6),
  }));

  const winterMatches: BracketMatch[] = [
    // Quarterfinals
    { id: 'm-qf-1', round: 1, slot: 0, teamAId: 'team-1', teamBId: 'team-8', scoreA: 16, scoreB: 11, winnerId: 'team-1', scheduledAt: ago(18), map: 'de_dust2' },
    { id: 'm-qf-2', round: 1, slot: 1, teamAId: 'team-4', teamBId: 'team-5', scoreA: 14, scoreB: 16, winnerId: 'team-5', scheduledAt: ago(16), map: 'de_inferno' },
    { id: 'm-qf-3', round: 1, slot: 2, teamAId: 'team-2', teamBId: 'team-7', scoreA: 16, scoreB: 9, winnerId: 'team-2', scheduledAt: ago(14), map: 'de_nuke' },
    { id: 'm-qf-4', round: 1, slot: 3, teamAId: 'team-3', teamBId: 'team-6', scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 3 * 3600_000).toISOString(), map: 'de_tuscan' },
    // Semifinals
    { id: 'm-sf-1', round: 2, slot: 0, teamAId: 'team-1', teamBId: 'team-5', scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 24 * 3600_000).toISOString(), map: 'de_inferno' },
    { id: 'm-sf-2', round: 2, slot: 1, teamAId: 'team-2', teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 26 * 3600_000).toISOString(), map: 'de_train' },
    // Final
    { id: 'm-fin-1', round: 3, slot: 0, teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 48 * 3600_000).toISOString(), map: 'BO3 (de_dust2 / de_inferno / de_nuke)' },
  ];

  const tournaments: Tournament[] = [
    {
      id: 'tour-winter-2026',
      name: 'Cupa de Iarnă CS Romania 2026 (5v5)',
      game: 'cs16',
      status: 'in_progress',
      prizePool: '2.500 RON + 6 luni Găzduire Pro',
      startDate: ago(24),
      format: 'Eliminare directă · 8 echipe · MR15',
      description: 'Competiția fanion de Counter-Strike 1.6 din România, disputată pe serverele oficiale ReHLDS 1000 FPS din București și Cluj-Napoca.',
      teams,
      matches: winterMatches,
    },
    {
      id: 'tour-cs2-open',
      name: 'Liga CS2 România Open — Sezonul 4',
      game: 'cs2',
      status: 'registration',
      prizePool: '4.000 RON + Trofee fizice',
      startDate: new Date(BASE_TIME + 14 * 86400_000).toISOString(),
      format: 'Eliminare directă · 8 echipe · MR12',
      description: 'Înscrieri deschise pentru echipele de 5 jucători + 1 rezervă. Meciurile se joacă în weekend după ora 19:00.',
      teams: teams.slice(0, 6),
      matches: [
        { id: 'm2-qf-1', round: 1, slot: 0, teamAId: 'team-1', teamBId: 'team-2', scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 15 * 86400_000).toISOString(), map: 'de_mirage' },
        { id: 'm2-qf-2', round: 1, slot: 1, teamAId: 'team-3', teamBId: 'team-4', scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 15 * 86400_000).toISOString(), map: 'de_ancient' },
        { id: 'm2-qf-3', round: 1, slot: 2, teamAId: 'team-5', teamBId: 'team-6', scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 16 * 86400_000).toISOString(), map: 'de_anubis' },
        { id: 'm2-qf-4', round: 1, slot: 3, teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 16 * 86400_000).toISOString(), map: 'de_inferno' },
        { id: 'm2-sf-1', round: 2, slot: 0, teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 17 * 86400_000).toISOString(), map: 'BO3' },
        { id: 'm2-sf-2', round: 2, slot: 1, teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 17 * 86400_000).toISOString(), map: 'BO3' },
        { id: 'm2-fin-1', round: 3, slot: 0, teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: new Date(BASE_TIME + 18 * 86400_000).toISOString(), map: 'BO3' },
      ],
    },
  ];

  /* ------------------------------------------------------------------------ */
  /* 8. News, Reports, Incidents, Audit Log (60), Notifications (25), DMs     */
  /* ------------------------------------------------------------------------ */
  const news: NewsArticle[] = [
    {
      id: 'news-1',
      title: 'Cupa de Iarnă CS Romania 2026: sferturile de finală sunt în desfășurare',
      slug: 'cupa-de-iarna-2026-sferturi',
      excerpt: 'Dacia Esports, Moldova Clutch și Carpați Five au obținut calificarea în semifinale după meciuri intense pe Dust2 și Inferno.',
      content: 'Sferturile de finală ale Cupei de Iarnă CS Romania 2026 aduc cele mai bune 8 clanuri din țară pe serverele noastre ReHLDS 1000 FPS. Ultimul sfert se joacă diseară între București ReHLDS și Dobrogea Force.',
      coverUrl: '/images/tournament-stage.jpg',
      authorUsername: 'admin_mihai',
      pinned: true,
      publishedAt: ago(6),
      category: 'Turnee',
    },
    {
      id: 'news-2',
      title: 'Nod nou de găzduire în Cluj-Napoca cu procesoare Ryzen 9 și protecție Game Shield',
      slug: 'nod-nou-cluj-napoca',
      excerpt: 'Am activat RO-CJ-01 cu latență sub 14ms pentru jucătorii din Transilvania și suport complet HLDS + TeamSpeak 3.',
      content: 'Infrastructura CS Romania se extinde cu un nou nod în Cluj-Napoca. Clienții pot migra serverele existente direct din panou sau pot lansa instanțe noi în 30 de secunde.',
      coverUrl: '/images/hosting-datacenter.jpg',
      authorUsername: 'admin_sorin',
      pinned: false,
      publishedAt: ago(42),
      category: 'Infrastructură',
    },
    {
      id: 'news-3',
      title: 'Actualizare sistem de verificare pentru serverele comunității (cod CSRO-XXXX)',
      slug: 'verificare-servere-comunitate',
      excerpt: 'Proprietarii de servere pot confirma automat deținerea serverului în mai puțin de 3 secunde adăugând codul în hostname.',
      content: 'Pentru a păstra directorul de servere curat și relevant, fiecare server comunitar nou primește un cod unic CSRO-XXXX. După confirmare, serverul apare instant în listarea publică.',
      coverUrl: '/images/hero-arena.jpg',
      authorUsername: 'mod_andreea',
      pinned: false,
      publishedAt: ago(96),
      category: 'Comunitate',
    },
  ];

  const reports: ReportItem[] = [
    {
      id: 'rep-1',
      targetType: 'post',
      targetId: posts[3].id,
      targetLabel: `Mesaj în "${threads[1].title}"`,
      threadId: threads[1].id,
      reporterUsername: 'vlad_awp',
      reason: 'Link suspect de boost fals / spam comercial',
      excerpt: 'Intrați pe site-ul meu pentru boost gratuit 32/32 în 5 minute, preț unic promoțional!!!',
      createdAt: ago(1.5),
      status: 'open',
      aiTriage: {
        category: 'spam',
        confidence: 0.94,
        explanation: 'Conține limbaj promoțional repetitiv și promisiuni tipice de spam pentru servicii de boost.',
        offlineMode: true,
      },
    },
    {
      id: 'rep-2',
      targetType: 'post',
      targetId: posts[7].id,
      targetLabel: `Mesaj în "${threads[2].title}"`,
      threadId: threads[2].id,
      reporterUsername: members[12].username,
      reason: 'Insulte la adresa altui membru',
      excerpt: 'Nu ai idee despre ce vorbești, mai bine ștergi jocul că ești slab pe orice hartă.',
      createdAt: ago(3),
      status: 'open',
      aiTriage: {
        category: 'toxicity',
        confidence: 0.88,
        explanation: 'Atac personal direct și ton ostil care încalcă regulamentul de respect reciproc.',
        offlineMode: true,
      },
    },
    {
      id: 'rep-3',
      targetType: 'server',
      targetId: 'srv-comm-5',
      targetLabel: 'AWP.IASI.RO — India & Aim Maps',
      reporterUsername: members[19].username,
      reason: 'Jucători boți afișați ca reali în sloturi',
      excerpt: 'Serverul raportează 24/32 jucători la 4 dimineața dar ping-ul tuturor este identic.',
      createdAt: ago(5),
      status: 'open',
      aiTriage: {
        category: 'off-topic',
        confidence: 0.62,
        explanation: 'Necesită verificare manuală a listei de jucători și a istoricului de conectare.',
        offlineMode: true,
      },
    },
    {
      id: 'rep-4',
      targetType: 'post',
      targetId: posts[12].id,
      targetLabel: `Mesaj în "${threads[4].title}"`,
      threadId: threads[4].id,
      reporterUsername: members[9].username,
      reason: 'Verificare conținut tehnic',
      excerpt: 'Am atașat fișierul plugins.ini actualizat pentru ReAPI 5.24, sper să vă ajute.',
      createdAt: ago(9),
      status: 'open',
      aiTriage: {
        category: 'safe',
        confidence: 0.96,
        explanation: 'Mesaj constructiv, tehnic și relevant pentru subiectul discuției.',
        offlineMode: true,
      },
    },
  ];

  const incidents: ServerIncident[] = [
    {
      id: 'inc-1',
      serverId: 'srv-staff-18',
      serverName: 'CSRO #18 — CS 1.6 Deathrun Classic',
      title: 'Întrerupere temporară proces HLDS după actualizare modul',
      severity: 'major',
      status: 'investigating',
      createdAt: ago(2),
      updates: [
        { at: ago(2), message: 'Monitorizarea a detectat 3 eșecuri consecutive de interogare UDP.' },
        { at: ago(1.2), message: 'Echipa tehnică analizează crash dump-ul ReGameDLL.' },
      ],
    },
    {
      id: 'inc-2',
      serverId: 'node-fra-01',
      serverName: 'DE-FRA-01 (Equinix)',
      title: 'Mentenanță programată kernel și filtrare anti-DDoS',
      severity: 'minor',
      status: 'open',
      createdAt: ago(4),
      updates: [{ at: ago(4), message: 'Fereastră de mentenanță planificată în nodul Frankfurt.' }],
    },
    {
      id: 'inc-3',
      serverId: 'srv-staff-4',
      serverName: 'CSRO #4 — Surf Ski 2 + Timer RO',
      title: 'Latență crescută pe ruta externă București',
      severity: 'minor',
      status: 'resolved',
      createdAt: ago(28),
      resolvedAt: ago(26.5),
      updates: [
        { at: ago(28), message: 'Am observat variații de ping +25ms.' },
        { at: ago(26.5), message: 'Rutarea BGP a fost stabilizată. Serverul a revenit la parametrii normali.' },
      ],
    },
  ];

  const alertRules: AlertRule[] = [
    { id: 'rule-1', serverId: 'srv-staff-1', condition: 'offline', thresholdMinutes: 2, enabled: true },
    { id: 'rule-2', serverId: 'srv-staff-2', condition: 'zero_players', thresholdMinutes: 30, enabled: true },
    { id: 'rule-3', serverId: 'srv-staff-4', condition: 'high_ping', thresholdMinutes: 5, thresholdValue: 95, enabled: true },
  ];

  const auditActions: Array<{ action: string; type: AuditEntry['actionType']; target: string }> = [
    { action: 'Aprobat server comunitar', type: 'server', target: 'ARENA.DACIA.RO' },
    { action: 'Avertisment emis membru', type: 'moderation', target: 'kobra_ro12' },
    { action: 'Modificat permisiuni forum', type: 'forum', target: 'Pluginuri AMX Mod X' },
    { action: 'Avansat scor meci turneu', type: 'tournament', target: 'Dacia Esports 16–11 Oltenia Rush' },
    { action: 'Actualizat plan găzduire', type: 'hosting', target: 'CS 1.6 Pro' },
    { action: 'Închis raport moderare', type: 'moderation', target: 'Raport #rep-09' },
    { action: 'Rezolvat incident server', type: 'server', target: 'CSRO #4 — Surf Ski 2' },
    { action: 'Publicat articol știri', type: 'settings', target: 'Nod nou Cluj-Napoca' },
  ];

  const staffNames = ['admin_mihai', 'admin_sorin', 'mod_andreea', 'mod_radu', 'mod_cosmin'];
  const auditLog: AuditEntry[] = Array.from({ length: 60 }, (_, idx) => {
    const spec = auditActions[idx % auditActions.length];
    return {
      id: `aud-${idx + 1}`,
      timestamp: ago(idx * 2.5 + 0.3),
      staffUsername: staffNames[idx % staffNames.length],
      action: spec.action,
      actionType: spec.type,
      target: spec.target,
      mockIp: `203.0.113.${210 + (idx % 30)}`,
    };
  });

  const notifTemplates: Array<Omit<NotificationItem, 'id' | 'createdAt' | 'read'>> = [
    { type: 'server_alert', title: 'Serverul CSRO #4 — Surf Ski 2 a revenit online', body: 'Latența s-a stabilizat la 14ms după actualizarea rutei.', href: '/servere/srv-staff-4' },
    { type: 'reply', title: 'Răspuns nou în subiectul tău', body: 'mod_andreea a răspuns la "Cum configurăm ReHLDS + ReAPI pentru 1000 FPS?"', href: '/forum/subiect/thr-1' },
    { type: 'mention', title: 'Ai fost menționat pe forum', body: 'admin_sorin te-a menționat în secțiunea ReHLDS și ReAPI.', href: '/forum/subiect/thr-2' },
    { type: 'reaction', title: 'Reacție nouă la postarea ta', body: '3 membri au reacționat cu 👍 la ghidul tău de configurare.', href: '/forum/subiect/thr-1' },
    { type: 'moderation', title: 'Raport soluționat', body: 'Echipa de moderare a procesat raportul trimis de tine.', href: '/forum' },
  ];

  const notifications: NotificationItem[] = Array.from({ length: 25 }, (_, idx) => {
    const tpl = notifTemplates[idx % notifTemplates.length];
    return {
      id: `notif-${idx + 1}`,
      ...tpl,
      createdAt: ago(idx * 3 + 0.2),
      read: idx >= 6,
    };
  });

  const conversations: MessageConversation[] = [
    {
      id: 'conv-1',
      participantUsername: 'mod_andreea',
      participantAvatarColor: '#0284c7',
      participantOnline: true,
      unreadCount: 1,
      messages: [
        { id: 'dm-1', senderUsername: 'mod_andreea', text: 'Salut! Am verificat serverul tău comunitar, arată super curat configurat.', createdAt: ago(2.5) },
        { id: 'dm-2', senderUsername: 'vlad_awp', text: 'Mersi mult! Am pus și ReAPI 5.24 pe el aseară.', createdAt: ago(2.2) },
        { id: 'dm-3', senderUsername: 'mod_andreea', text: 'Super, ne auzim pe TS3 diseară la meciul din Cupa de Iarnă!', createdAt: ago(0.4) },
      ],
    },
    {
      id: 'conv-2',
      participantUsername: 'admin_sorin',
      participantAvatarColor: '#7c3aed',
      participantOnline: true,
      unreadCount: 0,
      messages: [
        { id: 'dm-4', senderUsername: 'admin_sorin', text: 'Nodul din Cluj-Napoca e gata dacă vrei să testezi ping-ul pe serverul de mix.', createdAt: ago(8) },
        { id: 'dm-5', senderUsername: 'vlad_awp', text: 'Am 13ms constant de pe fibră, merge impecabil.', createdAt: ago(7.5) },
      ],
    },
    {
      id: 'conv-3',
      participantUsername: members[7].username,
      participantAvatarColor: '#059669',
      participantOnline: false,
      unreadCount: 0,
      messages: [
        { id: 'dm-6', senderUsername: members[7].username, text: 'Mai aveți loc pentru un jucător în echipa de 5v5 weekendul ăsta?', createdAt: ago(26) },
      ],
    },
  ];

  const killFeed: KillFeedEvent[] = Array.from({ length: 12 }, (_, idx) => ({
    id: `kf-${idx + 1}`,
    serverName: servers[idx % 8].name.split('—')[0].trim(),
    killer: members[(idx * 3 + 2) % 40].username,
    victim: members[(idx * 5 + 9) % 40].username,
    weapon: WEAPONS[idx % WEAPONS.length],
    headshot: idx % 3 !== 0,
    at: ago(idx * 0.02),
  }));

  const settings: SiteSettings = {
    siteName: 'CS Romania',
    maintenanceMode: false,
    maintenanceMessage: 'Efectuăm actualizări programate pe nodurile de monitorizare. Revenim în câteva minute.',
    registrationsOpen: true,
    defaultTheme: 'tactical-dark',
    forumRules:
      '1. Respectă toți membrii comunității.\n2. Nu publica scripturi interzise, cheat-uri sau linkuri de phishing.\n3. Serverele adăugate în director trebuie verificate prin codul CSRO-XXXX.\n4. Datele private (IP, email, SteamID) nu se publică pe forum.',
    seoTitle: 'CS Romania — Comunitatea Counter-Strike din România | csromania.online',
    seoDescription: 'Servere CS 1.6, CS2 și TeamSpeak 3 din România, forum comunitar, găzduire ReHLDS și turnee 5v5.',
    defaultCs16Maps: ['de_dust2', 'de_inferno', 'de_nuke', 'de_train', 'cs_office', 'aim_map'],
    defaultTs3MaxClients: 64,
    blockedAddresses: ['198.51.100.250:27015'],
    featureFlags: {
      aiAssistant: true,
      tournaments: true,
      hosting: true,
      communityServers: true,
    },
  };

  return {
    members,
    categories,
    forums,
    threads,
    posts,
    servers,
    hostedServers,
    nodes,
    plans,
    coupons,
    orders,
    tournaments,
    news,
    reports,
    incidents,
    alertRules,
    auditLog,
    notifications,
    conversations,
    killFeed,
    settings,
  };
}
