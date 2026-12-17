# Vatsaru Group Trips Security Specification

## Phase 1: Data Invariants
1. All writes require an authenticated user (`request.auth != null`) with a verified email (`request.auth.token.email_verified == true`).
2. A `GroupTrip` document ID must match `^[a-zA-Z0-9_\-]+$` (`6..64` chars), must set `ownerId == request.auth.uid`, and `ownerId` + `createdAt` are immutable once created.
3. Only the owner or a registered collaborator in `/groupTrips/{groupTripId}/members/{uid}` can update a `GroupTrip` itinerary (`name`, `subtitle`, `category`, `days`, `stops`, `updatedAt`).
4. A `GroupMember` doc at `/groupTrips/{groupTripId}/members/{memberId}` requires `memberId == request.auth.uid` on self-join, cannot self-assign `'owner'` unless `request.auth.uid` matches the parent `GroupTrip.ownerId`, and stores zero PII (`email` / `phone`).
5. A `GroupPov` doc at `/groupTrips/{groupTripId}/povs/{povId}` requires the parent `GroupTrip` to exist and the user to be the group owner or member, enforces `authorUid == request.auth.uid`, validates `stance` enum + `comment` (`1..600` chars), and restricts edits/deletes to the author (or group owner for moderation delete).
6. `/users/{userId}/groupRefs/{groupTripId}` is strictly scoped to `request.auth.uid == userId` so no user can enumerate another user's trips.
7. Global `list` on `/groupTrips` is restricted to `resource.data.ownerId == request.auth.uid`; collaborators discover joined trips via their private `/users/{uid}/groupRefs` or join via exact `get` using the invite code.

## Phase 0: The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Create**: Create `/groupTrips/VTS8899A` with `request.auth == null`.
2. **Unverified Email Write**: Create `/groupTrips/VTS8899A` with `request.auth.token.email_verified == false`.
3. **Owner Spoofing**: Create `/groupTrips/VTS8899A` where `ownerId = "other_uid"` while authenticated as `"alice"`.
4. **Shadow Field Injection**: Create `/groupTrips/VTS8899A` including undeclared `"isAdmin": true`.
5. **Client Timestamp Forgery**: Create `/groupTrips/VTS8899A` with `createdAt` set to a past date instead of `request.time`.
6. **ID Poisoning**: Create `/groupTrips/` with an oversized 200-char or symbol-injected ID `"bad$id..."`.
7. **Unbounded Stops/Days DoS**: Update `stops` with >25 items or `days` with >10 items.
8. **Role Escalation in Members**: Join `/groupTrips/VTS8899A/members/bob` with `role: "owner"` when `bob` is not `GroupTrip.ownerId`.
9. **Joining Non-Existent Parent**: Create `/groupTrips/MISSING99/members/bob` when `/groupTrips/MISSING99` does not exist.
10. **Non-Member POV Spam**: Create `/groupTrips/VTS8899A/povs/pov1` by `"mallory"` who is neither `ownerId` nor in `/members`.
11. **POV Author Impersonation / Edit Hijack**: `"mallory"` edits or spoofs `authorUid: "alice"` on a POV.
12. **Cross-User Trip Scraping**: `"bob"` runs `list` on `/users/alice/groupRefs` or `list` on `/groupTrips` without `ownerId == bob`.
