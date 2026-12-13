import { describe, it, expect } from 'vitest';
import {
  DEFAULT_FORUM_PERMISSIONS,
  hasAppPermission,
  canBanTarget,
  checkForumPermission,
  inferRoleFromEmail,
  computeBanEndDate,
  isMemberBanned,
  sanitizeMarkdownToHtml,
  checkPostRateLimit,
  checkServerSubmissionLimit,
  validateServerAddress,
  isPrivateOrReservedIpv4,
  isAllowedMockIpv4,
  findDuplicateServer,
  generateVerificationCode,
  verifyServerHostname,
  applyServerAddressEdit,
  shouldHideServerByReports,
  evaluateServerHealthTick,
  getBucharestDailyCurveFactor,
  computeTargetPlayerCount,
  advanceBracketMatch,
  executeCs16RconCommand,
  executeTs3ServerQuery,
  POST_COOLDOWN_MS,
} from './domain-rules';
import type { BracketMatch } from '@/src/types/domain';

describe('1. Permission matrix & role hierarchy', () => {
  it('infers role from email prefix correctly', () => {
    expect(inferRoleFromEmail('admin@csromania.online')).toBe('admin');
    expect(inferRoleFromEmail('AdminTest@example.ro')).toBe('admin');
    expect(inferRoleFromEmail('mod.alex@csromania.online')).toBe('moderator');
    expect(inferRoleFromEmail('player123@gmail.com')).toBe('member');
  });

  it('enforces guest, member, moderator, and admin permissions', () => {
    expect(hasAppPermission('guest', 'view_public')).toBe(true);
    expect(hasAppPermission('guest', 'reply_forum')).toBe(false);
    expect(hasAppPermission('guest', 'add_server')).toBe(false);
    expect(hasAppPermission('guest', 'open_hosting_panel')).toBe(false);

    expect(hasAppPermission('member', 'reply_forum')).toBe(true);
    expect(hasAppPermission('member', 'add_server')).toBe(true);
    expect(hasAppPermission('member', 'open_hosting_panel')).toBe(true);
    expect(hasAppPermission('member', 'access_admin')).toBe(false);

    expect(hasAppPermission('moderator', 'access_admin')).toBe(true);
    expect(hasAppPermission('moderator', 'moderate_reports')).toBe(true);
    expect(hasAppPermission('moderator', 'refund_order')).toBe(false);
    expect(hasAppPermission('moderator', 'edit_site_settings')).toBe(false);
    expect(hasAppPermission('moderator', 'send_hosted_rcon')).toBe(false);

    expect(hasAppPermission('admin', 'refund_order')).toBe(true);
    expect(hasAppPermission('admin', 'edit_site_settings')).toBe(true);
    expect(hasAppPermission('admin', 'send_hosted_rcon')).toBe(true);
  });

  it('prevents banned members from posting or adding servers while keeping read access', () => {
    expect(hasAppPermission('member', 'view_public', true)).toBe(true);
    expect(hasAppPermission('member', 'reply_forum', true)).toBe(false);
    expect(hasAppPermission('member', 'create_thread', true)).toBe(false);
    expect(hasAppPermission('member', 'add_server', true)).toBe(false);
    expect(checkForumPermission(DEFAULT_FORUM_PERMISSIONS, 'member', 'view', true)).toBe(true);
    expect(checkForumPermission(DEFAULT_FORUM_PERMISSIONS, 'member', 'reply', true)).toBe(false);
  });

  it('enforces ban target hierarchy (moderators cannot ban admins or other moderators)', () => {
    expect(canBanTarget('moderator', 'member')).toBe(true);
    expect(canBanTarget('moderator', 'moderator')).toBe(false);
    expect(canBanTarget('moderator', 'admin')).toBe(false);
    expect(canBanTarget('admin', 'member')).toBe(true);
    expect(canBanTarget('admin', 'moderator')).toBe(true);
    expect(canBanTarget('admin', 'admin')).toBe(false);
    expect(canBanTarget('member', 'member')).toBe(false);
  });
});

describe('2. Ban duration logic', () => {
  it('computes 1d, 7d, and permanent ban end dates accurately', () => {
    const base = new Date('2026-05-01T12:00:00.000Z');
    expect(computeBanEndDate('1d', base)).toBe('2026-05-02T12:00:00.000Z');
    expect(computeBanEndDate('7d', base)).toBe('2026-05-08T12:00:00.000Z');
    expect(computeBanEndDate('permanent', base)).toBeNull();
  });

  it('evaluates active, expired, and permanent ban states', () => {
    const now = new Date('2026-05-05T12:00:00.000Z');
    expect(isMemberBanned({ ban: undefined }, now)).toBe(false);
    expect(
      isMemberBanned(
        { ban: { reason: 'Limbaj', bannedBy: 'mod', startedAt: '2026-05-01T00:00:00Z', endsAt: null } },
        now
      )
    ).toBe(true);
    expect(
      isMemberBanned(
        {
          ban: {
            reason: 'Spam',
            bannedBy: 'mod',
            startedAt: '2026-05-04T00:00:00Z',
            endsAt: '2026-05-06T00:00:00Z',
          },
        },
        now
      )
    ).toBe(true);
    expect(
      isMemberBanned(
        {
          ban: {
            reason: 'Expirat',
            bannedBy: 'mod',
            startedAt: '2026-05-01T00:00:00Z',
            endsAt: '2026-05-04T00:00:00Z',
          },
        },
        now
      )
    ).toBe(false);
  });
});

describe('3. Markdown sanitizer (rehype-sanitize)', () => {
  it('strips raw script tags and inline event handlers', () => {
    const dirty = 'Salut <script>alert("xss")</script> <img src="https://example.com/a.png" onerror="alert(1)" />';
    const clean = sanitizeMarkdownToHtml(dirty);
    expect(clean.toLowerCase()).not.toContain('<script');
    expect(clean.toLowerCase()).not.toContain('onerror');
    expect(clean).toContain('Salut');
  });

  it('neutralizes javascript: links while preserving safe https links and formatting', () => {
    const md = '**Bold** și [periculos](javascript:alert(1)) și [sigur](https://csromania.online)';
    const clean = sanitizeMarkdownToHtml(md);
    expect(clean).toContain('<strong>Bold</strong>');
    expect(clean.toLowerCase()).not.toContain('javascript:');
    expect(clean).toContain('href="https://csromania.online"');
  });
});

describe('4. Rate limiters (post cooldown & server submissions)', () => {
  it('blocks posts within the 20 second cooldown and allows afterwards', () => {
    const t0 = 1_700_000_000_000;
    expect(checkPostRateLimit(null, t0)).toEqual({ allowed: true, remainingSeconds: 0 });
    expect(checkPostRateLimit(t0, t0 + 5_000)).toEqual({ allowed: false, remainingSeconds: 15 });
    expect(checkPostRateLimit(t0, t0 + POST_COOLDOWN_MS)).toEqual({ allowed: true, remainingSeconds: 0 });
  });

  it('enforces maximum 3 community server submissions per 24h window', () => {
    const now = 1_700_100_000_000;
    const hour = 3_600_000;

    const twoRecent = [now - 2 * hour, now - 1 * hour];
    expect(checkServerSubmissionLimit(twoRecent, now)).toEqual({
      allowed: true,
      remainingCount: 1,
      retryAfterSeconds: 0,
    });

    const threeRecent = [now - 10 * hour, now - 4 * hour, now - 1 * hour];
    const blocked = checkServerSubmissionLimit(threeRecent, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remainingCount).toBe(0);
    expect(blocked.retryAfterSeconds).toBe(14 * 3600);

    // Old entry outside 24h window should be ignored
    const withExpired = [now - 25 * hour, now - 5 * hour, now - 2 * hour];
    expect(checkServerSubmissionLimit(withExpired, now).allowed).toBe(true);
  });
});

describe('5. IP & port validation + duplicate detection', () => {
  it('rejects private/reserved IPs, localhost, invalid ports, and non-mock public ranges', () => {
    expect(isPrivateOrReservedIpv4('10.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIpv4('127.0.0.1')).toBe(true);
    expect(isPrivateOrReservedIpv4('169.254.1.5')).toBe(true);
    expect(isPrivateOrReservedIpv4('172.16.0.10')).toBe(true);
    expect(isPrivateOrReservedIpv4('172.31.255.1')).toBe(true);
    expect(isPrivateOrReservedIpv4('192.168.1.50')).toBe(true);

    expect(validateServerAddress('10.0.0.1', 27015).valid).toBe(false);
    expect(validateServerAddress('127.0.0.1', 27015).valid).toBe(false);
    expect(validateServerAddress('169.254.10.1', 27015).valid).toBe(false);
    expect(validateServerAddress('172.20.0.1', 27015).valid).toBe(false);
    expect(validateServerAddress('192.168.0.1', 27015).valid).toBe(false);
    expect(validateServerAddress('localhost', 27015).valid).toBe(false);
    expect(validateServerAddress('8.8.8.8', 27015).valid).toBe(false);
    expect(validateServerAddress('203.0.113.50', 0).valid).toBe(false);
    expect(validateServerAddress('203.0.113.50', 70000).valid).toBe(false);
  });

  it('accepts RFC 5737 mock IP ranges unless blocked', () => {
    expect(isAllowedMockIpv4('203.0.113.42')).toBe(true);
    expect(isAllowedMockIpv4('198.51.100.77')).toBe(true);
    expect(validateServerAddress('203.0.113.42', 27015).valid).toBe(true);
    expect(validateServerAddress('198.51.100.77', 9987).valid).toBe(true);
    expect(validateServerAddress('203.0.113.42', 27015, ['203.0.113.42:27015']).valid).toBe(false);
  });

  it('detects duplicate IP:port entries and respects ignoreServerId', () => {
    const list = [
      { id: 'srv-1', name: 'PUB.CSROMANIA.RO', ip: '203.0.113.10', port: 27015 },
      { id: 'srv-2', name: 'SURF.CSROMANIA.RO', ip: '198.51.100.20', port: 27016 },
    ];
    expect(findDuplicateServer(list, '203.0.113.10', 27015)?.id).toBe('srv-1');
    expect(findDuplicateServer(list, '203.0.113.10', 27015, 'srv-1')).toBeUndefined();
    expect(findDuplicateServer(list, '203.0.113.10', 27016)).toBeUndefined();
  });
});

describe('6. Verification transitions, report threshold, offline & inactive thresholds', () => {
  it('generates valid CSRO-XXXX codes and verifies hostname ownership', () => {
    const code = generateVerificationCode(42);
    expect(code).toMatch(/^CSRO-[A-Z2-9]{4}$/);

    const ok = verifyServerHostname(`ARENA.CSROMANIA.RO [${code}]`, code);
    expect(ok.verified).toBe(true);
    expect(ok.nextStatus).toBe('verified');

    const fail = verifyServerHostname('ARENA.CSROMANIA.RO', code);
    expect(fail.verified).toBe(false);
    expect(fail.nextStatus).toBe('under_review');
  });

  it('resets verification to under_review when IP or port changes', () => {
    const unchanged = applyServerAddressEdit(
      { ip: '203.0.113.10', port: 27015, verificationStatus: 'verified', verificationCode: 'CSRO-ABCD' },
      '203.0.113.10',
      27015
    );
    expect(unchanged.requiresReverification).toBe(false);
    expect(unchanged.verificationStatus).toBe('verified');

    const changed = applyServerAddressEdit(
      { ip: '203.0.113.10', port: 27015, verificationStatus: 'verified', verificationCode: 'CSRO-ABCD' },
      '203.0.113.11',
      27015
    );
    expect(changed.requiresReverification).toBe(true);
    expect(changed.verificationStatus).toBe('under_review');
    expect(changed.verificationCode).toMatch(/^CSRO-[A-Z2-9]{4}$/);
  });

  it('hides community servers once 5 open reports are reached', () => {
    expect(shouldHideServerByReports(0)).toBe(false);
    expect(shouldHideServerByReports(4)).toBe(false);
    expect(shouldHideServerByReports(5)).toBe(true);
    expect(shouldHideServerByReports(8)).toBe(true);
  });

  it('marks offline after 3 consecutive failures and inactive after 7 days for community servers', () => {
    const t0 = new Date('2026-05-01T10:00:00.000Z').getTime();
    const fail1 = evaluateServerHealthTick({
      source: 'community',
      consecutiveFailures: 0,
      failedThisTick: true,
      offlineSince: null,
      nowMs: t0,
    });
    expect(fail1.status).toBe('online');
    expect(fail1.consecutiveFailures).toBe(1);

    const fail2 = evaluateServerHealthTick({
      source: 'community',
      consecutiveFailures: 1,
      failedThisTick: true,
      offlineSince: null,
      nowMs: t0,
    });
    expect(fail2.status).toBe('online');
    expect(fail2.consecutiveFailures).toBe(2);

    const fail3 = evaluateServerHealthTick({
      source: 'community',
      consecutiveFailures: 2,
      failedThisTick: true,
      offlineSince: null,
      nowMs: t0,
    });
    expect(fail3.status).toBe('offline');
    expect(fail3.offlineSince).toBe(new Date(t0).toISOString());

    const eightDaysLater = t0 + 8 * 24 * 60 * 60 * 1000;
    const communityInactive = evaluateServerHealthTick({
      source: 'community',
      consecutiveFailures: 3,
      failedThisTick: true,
      offlineSince: fail3.offlineSince,
      nowMs: eightDaysLater,
    });
    expect(communityInactive.status).toBe('inactive');

    // Staff servers stay offline rather than becoming inactive
    const staffOffline = evaluateServerHealthTick({
      source: 'staff',
      consecutiveFailures: 3,
      failedThisTick: true,
      offlineSince: fail3.offlineSince,
      nowMs: eightDaysLater,
    });
    expect(staffOffline.status).toBe('offline');

    // Recovery resets failures and status
    const recovered = evaluateServerHealthTick({
      source: 'community',
      consecutiveFailures: 4,
      failedThisTick: false,
      offlineSince: fail3.offlineSince,
      nowMs: eightDaysLater,
    });
    expect(recovered).toEqual({ status: 'online', consecutiveFailures: 0, offlineSince: null });
  });
});

describe('7. Player-count daily curve (Europe/Bucharest)', () => {
  it('is low during night hours and peaks between 19:00 and 23:00', () => {
    const night = getBucharestDailyCurveFactor(5);
    const afternoon = getBucharestDailyCurveFactor(14);
    const peak = getBucharestDailyCurveFactor(20);
    expect(night).toBeLessThan(0.15);
    expect(afternoon).toBeGreaterThan(night);
    expect(peak).toBeGreaterThan(0.9);
    expect(peak).toBeGreaterThan(afternoon);
  });

  it('bounds computed player counts within [0, maxPlayers]', () => {
    expect(computeTargetPlayerCount(32, 20, 0.5)).toBeLessThanOrEqual(32);
    expect(computeTargetPlayerCount(32, 5, -0.5)).toBeGreaterThanOrEqual(0);
    expect(computeTargetPlayerCount(32, 20, 0)).toBeGreaterThan(computeTargetPlayerCount(32, 4, 0));
  });
});

describe('8. Tournament bracket progression', () => {
  const initialBracket: BracketMatch[] = [
    { id: 'qf-1', round: 1, slot: 0, teamAId: 't1', teamBId: 't2', scoreA: null, scoreB: null, winnerId: null, scheduledAt: '', map: 'de_dust2' },
    { id: 'qf-2', round: 1, slot: 1, teamAId: 't3', teamBId: 't4', scoreA: null, scoreB: null, winnerId: null, scheduledAt: '', map: 'de_inferno' },
    { id: 'sf-1', round: 2, slot: 0, teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: '', map: 'de_nuke' },
    { id: 'final', round: 3, slot: 0, teamAId: null, teamBId: null, scoreA: null, scoreB: null, winnerId: null, scheduledAt: '', map: 'de_mirage' },
  ];

  it('rejects missing scores, negative scores, ties, and unpopulated matches', () => {
    expect(advanceBracketMatch(initialBracket, 'qf-1', null, 10).ok).toBe(false);
    expect(advanceBracketMatch(initialBracket, 'qf-1', -1, 16).ok).toBe(false);
    expect(advanceBracketMatch(initialBracket, 'qf-1', 15, 15).ok).toBe(false);
    expect(advanceBracketMatch(initialBracket, 'sf-1', 16, 10).ok).toBe(false);
  });

  it('advances quarterfinal winners into the semifinal and semifinal winner into final', () => {
    const r1 = advanceBracketMatch(initialBracket, 'qf-1', 16, 12);
    expect(r1.ok).toBe(true);
    expect(r1.matches.find((m) => m.id === 'qf-1')?.winnerId).toBe('t1');
    expect(r1.matches.find((m) => m.id === 'sf-1')?.teamAId).toBe('t1');

    const r2 = advanceBracketMatch(r1.matches, 'qf-2', 9, 16);
    expect(r2.ok).toBe(true);
    expect(r2.matches.find((m) => m.id === 'sf-1')?.teamBId).toBe('t4');

    const r3 = advanceBracketMatch(r2.matches, 'sf-1', 16, 14);
    expect(r3.ok).toBe(true);
    expect(r3.matches.find((m) => m.id === 'final')?.teamAId).toBe('t1');
  });
});

describe('9. RCON (CS 1.6) & ServerQuery (TS3) formatting', () => {
  const csServer = {
    name: 'PUBLIC.CSROMANIA.RO',
    ip: '203.0.113.10',
    port: 27015,
    currentMap: 'de_dust2',
    playersOnline: 2,
    maxPlayers: 32,
    mapPool: ['de_dust2', 'de_inferno', 'de_nuke'],
    playerList: [
      { id: 'p1', name: 'BogdanRO', kills: 18, deaths: 6, score: 36, ping: 22, connectedMinutes: 35, rank: 'Global', team: 'CT' as const },
      { id: 'p2', name: 'Marius_AWP', kills: 14, deaths: 9, score: 28, ping: 31, connectedMinutes: 20, rank: 'Supreme', team: 'T' as const },
    ],
  };

  it('formats CS 1.6 RCON commands and returns mutations', () => {
    const status = executeCs16RconCommand('status', csServer);
    expect(status.output).toContain('hostname:  PUBLIC.CSROMANIA.RO');
    expect(status.output).toContain('map     :  de_dust2');
    expect(status.output).toContain('BogdanRO');

    const mapOk = executeCs16RconCommand('changelevel de_inferno', csServer);
    expect(mapOk.mutation?.currentMap).toBe('de_inferno');

    const mapErr = executeCs16RconCommand('changelevel de_nonexistent', csServer);
    expect(mapErr.level).toBe('error');

    const kick = executeCs16RconCommand('kick BogdanRO', csServer);
    expect(kick.mutation?.kickPlayer).toBe('BogdanRO');

    const say = executeCs16RconCommand('say Bun venit!', csServer);
    expect(say.output).toBe('[ADMIN] Console: Bun venit!');
    expect(say.level).toBe('chat');

    const pwd = executeCs16RconCommand('sv_password mixro', csServer);
    expect(pwd.mutation?.serverPassword).toBe('mixro');

    const maps = executeCs16RconCommand('maps *', csServer);
    expect(maps.output).toContain('de_dust2.bsp');
  });

  it('formats TS3 ServerQuery key=value responses and requires confirmation for serverstop', () => {
    const tsServer = {
      name: 'TS3 CS Romania',
      port: 9987,
      maxPlayers: 64,
      ts3Version: '3.13.7',
      channels: [
        { cid: 1, pid: 0, name: 'Lobby Principal', order: 0, maxClients: 64, passworded: false },
      ],
      clients: [
        { clid: 10, cid: 1, nickname: 'Vlad_RO', away: false, ping: 19, inputMuted: false, outputMuted: false, idleSeconds: 12, group: 'Server Admin' as const },
      ],
    };

    const info = executeTs3ServerQuery('serverinfo', tsServer);
    expect(info.output).toContain('virtualserver_name=TS3\\sCS\\sRomania');
    expect(info.output).toContain('virtualserver_port=9987');
    expect(info.output.endsWith('error id=0 msg=ok')).toBe(true);

    const clients = executeTs3ServerQuery('clientlist', tsServer);
    expect(clients.output).toContain('clid=10 cid=1 client_nickname=Vlad_RO');
    expect(clients.output.endsWith('error id=0 msg=ok')).toBe(true);

    const channels = executeTs3ServerQuery('channellist', tsServer);
    expect(channels.output).toContain('channel_name=Lobby\\sPrincipal');

    const kickOk = executeTs3ServerQuery('clientkick clid=10', tsServer);
    expect(kickOk.mutation?.kickClid).toBe(10);
    expect(kickOk.output).toContain('error id=0 msg=ok');

    const kickMissing = executeTs3ServerQuery('clientkick clid=999', tsServer);
    expect(kickMissing.output).toContain('error id=512');

    const stopUnconfirmed = executeTs3ServerQuery('serverstop', tsServer, false);
    expect(stopUnconfirmed.needsConfirmation).toBe(true);
    expect(stopUnconfirmed.mutation).toBeUndefined();

    const stopConfirmed = executeTs3ServerQuery('serverstop', tsServer, true);
    expect(stopConfirmed.mutation?.stopServer).toBe(true);
    expect(stopConfirmed.output).toContain('error id=0 msg=ok');
  });
});
