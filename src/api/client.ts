import { generateSeedData, type SeedDatabase } from '@/src/data/seed';
import {
  advanceBracketMatch,
  applyServerAddressEdit,
  computeBanEndDate,
  executeCs16RconCommand,
  executeTs3ServerQuery,
  findDuplicateServer,
  generateVerificationCode,
  shouldHideServerByReports,
  validateServerAddress,
  verifyServerHostname,
  type BanDurationPreset,
} from '@/src/lib/domain-rules';
import type {
  AlertRule,
  AuditEntry,
  Forum,
  ForumCategory,
  ForumPermissionSet,
  ForumPost,
  ForumThread,
  GameType,
  HostedBackup,
  HostedServer,
  HostingNode,
  HostingOrder,
  HostingPlan,
  Member,
  MessageConversation,
  NewsArticle,
  NotificationItem,
  ReportItem,
  Role,
  ServerEntry,
  ServerIncident,
  ServerRegion,
  SiteSettings,
  ThreadPrefix,
  Tournament,
  TournamentTeam,
} from '@/src/types/domain';

let _db: SeedDatabase | null = null;
let _lastSyncedHydrateAt = 0;

export function getMockDb(): SeedDatabase {
  if (!_db) {
    _db = generateSeedData();
  }
  return _db;
}

async function hydrateSyncedThreads(): Promise<void> {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - _lastSyncedHydrateAt < 20_000) return;
  _lastSyncedHydrateAt = now;

  try {
    const res = await fetch('/api/forum/synced', { cache: 'no-store' });
    if (!res.ok) return;
    const data = (await res.json()) as {
      threads?: ForumThread[];
      posts?: ForumPost[];
    };
    const db = getMockDb();
    const existingThreadIds = new Set(db.threads.map((t) => t.id));
    const existingPostIds = new Set(db.posts.map((p) => p.id));

    for (const post of data.posts ?? []) {
      if (!existingPostIds.has(post.id)) {
        db.posts.push(post);
        existingPostIds.add(post.id);
      }
    }

    for (const thr of data.threads ?? []) {
      if (!existingThreadIds.has(thr.id)) {
        db.threads.unshift(thr);
        existingThreadIds.add(thr.id);
        const forum = db.forums.find((f) => f.id === thr.forumId);
        if (forum) {
          forum.threadCount += 1;
          forum.postCount += 1;
          const prevTs = forum.lastPost ? new Date(forum.lastPost.createdAt).getTime() : 0;
          const nextTs = new Date(thr.lastReplyAt || thr.createdAt).getTime();
          if (nextTs >= prevTs) {
            forum.lastPost = {
              threadId: thr.id,
              threadTitle: thr.title,
              authorUsername: thr.authorUsername,
              authorAvatarColor: '#ff5722',
              createdAt: thr.lastReplyAt || thr.createdAt,
            };
          }
        }
      }
    }
  } catch {
    // Non-blocking fallback when offline
  }
}

export function resetMockDb(): SeedDatabase {
  _db = generateSeedData();
  return _db;
}

function delay(minMs = 200, maxMs = 520): Promise<void> {
  const ms = Math.floor(minMs + Math.random() * (maxMs - minMs));
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function recordAudit(
  staffUsername: string,
  action: string,
  actionType: AuditEntry['actionType'],
  target: string
) {
  const db = getMockDb();
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    timestamp: new Date().toISOString(),
    staffUsername,
    action,
    actionType,
    target,
    mockIp: '203.0.113.210',
  });
}

/* -------------------------------------------------------------------------- */
/* Public Queries                                                             */
/* -------------------------------------------------------------------------- */

export async function fetchOverviewData() {
  await Promise.all([delay(120, 240), hydrateSyncedThreads()]);
  const db = getMockDb();
  const visibleServers = db.servers.filter(
    (s) => s.verificationStatus === 'verified' && !s.hiddenByReports
  );
  const onlinePlayers = visibleServers.reduce((sum, s) => sum + (s.status === 'online' ? s.playersOnline : 0), 0);
  const topServers = [...visibleServers]
    .filter((s) => s.status === 'online')
    .sort((a, b) => b.playersOnline - a.playersOnline)
    .slice(0, 6);
  const latestThreads = [...db.threads]
    .sort((a, b) => new Date(b.lastReplyAt).getTime() - new Date(a.lastReplyAt).getTime())
    .slice(0, 6);
  const onlineMembers = db.members.filter((m) => m.isOnline).slice(0, 18);

  return {
    stats: {
      playersOnline: onlinePlayers,
      totalMembers: db.members.length,
      threadsToday: 18 + (db.threads.length - 300),
      avgUptime: 99.94,
    },
    topServers,
    latestThreads,
    news: db.news,
    nextTournament: db.tournaments[0],
    onlineMembers,
    killFeed: db.killFeed.slice(0, 14),
    settings: db.settings,
  };
}

export async function fetchServers(includeAllForStaff = false): Promise<ServerEntry[]> {
  await delay(200, 420);
  const db = getMockDb();
  if (includeAllForStaff) {
    return [...db.servers];
  }
  return db.servers.filter(
    (s) => s.verificationStatus === 'verified' && !s.hiddenByReports
  );
}

export async function fetchServerById(id: string): Promise<ServerEntry | null> {
  await delay(200, 380);
  const db = getMockDb();
  return (
    db.servers.find((s) => s.id === id) ??
    db.hostedServers.find((s) => s.id === id) ??
    null
  );
}

export async function fetchCommunityServersByOwner(ownerId: string): Promise<ServerEntry[]> {
  await delay(200, 360);
  const db = getMockDb();
  return db.servers.filter((s) => s.source === 'community' && s.ownerId === ownerId);
}

export async function upvoteCommunityServer(serverId: string): Promise<ServerEntry> {
  await delay(200, 350);
  const db = getMockDb();
  const srv = db.servers.find((s) => s.id === serverId);
  if (!srv) throw new Error('Serverul nu a fost găsit.');
  srv.votes += 1;
  return { ...srv };
}

export async function submitCommunityServer(input: {
  ip: string;
  port: number;
  game: GameType;
  region: ServerRegion;
  name: string;
  description: string;
  tags: string[];
  contactEmail: string;
  ownerId: string;
  ownerUsername: string;
}): Promise<ServerEntry> {
  await delay(300, 550);
  const db = getMockDb();
  const validation = validateServerAddress(input.ip, input.port, db.settings.blockedAddresses);
  if (!validation.valid) {
    throw new Error(validation.error);
  }
  const dup = findDuplicateServer(db.servers, input.ip, input.port);
  if (dup) {
    const err = new Error(`Adresa ${input.ip}:${input.port} este deja listată (${dup.name}).`) as Error & { duplicateId?: string };
    err.duplicateId = dup.id;
    throw err;
  }

  const code = generateVerificationCode();
  const newServer: ServerEntry = {
    id: `srv-comm-${Date.now()}`,
    name: input.name.trim(),
    ip: input.ip.trim(),
    port: input.port,
    game: input.game,
    mode: input.game === 'ts3' ? 'Voce TeamSpeak 3' : 'Public Comunitate',
    region: input.region,
    source: 'community',
    status: 'online',
    verificationStatus: 'under_review',
    verificationCode: code,
    hostnamePreview: input.name.trim(),
    ownerId: input.ownerId,
    ownerUsername: input.ownerUsername,
    contactEmail: input.contactEmail,
    description: input.description.trim(),
    currentMap: input.game === 'ts3' ? 'ts3_voice' : input.game === 'cs2' ? 'de_mirage' : 'de_dust2',
    mapPool: input.game === 'cs2' ? ['de_mirage', 'de_inferno', 'de_nuke'] : ['de_dust2', 'de_inferno', 'de_nuke'],
    playersOnline: 0,
    maxPlayers: input.game === 'ts3' ? 64 : 32,
    ping: 18,
    tags: input.tags.length > 0 ? input.tags : ['public'],
    votes: 1,
    reportCount: 0,
    hiddenByReports: false,
    consecutiveFailures: 0,
    offlineSince: null,
    uptime90d: Array.from({ length: 90 }, () => 'up'),
    players24h: Array.from({ length: 24 }, (_, h) => ({ hour: `${String(h).padStart(2, '0')}:00`, players: Math.floor(Math.random() * 14) })),
    heatmap7d: Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 30)),
    latencyHistory: Array.from({ length: 16 }, () => 18),
    mapHistory: [],
    playerList: [],
    logs: [{ id: `l-${Date.now()}`, at: new Date().toISOString(), level: 'info', message: `Server înregistrat. Cod verificare: ${code}` }],
    createdAt: new Date().toISOString(),
  };

  db.servers.unshift(newServer);
  return { ...newServer };
}

export async function verifyCommunityServerNow(serverId: string, simulatedHostname: string) {
  // Simulated 2-2.5s check per spec
  await delay(2000, 2400);
  const db = getMockDb();
  const srv = db.servers.find((s) => s.id === serverId);
  if (!srv || !srv.verificationCode) {
    throw new Error('Serverul sau codul de verificare nu a fost găsit.');
  }
  srv.hostnamePreview = simulatedHostname;
  const result = verifyServerHostname(simulatedHostname, srv.verificationCode);
  srv.verificationStatus = result.nextStatus;
  if (result.verified) {
    srv.playersOnline = 12;
  }
  return { ...result, server: { ...srv } };
}

export async function updateCommunityServer(
  serverId: string,
  patch: { name: string; description: string; ip: string; port: number; tags: string[] }
) {
  await delay(250, 450);
  const db = getMockDb();
  const srv = db.servers.find((s) => s.id === serverId);
  if (!srv) throw new Error('Serverul nu a fost găsit.');

  const validation = validateServerAddress(patch.ip, patch.port, db.settings.blockedAddresses);
  if (!validation.valid) throw new Error(validation.error);

  const dup = findDuplicateServer(db.servers, patch.ip, patch.port, serverId);
  if (dup) throw new Error(`Adresa ${patch.ip}:${patch.port} există deja (${dup.name}).`);

  const editState = applyServerAddressEdit(srv, patch.ip, patch.port);
  srv.name = patch.name;
  srv.description = patch.description;
  srv.ip = patch.ip;
  srv.port = patch.port;
  srv.tags = patch.tags;
  srv.verificationStatus = editState.verificationStatus;
  srv.verificationCode = editState.verificationCode;

  return { server: { ...srv }, requiresReverification: editState.requiresReverification };
}

export async function deleteCommunityServer(serverId: string) {
  await delay(200, 350);
  const db = getMockDb();
  db.servers = db.servers.filter((s) => s.id !== serverId);
  return { ok: true };
}

export async function reportTarget(input: {
  targetType: 'post' | 'server' | 'member';
  targetId: string;
  targetLabel: string;
  threadId?: string;
  reporterUsername: string;
  reason: string;
  excerpt: string;
}) {
  await delay(240, 420);
  const db = getMockDb();
  const report: ReportItem = {
    id: `rep-${Date.now()}`,
    ...input,
    createdAt: new Date().toISOString(),
    status: 'open',
  };
  db.reports.unshift(report);

  if (input.targetType === 'server') {
    const srv = db.servers.find((s) => s.id === input.targetId);
    if (srv) {
      srv.reportCount += 1;
      if (shouldHideServerByReports(srv.reportCount)) {
        srv.hiddenByReports = true;
      }
    }
  }
  return report;
}

/* -------------------------------------------------------------------------- */
/* Hosting & Customer Control Panel                                           */
/* -------------------------------------------------------------------------- */

export async function fetchHostingCatalog() {
  await delay(200, 380);
  const db = getMockDb();
  return {
    plans: [...db.plans],
    nodes: [...db.nodes],
    coupons: [...db.coupons],
    defaultCs16Maps: [...db.settings.defaultCs16Maps],
    defaultTs3MaxClients: db.settings.defaultTs3MaxClients,
  };
}

export async function fetchHostedServers(ownerId?: string, isStaff = false): Promise<HostedServer[]> {
  await delay(200, 380);
  const db = getMockDb();
  if (isStaff || !ownerId) return [...db.hostedServers];
  return db.hostedServers.filter((s) => s.ownerId === ownerId);
}

export async function fetchHostedServerById(id: string): Promise<HostedServer | null> {
  await delay(200, 350);
  const db = getMockDb();
  return db.hostedServers.find((s) => s.id === id) ?? null;
}

export async function deployHostedServer(input: {
  game: 'cs16' | 'ts3';
  planId: string;
  nodeId: string;
  billingCycle: 'monthly' | 'yearly';
  name: string;
  ownerId: string;
  ownerUsername: string;
  couponCode?: string;
  // CS 1.6
  startingMap?: string;
  gameMode?: string;
  mod?: 'none' | 'amxmodx' | 'rehlds-reapi';
  maxPlayers?: number;
  // TS3
  maxClients?: number;
  defaultChannel?: string;
  welcomeMessage?: string;
  serverPassword?: string;
}) {
  await delay(400, 700);
  const db = getMockDb();
  const plan = db.plans.find((p) => p.id === input.planId);
  const node = db.nodes.find((n) => n.id === input.nodeId);
  if (!plan || !node) throw new Error('Plan sau nod invalid.');

  const basePrice = input.billingCycle === 'yearly' ? plan.yearlyEur : plan.monthlyEur;
  const coupon = input.couponCode
    ? db.coupons.find((c) => c.active && c.code.toUpperCase() === input.couponCode!.trim().toUpperCase())
    : undefined;
  const finalPrice = coupon ? Math.round(basePrice * (1 - coupon.discountPct / 100)) : basePrice;

  const generatedSecret =
    input.game === 'cs16'
      ? `RCON_${Math.random().toString(36).slice(2, 10).toUpperCase()}`
      : `SQ_${Math.random().toString(36).slice(2, 10).toUpperCase()}`;

  const ipOctet = 155 + db.hostedServers.length;
  const newId = `hosted-${input.game}-${Date.now()}`;
  const slots = Math.min(
    plan.maxSlots,
    input.game === 'cs16' ? input.maxPlayers ?? plan.maxSlots : input.maxClients ?? plan.maxSlots
  );

  const baseTemplate = db.hostedServers.find((s) => s.game === input.game) ?? db.hostedServers[0];
  const created: HostedServer = {
    ...structuredClone(baseTemplate),
    id: newId,
    name: input.name.trim(),
    ip: `203.0.113.${ipOctet}`,
    port: input.game === 'cs16' ? 27015 : 9987,
    queryPort: input.game === 'ts3' ? 10011 : undefined,
    fileTransferPort: input.game === 'ts3' ? 30033 : undefined,
    game: input.game,
    region: node.region,
    nodeId: node.id,
    source: 'hosted',
    status: 'online',
    verificationStatus: 'verified',
    ownerId: input.ownerId,
    ownerUsername: input.ownerUsername,
    planId: plan.id,
    planName: `${input.game === 'cs16' ? 'CS 1.6' : 'TeamSpeak 3'} ${plan.tier}`,
    billingCycle: input.billingCycle,
    priceEur: finalPrice,
    maxPlayers: slots,
    playersOnline: input.game === 'cs16' ? 4 : 2,
    currentMap: input.game === 'cs16' ? input.startingMap ?? 'de_dust2' : 'ts3_voice',
    mode: input.game === 'cs16' ? input.gameMode ?? 'Public Clasic' : 'Voce TeamSpeak 3',
    mod: input.game === 'cs16' ? input.mod ?? 'rehlds-reapi' : 'none',
    serverPassword: input.serverPassword ?? '',
    rconPassword: input.game === 'cs16' ? generatedSecret : undefined,
    serverQueryPassword: input.game === 'ts3' ? generatedSecret : undefined,
    defaultChannel: input.defaultChannel ?? 'Lobby Principal',
    welcomeMessage: input.welcomeMessage ?? 'Bine ai venit pe serverul nostru TeamSpeak 3!',
    createdAt: new Date().toISOString(),
  };

  db.hostedServers.unshift(created);
  if (input.game === 'cs16') node.cs16Count += 1;
  else node.ts3Count += 1;

  db.orders.unshift({
    id: `ORD-${Math.floor(9000 + Math.random() * 999)}`,
    customerUsername: input.ownerUsername,
    serverName: created.name,
    game: input.game,
    planName: created.planName,
    amountEur: finalPrice,
    status: 'paid',
    createdAt: new Date().toISOString(),
    couponUsed: coupon?.code,
  });

  return { server: created, generatedSecret };
}

export async function controlHostedPower(
  serverId: string,
  action: 'start' | 'stop' | 'restart'
): Promise<HostedServer> {
  await delay(350, 650);
  const db = getMockDb();
  const srv = db.hostedServers.find((s) => s.id === serverId);
  if (!srv) throw new Error('Serverul găzduit nu a fost găsit.');

  if (action === 'stop') {
    srv.status = 'offline';
    srv.playersOnline = 0;
    srv.rconStatus = 'disconnected';
    srv.logs.unshift({ id: `lg-${Date.now()}`, at: new Date().toISOString(), level: 'warn', message: 'Server oprit manual din panoul de control.' });
  } else {
    srv.status = 'online';
    srv.rconStatus = 'connected';
    srv.playersOnline = Math.max(2, srv.playersOnline || 6);
    srv.logs.unshift({
      id: `lg-${Date.now()}`,
      at: new Date().toISOString(),
      level: 'info',
      message: action === 'restart' ? 'Server repornit cu succes (uptime resetat).' : 'Server pornit cu succes.',
    });
  }
  return { ...srv };
}

export async function runHostedConsoleCommand(
  serverId: string,
  command: string,
  confirmed = false
) {
  await delay(200, 380);
  const db = getMockDb();
  const srv = db.hostedServers.find((s) => s.id === serverId);
  if (!srv) throw new Error('Serverul nu a fost găsit.');

  if (srv.game === 'cs16') {
    const res = executeCs16RconCommand(command, srv);
    srv.logs.unshift({ id: `cmd-${Date.now()}`, at: new Date().toISOString(), level: 'info', message: `> ${command}` });
    srv.logs.unshift({ id: `out-${Date.now() + 1}`, at: new Date().toISOString(), level: res.level, message: res.output });
    if (res.mutation?.currentMap) srv.currentMap = res.mutation.currentMap;
    if (res.mutation?.kickPlayer) {
      srv.playerList = srv.playerList.filter((p) => p.name !== res.mutation!.kickPlayer);
      srv.playersOnline = Math.max(0, srv.playersOnline - 1);
    }
    if (res.mutation?.serverPassword !== undefined) srv.serverPassword = res.mutation.serverPassword;
    return { output: res.output, needsConfirmation: false, server: { ...srv } };
  }

  const tsRes = executeTs3ServerQuery(
    command,
    {
      name: srv.name,
      port: srv.port,
      maxPlayers: srv.maxPlayers,
      ts3Version: srv.ts3Version,
      channels: srv.ts3Channels ?? [],
      clients: srv.ts3Clients ?? [],
    },
    confirmed
  );

  if (!tsRes.needsConfirmation) {
    srv.logs.unshift({ id: `cmd-${Date.now()}`, at: new Date().toISOString(), level: 'info', message: `> ${command}` });
    srv.logs.unshift({ id: `out-${Date.now() + 1}`, at: new Date().toISOString(), level: 'info', message: tsRes.output });
  }
  if (tsRes.mutation?.kickClid && srv.ts3Clients) {
    srv.ts3Clients = srv.ts3Clients.filter((c) => c.clid !== tsRes.mutation!.kickClid);
    srv.playersOnline = srv.ts3Clients.length;
  }
  if (tsRes.mutation?.stopServer) {
    srv.status = 'offline';
    srv.playersOnline = 0;
  }
  return { output: tsRes.output, needsConfirmation: Boolean(tsRes.needsConfirmation), server: { ...srv } };
}

export async function mutateHostedServer(
  serverId: string,
  mutator: (srv: HostedServer) => void
): Promise<HostedServer> {
  await delay(200, 380);
  const db = getMockDb();
  const srv = db.hostedServers.find((s) => s.id === serverId);
  if (!srv) throw new Error('Serverul nu a fost găsit.');
  mutator(srv);
  return { ...srv };
}

export async function createHostedBackup(
  serverId: string,
  type: HostedBackup['type']
): Promise<HostedServer> {
  return mutateHostedServer(serverId, (srv) => {
    srv.backups.unshift({
      id: `bkp-${Date.now()}`,
      createdAt: new Date().toISOString(),
      type,
      sizeMb: type === 'full_maps' ? 590 : type === 'ts3_db_icons' ? 22 : 44,
      label:
        type === 'full_maps'
          ? 'Backup complet (config + addons + hărți)'
          : type === 'ts3_db_icons'
            ? 'Backup manual bază de date și iconițe TS3'
            : 'Backup manual config și addons',
    });
  });
}

/* -------------------------------------------------------------------------- */
/* Forum API                                                                  */
/* -------------------------------------------------------------------------- */

export async function fetchForumIndex() {
  await Promise.all([delay(120, 240), hydrateSyncedThreads()]);
  const db = getMockDb();
  return {
    categories: [...db.categories].sort((a, b) => a.order - b.order),
    forums: [...db.forums].sort((a, b) => a.order - b.order),
    stats: {
      totalThreads: db.threads.length,
      totalPosts: db.posts.length,
      totalMembers: db.members.length,
      newestMember: db.members[db.members.length - 1].username,
    },
  };
}

export async function fetchForumThreads(forumId: string) {
  await Promise.all([delay(120, 240), hydrateSyncedThreads()]);
  const db = getMockDb();
  const forum = db.forums.find((f) => f.id === forumId) ?? null;
  const threads = db.threads.filter((t) => t.forumId === forumId);
  return { forum, threads };
}

export async function fetchThreadDetail(threadId: string) {
  await Promise.all([delay(120, 240), hydrateSyncedThreads()]);
  const db = getMockDb();
  const thread = db.threads.find((t) => t.id === threadId) ?? null;
  if (!thread) return null;
  thread.viewCount += 1;
  const forum = db.forums.find((f) => f.id === thread.forumId) ?? null;
  const posts = db.posts.filter((p) => p.threadId === threadId && !p.isDeleted);
  const authorsMap: Record<string, Member> = {};
  posts.forEach((p) => {
    const m = db.members.find((mem) => mem.id === p.authorId || mem.username === p.authorUsername);
    if (m) authorsMap[p.authorUsername] = m;
  });
  return { thread: { ...thread }, forum, posts, authorsMap };
}

export async function createForumThread(input: {
  forumId: string;
  title: string;
  content: string;
  prefix: ThreadPrefix;
  tags: string[];
  authorId: string;
  authorUsername: string;
  poll?: { question: string; multipleChoice: boolean; options: string[] };
}): Promise<ForumThread> {
  await delay(260, 480);
  const db = getMockDb();
  const forum = db.forums.find((f) => f.id === input.forumId);
  if (!forum) throw new Error('Secțiunea nu există.');

  const now = new Date().toISOString();
  const threadId = `thr-${Date.now()}`;
  const thread: ForumThread = {
    id: threadId,
    forumId: input.forumId,
    title: input.title.trim(),
    prefix: input.prefix,
    tags: input.tags,
    authorId: input.authorId,
    authorUsername: input.authorUsername,
    createdAt: now,
    lastReplyAt: now,
    lastReplyBy: input.authorUsername,
    viewCount: 1,
    replyCount: 0,
    pinned: false,
    locked: false,
    solved: input.prefix === 'Rezolvat',
    hot: false,
    subscriberIds: [input.authorId],
    poll: input.poll
      ? {
          question: input.poll.question,
          multipleChoice: input.poll.multipleChoice,
          options: input.poll.options.map((label, idx) => ({
            id: `opt-${Date.now()}-${idx}`,
            label,
            voterIds: [],
          })),
        }
      : undefined,
  };

  const post: ForumPost = {
    id: `post-${Date.now()}`,
    threadId,
    authorId: input.authorId,
    authorUsername: input.authorUsername,
    content: input.content,
    createdAt: now,
    editHistory: [],
    reactions: { '👍': [], '❤️': [], '😂': [], '😮': [] },
  };

  db.threads.unshift(thread);
  db.posts.push(post);
  forum.threadCount += 1;
  forum.postCount += 1;
  forum.lastPost = {
    threadId: thread.id,
    threadTitle: thread.title,
    authorUsername: input.authorUsername,
    authorAvatarColor: '#f59e0b',
    createdAt: now,
  };
  return thread;
}

export async function createForumReply(input: {
  threadId: string;
  authorId: string;
  authorUsername: string;
  content: string;
}): Promise<ForumPost> {
  await delay(220, 420);
  const db = getMockDb();
  const thread = db.threads.find((t) => t.id === input.threadId);
  if (!thread) throw new Error('Subiectul nu există.');
  if (thread.locked) throw new Error('Subiectul este închis pentru răspunsuri.');

  const now = new Date().toISOString();
  const post: ForumPost = {
    id: `post-${Date.now()}`,
    threadId: input.threadId,
    authorId: input.authorId,
    authorUsername: input.authorUsername,
    content: input.content,
    createdAt: now,
    editHistory: [],
    reactions: { '👍': [], '❤️': [], '😂': [], '😮': [] },
  };
  db.posts.push(post);
  thread.replyCount += 1;
  thread.lastReplyAt = now;
  thread.lastReplyBy = input.authorUsername;
  if (thread.replyCount >= 10) thread.hot = true;

  const forum = db.forums.find((f) => f.id === thread.forumId);
  if (forum) {
    forum.postCount += 1;
    forum.lastPost = {
      threadId: thread.id,
      threadTitle: thread.title,
      authorUsername: input.authorUsername,
      authorAvatarColor: '#f59e0b',
      createdAt: now,
    };
  }
  return post;
}

export async function togglePostReaction(
  postId: string,
  emoji: '👍' | '❤️' | '😂' | '😮',
  userId: string
) {
  await delay(120, 220);
  const db = getMockDb();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) throw new Error('Postarea nu există.');
  const list = post.reactions[emoji];
  if (list.includes(userId)) {
    post.reactions[emoji] = list.filter((id) => id !== userId);
  } else {
    post.reactions[emoji] = [...list, userId];
  }
  return { ...post };
}

export async function editForumPost(postId: string, editorUsername: string, newContent: string) {
  await delay(200, 350);
  const db = getMockDb();
  const post = db.posts.find((p) => p.id === postId);
  if (!post) throw new Error('Postarea nu există.');
  post.editHistory.push({
    editedAt: new Date().toISOString(),
    editedBy: editorUsername,
    previousContent: post.content,
  });
  post.content = newContent;
  post.updatedAt = new Date().toISOString();
  return { ...post };
}

export async function voteThreadPoll(threadId: string, optionIds: string[], userId: string) {
  await delay(180, 300);
  const db = getMockDb();
  const thread = db.threads.find((t) => t.id === threadId);
  if (!thread?.poll) throw new Error('Sondajul nu există.');
  thread.poll.options.forEach((opt) => {
    opt.voterIds = opt.voterIds.filter((id) => id !== userId);
    if (optionIds.includes(opt.id)) {
      opt.voterIds.push(userId);
    }
  });
  return { ...thread };
}

export async function markThreadSolved(threadId: string) {
  await delay(180, 300);
  const db = getMockDb();
  const thread = db.threads.find((t) => t.id === threadId);
  if (!thread) throw new Error('Subiectul nu există.');
  thread.solved = true;
  thread.prefix = 'Rezolvat';
  return { ...thread };
}

export async function toggleThreadSubscription(threadId: string, userId: string) {
  await delay(150, 250);
  const db = getMockDb();
  const thread = db.threads.find((t) => t.id === threadId);
  if (!thread) throw new Error('Subiectul nu există.');
  if (thread.subscriberIds.includes(userId)) {
    thread.subscriberIds = thread.subscriberIds.filter((id) => id !== userId);
  } else {
    thread.subscriberIds.push(userId);
  }
  return { subscribed: thread.subscriberIds.includes(userId) };
}

export async function searchCommunity(params: {
  query?: string;
  author?: string;
  forumId?: string;
  dateRange?: 'all' | '7d' | '30d';
  hasReplies?: boolean;
}) {
  await delay(200, 380);
  const db = getMockDb();
  const q = (params.query ?? '').trim().toLowerCase();
  const author = (params.author ?? '').trim().toLowerCase();
  const now = Date.now();

  const matchingThreads = db.threads.filter((t) => {
    if (params.forumId && params.forumId !== 'all' && t.forumId !== params.forumId) return false;
    if (author && !t.authorUsername.toLowerCase().includes(author)) return false;
    if (params.hasReplies && t.replyCount === 0) return false;
    if (params.dateRange === '7d' && now - new Date(t.createdAt).getTime() > 7 * 86400_000) return false;
    if (params.dateRange === '30d' && now - new Date(t.createdAt).getTime() > 30 * 86400_000) return false;
    if (q) {
      const firstPost = db.posts.find((p) => p.threadId === t.id);
      const hay = `${t.title} ${t.tags.join(' ')} ${firstPost?.content ?? ''}`.toLowerCase();
      return hay.includes(q);
    }
    return true;
  });

  return {
    threads: matchingThreads.slice(0, 50).map((t) => {
      const firstPost = db.posts.find((p) => p.threadId === t.id);
      const forum = db.forums.find((f) => f.id === t.forumId);
      return {
        ...t,
        forumName: forum?.name ?? 'Forum',
        snippet: (firstPost?.content ?? '').replace(/[#*`]/g, '').slice(0, 180),
      };
    }),
    servers: q
      ? db.servers
          .filter(
            (s) =>
              s.verificationStatus === 'verified' &&
              `${s.name} ${s.currentMap} ${s.ip} ${s.tags.join(' ')}`.toLowerCase().includes(q)
          )
          .slice(0, 12)
      : [],
    members: q
      ? db.members
          .filter((m) => `${m.username} ${m.displayName} ${m.rankTitle}`.toLowerCase().includes(q))
          .slice(0, 12)
      : [],
  };
}

/* -------------------------------------------------------------------------- */
/* Members, Leaderboard, Tournaments, Messages, Notifications, Status         */
/* -------------------------------------------------------------------------- */

export async function fetchMembers(): Promise<Member[]> {
  await delay(200, 380);
  return [...getMockDb().members];
}

export async function fetchMemberByUsername(username: string) {
  await delay(200, 350);
  const db = getMockDb();
  const member = db.members.find((m) => m.username.toLowerCase() === username.toLowerCase()) ?? null;
  if (!member) return null;
  const threads = db.threads.filter((t) => t.authorUsername === member.username).slice(0, 10);
  const servers = db.servers.filter((s) => s.ownerUsername === member.username && s.verificationStatus === 'verified');
  const tournaments = db.tournaments.filter((t) =>
    t.teams.some((tm) => tm.roster.includes(member.username) || tm.captain === member.username)
  );
  return { member: { ...member }, threads, servers, tournaments };
}

export async function mockLinkSteam(username: string): Promise<Member> {
  await delay(900, 1300);
  const db = getMockDb();
  const member = db.members.find((m) => m.username === username);
  if (!member) throw new Error('Membru inexistent.');
  member.steamLinked = true;
  member.steamProfileName = `${member.username}_steam`;
  return { ...member };
}

export async function fetchTournaments(): Promise<Tournament[]> {
  await delay(200, 360);
  return [...getMockDb().tournaments];
}

export async function fetchTournamentById(id: string): Promise<Tournament | null> {
  await delay(200, 350);
  return getMockDb().tournaments.find((t) => t.id === id) ?? null;
}

export async function registerTournamentTeam(
  tournamentId: string,
  teamInput: { name: string; tag: string; captain: string; roster: string[]; substitute: string }
) {
  await delay(260, 460);
  const db = getMockDb();
  const tour = db.tournaments.find((t) => t.id === tournamentId);
  if (!tour) throw new Error('Turneul nu a fost găsit.');
  const newTeam: TournamentTeam = {
    id: `team-${Date.now()}`,
    name: teamInput.name.trim(),
    tag: teamInput.tag.trim().toUpperCase(),
    seed: tour.teams.length + 1,
    captain: teamInput.captain,
    roster: teamInput.roster,
    substitute: teamInput.substitute,
    wins: 0,
    losses: 0,
  };
  tour.teams.push(newTeam);
  return newTeam;
}

export async function fetchConversations(): Promise<MessageConversation[]> {
  await delay(200, 340);
  return [...getMockDb().conversations];
}

export async function sendDirectMessage(conversationId: string, senderUsername: string, text: string) {
  await delay(180, 320);
  const db = getMockDb();
  const conv = db.conversations.find((c) => c.id === conversationId);
  if (!conv) throw new Error('Conversația nu există.');
  const msg = {
    id: `dm-${Date.now()}`,
    senderUsername,
    text: text.trim(),
    createdAt: new Date().toISOString(),
  };
  conv.messages.push(msg);
  conv.unreadCount = 0;
  return msg;
}

export async function fetchNotifications(): Promise<NotificationItem[]> {
  await delay(180, 320);
  return [...getMockDb().notifications];
}

export async function fetchStatusPageData() {
  await delay(200, 360);
  const db = getMockDb();
  return {
    nodes: [...db.nodes],
    servers: db.servers.filter((s) => s.source === 'staff' || s.game === 'ts3'),
    incidents: [...db.incidents],
    platformServices: [
      { name: 'Portal web csromania.online', status: 'online' as const, uptimePct: 99.99 },
      { name: 'Forum comunitar & căutare', status: 'online' as const, uptimePct: 99.97 },
      { name: 'API monitorizare servere (UDP Query)', status: 'online' as const, uptimePct: 99.95 },
      { name: 'Panou găzduire & FastDL NVMe', status: 'online' as const, uptimePct: 99.96 },
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* Staff Admin API                                                            */
/* -------------------------------------------------------------------------- */

export async function fetchAdminSnapshot() {
  await delay(220, 420);
  const db = getMockDb();
  return {
    members: [...db.members],
    categories: [...db.categories].sort((a, b) => a.order - b.order),
    forums: [...db.forums].sort((a, b) => a.order - b.order),
    servers: [...db.servers],
    hostedServers: [...db.hostedServers],
    nodes: [...db.nodes],
    plans: [...db.plans],
    orders: [...db.orders],
    tournaments: [...db.tournaments],
    news: [...db.news],
    reports: [...db.reports],
    incidents: [...db.incidents],
    alertRules: [...db.alertRules],
    auditLog: [...db.auditLog],
    settings: { ...db.settings },
  };
}

export async function adminActionReport(
  reportId: string,
  action: 'approve' | 'delete_post' | 'warn' | 'mute' | 'ban' | 'dismiss',
  staffUsername: string
) {
  await delay(220, 400);
  const db = getMockDb();
  const rep = db.reports.find((r) => r.id === reportId);
  if (!rep) throw new Error('Raport inexistent.');
  rep.status = action === 'dismiss' ? 'dismissed' : action === 'approve' ? 'approved' : 'actioned';

  if (action === 'delete_post' && rep.targetType === 'post') {
    const p = db.posts.find((x) => x.id === rep.targetId);
    if (p) p.isDeleted = true;
  }
  recordAudit(staffUsername, `Moderare raport (${action})`, 'moderation', rep.targetLabel);
  return { ...rep };
}

export async function adminBanMember(
  memberId: string,
  preset: BanDurationPreset,
  reason: string,
  staffUsername: string
) {
  await delay(220, 380);
  const db = getMockDb();
  const member = db.members.find((m) => m.id === memberId);
  if (!member) throw new Error('Membru inexistent.');
  member.ban = {
    reason,
    bannedBy: staffUsername,
    startedAt: new Date().toISOString(),
    endsAt: computeBanEndDate(preset),
  };
  recordAudit(staffUsername, `Suspendare membru (${preset})`, 'moderation', member.username);
  return { ...member };
}

export async function adminUnbanMember(memberId: string, staffUsername: string) {
  await delay(200, 340);
  const db = getMockDb();
  const member = db.members.find((m) => m.id === memberId);
  if (!member) throw new Error('Membru inexistent.');
  member.ban = undefined;
  recordAudit(staffUsername, 'Ridicare suspendare membru', 'moderation', member.username);
  return { ...member };
}

export async function adminUpdateMemberRole(
  memberId: string,
  role: Exclude<Role, 'guest'>,
  staffUsername: string
) {
  await delay(200, 340);
  const db = getMockDb();
  const member = db.members.find((m) => m.id === memberId);
  if (!member) throw new Error('Membru inexistent.');
  member.role = role;
  recordAudit(staffUsername, `Schimbare grup → ${role}`, 'moderation', member.username);
  return { ...member };
}

export async function adminAddWarning(memberId: string, reason: string, staffUsername: string) {
  await delay(200, 340);
  const db = getMockDb();
  const member = db.members.find((m) => m.id === memberId);
  if (!member) throw new Error('Membru inexistent.');
  member.warnings.unshift({
    id: `warn-${Date.now()}`,
    reason,
    issuedBy: staffUsername,
    createdAt: new Date().toISOString(),
    points: 1,
  });
  recordAudit(staffUsername, 'Avertisment membru', 'moderation', `${member.username}: ${reason}`);
  return { ...member };
}

export async function adminCommunityServerDecision(
  serverId: string,
  decision: 'approve' | 'reject' | 'ban',
  reason: string,
  staffUsername: string
) {
  await delay(240, 420);
  const db = getMockDb();
  const srv = db.servers.find((s) => s.id === serverId);
  if (!srv) throw new Error('Server inexistent.');

  if (decision === 'approve') {
    srv.verificationStatus = 'verified';
    srv.hiddenByReports = false;
    srv.reportCount = 0;
    srv.status = 'online';
  } else if (decision === 'reject') {
    srv.verificationStatus = 'rejected';
    srv.rejectionReason = reason || 'Nu respectă criteriile de listare.';
  } else {
    srv.verificationStatus = 'banned';
    srv.rejectionReason = reason || 'Blocare permanentă de către staff.';
    const addr = `${srv.ip}:${srv.port}`;
    if (!db.settings.blockedAddresses.includes(addr)) {
      db.settings.blockedAddresses.push(addr);
    }
  }
  recordAudit(staffUsername, `Decizie server comunitar (${decision})`, 'server', `${srv.name} (${srv.ip}:${srv.port})`);
  return { ...srv };
}

export async function adminReorderCategories(orderedIds: string[], staffUsername: string) {
  await delay(180, 300);
  const db = getMockDb();
  orderedIds.forEach((id, idx) => {
    const c = db.categories.find((cat) => cat.id === id);
    if (c) c.order = idx;
  });
  recordAudit(staffUsername, 'Reordonare categorii forum', 'forum', `${orderedIds.length} categorii`);
  return [...db.categories].sort((a, b) => a.order - b.order);
}

export async function adminUpdateForumSettings(
  forumId: string,
  patch: Partial<Pick<Forum, 'description' | 'color' | 'passwordProtected' | 'permissions'>>,
  staffUsername: string
) {
  await delay(200, 350);
  const db = getMockDb();
  const forum = db.forums.find((f) => f.id === forumId);
  if (!forum) throw new Error('Forum inexistent.');
  Object.assign(forum, patch);
  recordAudit(staffUsername, 'Actualizare setări/permisiuni forum', 'forum', forum.name);
  return { ...forum };
}

export async function adminUpdateForumPermission(
  forumId: string,
  role: Role,
  key: keyof ForumPermissionSet,
  value: boolean,
  staffUsername: string
) {
  const db = getMockDb();
  const forum = db.forums.find((f) => f.id === forumId);
  if (!forum) throw new Error('Forum inexistent.');
  forum.permissions[role][key] = value;
  recordAudit(staffUsername, `Permisiune ${role}.${key}=${value}`, 'forum', forum.name);
  return { ...forum };
}

export async function adminOverrideServerStatus(
  serverId: string,
  status: ServerEntry['status'],
  staffUsername: string
) {
  await delay(200, 350);
  const db = getMockDb();
  const srv = db.servers.find((s) => s.id === serverId);
  if (!srv) throw new Error('Server inexistent.');
  srv.status = status;
  if (status === 'offline') srv.playersOnline = 0;
  recordAudit(staffUsername, `Suprascriere status server → ${status}`, 'server', srv.name);
  return { ...srv };
}

export async function adminCreateAlertRule(rule: Omit<AlertRule, 'id'>, staffUsername: string) {
  await delay(200, 320);
  const db = getMockDb();
  const created: AlertRule = { ...rule, id: `rule-${Date.now()}` };
  db.alertRules.unshift(created);
  recordAudit(staffUsername, 'Adăugare regulă alertă', 'server', `${rule.condition} (${rule.thresholdMinutes} min)`);
  return created;
}

export async function adminCreateIncident(
  input: { serverId: string; serverName: string; title: string; severity: ServerIncident['severity'] },
  staffUsername: string
) {
  await delay(200, 340);
  const db = getMockDb();
  const inc: ServerIncident = {
    id: `inc-${Date.now()}`,
    ...input,
    status: 'open',
    createdAt: new Date().toISOString(),
    updates: [{ at: new Date().toISOString(), message: `Incident deschis de ${staffUsername}.` }],
  };
  db.incidents.unshift(inc);
  recordAudit(staffUsername, 'Deschidere incident', 'server', `${input.serverName}: ${input.title}`);
  return inc;
}

export async function adminResolveIncident(incidentId: string, staffUsername: string) {
  await delay(200, 340);
  const db = getMockDb();
  const inc = db.incidents.find((i) => i.id === incidentId);
  if (!inc) throw new Error('Incident inexistent.');
  inc.status = 'resolved';
  inc.resolvedAt = new Date().toISOString();
  inc.updates.push({ at: inc.resolvedAt, message: `Marcat ca rezolvat de ${staffUsername}.` });
  recordAudit(staffUsername, 'Rezolvare incident', 'server', inc.title);
  return { ...inc };
}

export async function adminMigrateHostedServer(
  hostedServerId: string,
  targetNodeId: string,
  staffUsername: string
) {
  await delay(300, 500);
  const db = getMockDb();
  const srv = db.hostedServers.find((s) => s.id === hostedServerId);
  const target = db.nodes.find((n) => n.id === targetNodeId);
  if (!srv || !target) throw new Error('Server sau nod țintă inexistent.');
  const requiredCap = srv.game === 'ts3' ? 'ts3' : 'hlds';
  if (!target.capabilities.includes(requiredCap)) {
    throw new Error(`Nodul ${target.name} nu suportă capabilitatea ${requiredCap}.`);
  }
  srv.nodeId = target.id;
  srv.region = target.region;
  recordAudit(staffUsername, `Migrare server pe ${target.name}`, 'hosting', srv.name);
  return { ...srv };
}

export async function adminRefundOrder(orderId: string, staffUsername: string) {
  await delay(240, 420);
  const db = getMockDb();
  const ord = db.orders.find((o) => o.id === orderId);
  if (!ord) throw new Error('Comandă inexistentă.');
  ord.status = 'refunded';
  recordAudit(staffUsername, 'Rambursare comandă', 'hosting', `${ord.id} (${ord.amountEur} EUR)`);
  return { ...ord };
}

export async function adminUpdatePlan(planId: string, patch: Partial<HostingPlan>, staffUsername: string) {
  await delay(200, 340);
  const db = getMockDb();
  const plan = db.plans.find((p) => p.id === planId);
  if (!plan) throw new Error('Plan inexistent.');
  Object.assign(plan, patch);
  recordAudit(staffUsername, 'Modificare plan găzduire', 'hosting', `${plan.game.toUpperCase()} ${plan.tier}`);
  return { ...plan };
}

export async function adminAdvanceTournamentMatch(
  tournamentId: string,
  matchId: string,
  scoreA: number | null,
  scoreB: number | null,
  staffUsername: string
) {
  await delay(220, 380);
  const db = getMockDb();
  const tour = db.tournaments.find((t) => t.id === tournamentId);
  if (!tour) throw new Error('Turneu inexistent.');
  const res = advanceBracketMatch(tour.matches, matchId, scoreA, scoreB);
  if (!res.ok) throw new Error(res.error);
  tour.matches = res.matches;
  recordAudit(staffUsername, `Avansare meci turneu (${scoreA}–${scoreB})`, 'tournament', `${tour.name} / ${matchId}`);
  return { ...tour };
}

export async function adminPublishNews(
  article: Omit<NewsArticle, 'id' | 'slug' | 'publishedAt'>,
  staffUsername: string
) {
  await delay(240, 400);
  const db = getMockDb();
  const created: NewsArticle = {
    ...article,
    id: `news-${Date.now()}`,
    slug: article.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
    publishedAt: new Date().toISOString(),
  };
  db.news.unshift(created);
  recordAudit(staffUsername, 'Publicare articol știri', 'settings', created.title);
  return created;
}

export async function adminUpdateSettings(patch: Partial<SiteSettings>, staffUsername: string) {
  await delay(220, 380);
  const db = getMockDb();
  db.settings = {
    ...db.settings,
    ...patch,
    featureFlags: {
      ...db.settings.featureFlags,
      ...(patch.featureFlags ?? {}),
    },
  };
  recordAudit(staffUsername, 'Actualizare setări globale site', 'settings', db.settings.siteName);
  return { ...db.settings };
}
