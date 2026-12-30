# OptiRoute Console — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Trusted Admin Source**: Admin status is strictly derived from either the bootstrapped verified admin email (`mitendraprasaidrn@gmail.com` with `email_verified == true`) or an existing document in `/admins/{request.auth.uid}`. Client-provided claims or self-declared `role` fields are never trusted.
2. **PII Isolation**: `/operators/{operatorId}` contains operator emails. Non-admin users can only `get` or `list` their own operator record (`resource.data.uid == request.auth.uid`). Blanket `isSignedIn()` reads on `/operators` are strictly forbidden.
3. **No Privilege Escalation**: Non-admin operators cannot create `/admins/*`, modify `/role_policies/*`, or alter their own `role` or `status` inside `/operators/{operatorId}`.
4. **Immutable Audit Trail**: `/audit_logs/{logId}` documents require `incoming().actorUid == request.auth.uid` and `incoming().createdAt == request.time`, and forbid all updates and deletes (`allow update, delete: if false`).
5. **Strict Schema & Size Bounds**: Every document enforces exact key allowlists (`hasAll` + `hasOnly`), regex-validated document IDs (`isValidId`), and explicit `.size()` ceilings on all strings.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Read**: `GET /operators/op1` with `auth == null` -> DENIED.
2. **Unverified Email Admin Spoof**: `PUT /role_policies/viewer` with `email: "mitendraprasaidrn@gmail.com", email_verified: false` -> DENIED.
3. **Self-Promotion to Admin**: `CREATE /admins/{uid}` by non-admin user -> DENIED.
4. **Self Role Escalation**: `UPDATE /operators/{uid}` changing `role` from `"viewer"` to `"super_admin"` by non-admin -> DENIED.
5. **Shadow / Ghost Field Injection**: `CREATE /role_policies/viewer` with extra field `isBypassed: true` -> DENIED (`hasOnly`).
6. **Cross-User PII Read**: Non-admin user reading `/operators/{otherOperatorId}` -> DENIED.
7. **Unscoped List Scrape**: Non-admin querying `/audit_logs` without filtering `actorUid == auth.uid` -> DENIED.
8. **Audit Log Tampering**: `UPDATE /audit_logs/{logId}` even by admin -> DENIED (`allow update: if false`).
9. **Audit Log Deletion**: `DELETE /audit_logs/{logId}` -> DENIED (`allow delete: if false`).
10. **Audit Actor Spoofing**: `CREATE /audit_logs/log1` with `actorUid: "another_uid"` -> DENIED.
11. **Backdated Timestamp Injection**: `CREATE /audit_logs/log1` with client timestamp != `request.time` -> DENIED.
12. **Oversized ID / String Poisoning**: `CREATE /audit_logs/{150-char-invalid-id}` or `summary` > 400 chars -> DENIED.
