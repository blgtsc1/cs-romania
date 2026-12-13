export type Role = 'guest' | 'member' | 'moderator' | 'admin';

export type ThemeId = 'tactical-dark' | 'neon-cyber' | 'clean-light';

export type GameType = 'cs16' | 'cs2' | 'ts3';

export type ServerRegion = 'București' | 'Cluj-Napoca' | 'Frankfurt';

export type ServerSource = 'staff' | 'community' | 'hosted';

export type ServerStatus = 'online' | 'offline' | 'maintenance' | 'inactive';

export type VerificationStatus = 'verified' | 'pending' | 'under_review' | 'rejected' | 'banned';

export type ThreadPrefix = 'Rezolvat' | 'Întrebare' | 'Ghid' | 'Important' | null;

export interface MemberWarning {
  id: string;
  reason: string;
  issuedBy: string;
  createdAt: string;
  points: number;
}

export interface Member {
  id: string;
  username: string;
  displayName: string;
  role: Exclude<Role, 'guest'>;
  rankTitle: string;
  reputation: number;
  postCount: number;
  threadCount: number;
  joinedAt: string;
  lastActiveAt: string;
  isOnline: boolean;
  avatarColor: string;
  coverGradient: string;
  signature: string;
  bio: string;
  badges: string[];
  steamLinked: boolean;
  steamProfileName?: string;
  /** Private fields - never rendered in public UI */
  privateEmail: string;
  privateLastIp: string;
  privateSteamId?: string;
  stats: {
    kd: number;
    headshotPct: number;
    hoursPlayed: number;
    favoriteMap: string;
    wins: number;
    matches: number;
    season: string;
  };
  ban?: {
    reason: string;
    bannedBy: string;
    startedAt: string;
    endsAt: string | null; // null = permanent
  };
  mutedUntil?: string | null;
  warnings: MemberWarning[];
  modNotes: string[];
  followingIds: string[];
}

export interface ServerPlayer {
  id: string;
  name: string;
  score: number;
  kills: number;
  deaths: number;
  ping: number;
  connectedMinutes: number;
  rank: string;
  team: 'CT' | 'T' | 'SPEC';
}

export interface Ts3Client {
  clid: number;
  cid: number;
  nickname: string;
  away: boolean;
  inputMuted: boolean;
  outputMuted: boolean;
  ping: number;
  idleSeconds: number;
  group: 'Server Admin' | 'Channel Admin' | 'Normal';
}

export interface Ts3Channel {
  cid: number;
  pid: number;
  name: string;
  maxClients: number;
  passworded: boolean;
  order: number;
}

export interface ServerIncident {
  id: string;
  serverId: string;
  serverName: string;
  title: string;
  severity: 'minor' | 'major' | 'critical';
  status: 'open' | 'investigating' | 'resolved';
  createdAt: string;
  resolvedAt?: string;
  updates: { at: string; message: string }[];
}

export interface AlertRule {
  id: string;
  serverId: string;
  condition: 'zero_players' | 'offline' | 'high_ping';
  thresholdMinutes: number;
  thresholdValue?: number;
  enabled: boolean;
}

export interface ServerEntry {
  id: string;
  name: string;
  ip: string;
  port: number;
  game: GameType;
  mode: string;
  region: ServerRegion;
  source: ServerSource;
  status: ServerStatus;
  verificationStatus: VerificationStatus;
  verificationCode?: string;
  hostnamePreview?: string;
  rejectionReason?: string;
  ownerId?: string;
  ownerUsername?: string;
  /** Never displayed publicly */
  contactEmail?: string;
  description: string;
  currentMap: string;
  mapPool: string[];
  playersOnline: number;
  maxPlayers: number;
  ping: number;
  fps?: number;
  tickrate?: number;
  tags: string[];
  votes: number;
  reportCount: number;
  hiddenByReports: boolean;
  consecutiveFailures: number;
  offlineSince?: string | null;
  uptime90d: ('up' | 'degraded' | 'down')[];
  players24h: { hour: string; players: number }[];
  heatmap7d: number[][]; // 7 days x 24 hours (0-100%)
  latencyHistory: number[];
  mapHistory: { map: string; startedAt: string; durationMin: number; peakPlayers: number }[];
  playerList: ServerPlayer[];
  logs: { id: string; at: string; level: 'kill' | 'chat' | 'info' | 'warn' | 'error'; message: string }[];
  createdAt: string;
  nodeId?: string;
  mod?: 'none' | 'amxmodx' | 'rehlds-reapi';
  rconStatus?: 'connected' | 'disconnected';
  ts3Version?: string;
  ts3Channels?: Ts3Channel[];
  ts3Clients?: Ts3Client[];
}

export interface HostedFileEntry {
  path: string;
  name: string;
  type: 'file' | 'dir';
  sizeKb: number;
  readOnly?: boolean;
  content?: string;
  updatedAt: string;
}

export interface HostedBackup {
  id: string;
  createdAt: string;
  type: 'config_addons' | 'full_maps' | 'ts3_db_icons';
  sizeMb: number;
  label: string;
}

export interface HostedInvoice {
  id: string;
  date: string;
  planName: string;
  amountEur: number;
  status: 'paid' | 'pending' | 'refunded';
}

export interface HostedServer extends ServerEntry {
  planId: string;
  planName: string;
  billingCycle: 'monthly' | 'yearly';
  priceEur: number;
  autoRestart: boolean;
  serverPassword: string;
  rconPassword?: string;
  serverQueryPassword?: string;
  fileTransferEnabled?: boolean;
  welcomeMessage?: string;
  defaultChannel?: string;
  queryPort?: number;
  fileTransferPort?: number;
  bannedPlayers: { name: string; reason: string; bannedAt: string }[];
  files: HostedFileEntry[];
  backups: HostedBackup[];
  invoices: HostedInvoice[];
}

export interface HostingNode {
  id: string;
  name: string;
  region: ServerRegion;
  status: 'online' | 'maintenance' | 'offline';
  cpuPct: number;
  ramPct: number;
  diskPct: number;
  capabilities: ('hlds' | 'ts3')[];
  cs16Count: number;
  ts3Count: number;
  uptimePct: number;
}

export interface HostingPlan {
  id: string;
  game: 'cs16' | 'ts3';
  tier: 'Starter' | 'Pro' | 'Ultimate';
  tagline: string;
  monthlyEur: number;
  yearlyEur: number;
  ramGb: number;
  cpuCores: string;
  storageGb: number;
  maxSlots: number;
  ddosProtection: string;
  backupsIncluded: number;
  features: string[];
  highlighted?: boolean;
}

export interface Coupon {
  code: string;
  discountPct: number;
  active: boolean;
  description: string;
}

export interface HostingOrder {
  id: string;
  customerUsername: string;
  serverName: string;
  game: 'cs16' | 'ts3';
  planName: string;
  amountEur: number;
  status: 'paid' | 'pending' | 'refunded' | 'failed';
  createdAt: string;
  couponUsed?: string;
}

export interface ForumPermissionSet {
  view: boolean;
  post: boolean;
  reply: boolean;
  editOwn: boolean;
  moderate: boolean;
  attachFiles: boolean;
}

export interface Forum {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  icon: string;
  color: string;
  order: number;
  prefixes: Exclude<ThreadPrefix, null>[];
  passwordProtected: boolean;
  threadCount: number;
  postCount: number;
  lastPost?: {
    threadId: string;
    threadTitle: string;
    authorUsername: string;
    authorAvatarColor: string;
    createdAt: string;
  };
  permissions: Record<Role, ForumPermissionSet>;
}

export interface ForumCategory {
  id: string;
  name: string;
  description: string;
  order: number;
}

export interface PollOption {
  id: string;
  label: string;
  voterIds: string[];
}

export interface ThreadPoll {
  question: string;
  multipleChoice: boolean;
  options: PollOption[];
}

export interface PostEditHistory {
  editedAt: string;
  editedBy: string;
  previousContent: string;
}

export interface ForumPost {
  id: string;
  threadId: string;
  authorId: string;
  authorUsername: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  editHistory: PostEditHistory[];
  reactions: Record<'👍' | '❤️' | '😂' | '😮', string[]>;
  attachments?: { id: string; name: string; sizeKb: number }[];
  isDeleted?: boolean;
}

export interface ForumThread {
  id: string;
  forumId: string;
  title: string;
  prefix: ThreadPrefix;
  tags: string[];
  authorId: string;
  authorUsername: string;
  createdAt: string;
  lastReplyAt: string;
  lastReplyBy: string;
  viewCount: number;
  replyCount: number;
  pinned: boolean;
  locked: boolean;
  solved: boolean;
  hot: boolean;
  poll?: ThreadPoll;
  subscriberIds: string[];
}

export interface TournamentTeam {
  id: string;
  name: string;
  tag: string;
  seed: number;
  captain: string;
  roster: string[];
  substitute: string;
  wins: number;
  losses: number;
}

export interface BracketMatch {
  id: string;
  round: 1 | 2 | 3; // 1 = QF, 2 = SF, 3 = Final
  slot: number;
  teamAId: string | null;
  teamBId: string | null;
  scoreA: number | null;
  scoreB: number | null;
  winnerId: string | null;
  scheduledAt: string;
  map: string;
}

export interface Tournament {
  id: string;
  name: string;
  game: 'cs16' | 'cs2';
  status: 'in_progress' | 'registration' | 'completed';
  prizePool: string;
  startDate: string;
  format: string;
  description: string;
  teams: TournamentTeam[];
  matches: BracketMatch[];
}

export interface NewsArticle {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverUrl: string;
  authorUsername: string;
  pinned: boolean;
  publishedAt: string;
  scheduledAt?: string;
  category: string;
}

export interface ReportItem {
  id: string;
  targetType: 'post' | 'server' | 'member';
  targetId: string;
  targetLabel: string;
  threadId?: string;
  reporterUsername: string;
  reason: string;
  excerpt: string;
  createdAt: string;
  status: 'open' | 'approved' | 'dismissed' | 'actioned';
  aiTriage?: {
    category: 'spam' | 'toxicity' | 'off-topic' | 'safe';
    confidence: number;
    explanation: string;
    offlineMode: boolean;
  };
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  staffUsername: string;
  action: string;
  actionType: 'moderation' | 'server' | 'forum' | 'hosting' | 'tournament' | 'settings';
  target: string;
  mockIp: string;
}

export interface NotificationItem {
  id: string;
  type: 'mention' | 'reply' | 'reaction' | 'moderation' | 'server_alert';
  title: string;
  body: string;
  href: string;
  createdAt: string;
  read: boolean;
}

export interface DirectMessage {
  id: string;
  senderUsername: string;
  text: string;
  createdAt: string;
}

export interface MessageConversation {
  id: string;
  participantUsername: string;
  participantAvatarColor: string;
  participantOnline: boolean;
  unreadCount: number;
  messages: DirectMessage[];
}

export interface KillFeedEvent {
  id: string;
  serverName: string;
  killer: string;
  victim: string;
  weapon: string;
  headshot: boolean;
  at: string;
}

export interface SiteSettings {
  siteName: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationsOpen: boolean;
  defaultTheme: ThemeId;
  forumRules: string;
  seoTitle: string;
  seoDescription: string;
  defaultCs16Maps: string[];
  defaultTs3MaxClients: number;
  blockedAddresses: string[];
  featureFlags: {
    aiAssistant: boolean;
    tournaments: boolean;
    hosting: boolean;
    communityServers: boolean;
  };
}
