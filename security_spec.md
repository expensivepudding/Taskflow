# TaskFlow Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Owner Isolation**: Every document in `/users/{userId}` and its subcollections (`courses`, `tasks`, `goals`) belongs solely to `userId`. No other authenticated or unauthenticated user can read, list, create, update, or delete another student's documents.
2. **Verified Email Gate**: All reads and writes to private student records (including profile `email` PII) require `request.auth != null && request.auth.uid == userId && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt == request.time` on create and `updatedAt == request.time` on update.
4. **Strict Keys & No Shadow Fields**: Only blueprint-defined keys are accepted on create (`hasAll` + `hasOnly`) and update (`affectedKeys().hasOnly(...)`).
5. **Bounded Payload Sizes**: Every string has an explicit `.size()` bound matching `firebase-blueprint.json`. `subtasks` and `milestones` arrays are capped at 20 items, with first-element type checks when non-empty.
6. **Path ID Hardening**: Single-document operations validate `{userId}`, `{courseId}`, `{taskId}`, and `{goalId}` with `^[a-zA-Z0-9_\-]+$` and max length 128.
7. **Status Transition Integrity**: Goals marked `status: 'completed'` can only be explicitly reopened or kept consistent with target bounds; no arbitrary shadow fields like `isAdmin` or `role` can be injected.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-User Task Read**: User B attempts `GET /users/userA/tasks/task1` -> DENIED.
2. **Unverified Email Spoof**: User A with `email_verified: false` attempts `GET /users/userA` -> DENIED.
3. **OwnerId Spoofing on Create**: User A creates `/users/userA/tasks/task1` with `ownerId: "userB"` -> DENIED.
4. **Shadow Field Injection on Create**: User A creates `/users/userA` with extra `isAdmin: true` -> DENIED.
5. **Shadow Field Update**: User A updates `/users/userA/tasks/task1` adding `verified: true` -> DENIED.
6. **Forged CreatedAt Timestamp**: User A creates `/users/userA/tasks/task1` with client-chosen past `createdAt` -> DENIED.
7. **Mutating Immutable OwnerId**: User A updates `/users/userA/tasks/task1` changing `ownerId` -> DENIED.
8. **Invalid Enum Value**: User A sets `status: "hacked"` or `priority: "urgent"` on a task -> DENIED.
9. **Oversized Title / Notes Poisoning**: User A sets `title` to 500 chars (> 140) or `notes` to 5000 chars (> 2000) -> DENIED.
10. **Unbounded Array Overflow**: User A sets `subtasks` to 25 items (> 20) -> DENIED.
11. **Malformed Document ID Poisoning**: User A writes to `/users/userA/tasks/bad$id%20with!chars` -> DENIED.
12. **Unauthenticated Collection List**: Anonymous caller attempts `LIST /users/userA/tasks` -> DENIED.
