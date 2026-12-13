import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesText = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

describe('Firestore Security Rules — Dirty Dozen & Eight Pillars Audit', () => {
  it('enforces rules_version 2 and global default-deny safety net', () => {
    expect(rulesText).toContain("rules_version = '2';");
    expect(rulesText).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('covers every collection declared in firebase-blueprint.json', () => {
    const collections = Object.keys(blueprint.firestore);
    expect(collections.length).toBe(6);
    expect(rulesText).toContain('match /publicProfiles/{userId}');
    expect(rulesText).toContain('match /userPrivate/{userId}');
    expect(rulesText).toContain('match /admins/{userId}');
    expect(rulesText).toContain('match /communityServers/{serverId}');
    expect(rulesText).toContain('match /forumThreads/{threadId}');
    expect(rulesText).toContain('match /posts/{postId}');
  });

  it('blocks Email Spoofing Attack by requiring email_verified == true for bootstrapped admin', () => {
    expect(rulesText).toContain("request.auth.token.email_verified == true");
    expect(rulesText).toMatch(/request\.auth\.token\.email\s*==\s*'[^']+@[^']+'/);
    expect(rulesText).toMatch(/function isBootstrappedAdmin\(\)[\s\S]*isVerifiedUser\(\)[\s\S]*request\.auth\.token\.email/);
  });

  it('blocks Self-Assigned Admin Role and Role Escalation on publicProfiles', () => {
    expect(rulesText).toContain("(incoming().role == 'member' || isAdmin())");
    expect(rulesText).toContain("incoming().role == existing().role");
    expect(rulesText).toContain("hasOnly(['username', 'displayName', 'avatarColor', 'bio', 'updatedAt'])");
  });

  it('isolates PII in userPrivate with owner/admin-only get and no list', () => {
    const privateBlock = rulesText.slice(rulesText.indexOf('match /userPrivate/{userId}'));
    expect(privateBlock).toContain('allow get: if isValidId(userId) && (isOwner(userId) || isAdmin());');
    expect(privateBlock).toContain('allow list: if false;');
  });

  it('blocks Shadow Fields and Value Poisoning via hasAll/hasOnly and isValid* helpers on create & update', () => {
    expect(rulesText).toContain('isValidPublicProfile(incoming(), userId)');
    expect(rulesText).toContain('isValidUserPrivate(incoming(), userId)');
    expect(rulesText).toContain('isValidAdminRecord(incoming(), userId)');
    expect(rulesText).toContain('isValidCommunityServer(incoming(), serverId)');
    expect(rulesText).toContain('isValidForumThread(incoming(), threadId)');
    expect(rulesText).toContain('isValidForumPost(incoming(), threadId, postId)');
  });

  it('blocks Auto-Verify Server Bypass and Terminal State Bypass on communityServers', () => {
    expect(rulesText).toContain("incoming().verificationStatus == 'under_review' && incoming().isPublic == false");
    expect(rulesText).toContain("existing().verificationStatus != 'rejected'");
  });

  it('enforces Master Gate on forumThreads/{threadId}/posts subcollection', () => {
    expect(rulesText).toContain("exists(/databases/$(database)/documents/forumThreads/$(threadId))");
    expect(rulesText).toContain("get(/databases/$(database)/documents/forumThreads/$(threadId)).data.status == 'open'");
  });

  it('enforces Path Variable Hardening (ID Poisoning) and Temporal Integrity (request.time)', () => {
    expect(rulesText).toContain("id.size() <= 128");
    expect(rulesText).toContain("id.matches('^[a-zA-Z0-9_\\\\-]+$')");
    expect(rulesText).toContain('incoming().createdAt == request.time');
    expect(rulesText).toContain('incoming().updatedAt == request.time');
  });

  it('never uses blanket allow list: if isSignedIn()', () => {
    expect(rulesText).not.toMatch(/allow list:\s*if\s*isSignedIn\(\)\s*;/);
    expect(rulesText).not.toMatch(/allow read:\s*if\s*isSignedIn\(\)\s*;/);
  });
});
