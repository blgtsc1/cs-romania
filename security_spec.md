# Security Specification — CS Romania Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All unmatched Firestore paths are strictly denied (`allow read, write: if false;`).
2. **PII Split Collection Isolation**: User email addresses and private preferences reside solely in `/userPrivate/{userId}` and can only be read or mutated by the owning verified user or an admin. `/publicProfiles/{userId}` contains zero PII.
3. **No Self-Assigned Roles**: Regular users creating `/publicProfiles/{userId}` can only set `role == 'member'` and cannot alter `role` during updates. Admin elevation requires either the verified bootstrapped admin email configured in `firestore.rules` (with `email_verified == true`) or an existing record in `/admins/{uid}`.
4. **Master Gate on Forum Replies**: Creating or updating a post in `/forumThreads/{threadId}/posts/{postId}` fetches the parent `/forumThreads/{threadId}` document and requires `status == 'open'` (unless actor is admin).
5. **Terminal State Locking**: Locked threads (`status == 'locked'`) and rejected community servers (`verificationStatus == 'rejected'`) cannot be edited by regular users; only admins can override terminal states.
6. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` fields must equal `request.time` on creation/update; `createdAt`, `uid`, `ownerId`, and `authorId` are immutable after creation; all strings and lists have strict `.size()` caps and regex ID checks.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Be Denied)
1. **Self-Assigned Admin Role (`publicProfiles` create)**: Member creates `/publicProfiles/{uid}` with `{ role: "admin" }`.
2. **Role Escalation Update (`publicProfiles` update)**: Member updates own profile adding `role: "moderator"`.
3. **Shadow Ghost Field (`publicProfiles` create)**: Verified user sends `{ ...validProfile, isVerifiedStaff: true }`.
4. **Email Spoofing Admin Bypass**: Unverified token (`email: "admin@csromania.online"`, `email_verified: false`) attempts admin write to `/admins/{uid}`.
5. **PII Cross-User Read (`userPrivate` get)**: User A attempts `get` on `/userPrivate/{userB}`.
6. **PII Collection Scraping (`userPrivate` list)**: Any user attempts `list` on `/userPrivate`.
7. **Identity Spoofing Server Creation (`communityServers` create)**: User A creates server with `ownerId: "userB"`.
8. **Auto-Verify Server Bypass (`communityServers` create)**: Member submits server with `verificationStatus: "verified"` and `isPublic: true`.
9. **Terminal State Bypass (`communityServers` update)**: Owner edits a server whose `verificationStatus` is `"rejected"`.
10. **ID Poisoning (`communityServers` create)**: Attacker uses a 200-char or invalid-character document ID (`../admin`).
11. **Master Gate Bypass (`forumThreads/{id}/posts` create)**: Member posts a reply to a thread whose parent document has `status: "locked"`.
12. **Timestamp Tampering & Value Poisoning (`forumThreads` update)**: Author updates thread with client-spoofed `createdAt` or a 20,000-character `title` / boolean `title`.
