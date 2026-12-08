# GURYASAMO Security Specification

## 1. Data Invariants
1. Only the single administrator can modify `/settings/branding` or `/settings/homepage`.
2. Normal users can never assign themselves `role: "ADMIN"` on `/users/{userId}` or create `/admins/{uid}` documents.
3. Public queries on `/properties` can only list documents whose `status == "Available"`. Pending, Rejected, Rented, or Sold properties require owner or admin authorization.
4. User PII and profiles in `/users/{userId}` are readable and writable only by the owning authenticated user or the administrator.
5. Inquiries in `/inquiries/{inquiryId}` require `userId == request.auth.uid`, valid referenced `propertyId` via `exists()`, and server timestamp `request.time`.
6. All document IDs must satisfy `^[a-zA-Z0-9_\-]+$` and length `<= 128`.
7. All strings and arrays have strict upper size bounds.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Email Spoof**: Request with `email == "kilyanimbaabee@gmail.com"` and `email_verified == false` attempting to update `/settings/branding`. -> **DENIED**.
2. **Self-Promotion to Admin**: Authenticated user creating `/users/{uid}` with `role: "ADMIN"`. -> **DENIED**.
3. **Shadow Ghost Field Injection**: User creating `/inquiries/{id}` with extra field `isAdminApproved: true`. -> **DENIED**.
4. **Cross-Tenant User PII Read**: User A attempting `get` or `list` on `/users/{userB}`. -> **DENIED**.
5. **Cross-Tenant Inquiry Scraping**: User A listing `/inquiries` without `where('userId', '==', uid)`. -> **DENIED**.
6. **ID Poisoning**: Creating `/properties/<1500_char_junk_id>` or ID containing slashes/dots. -> **DENIED**.
7. **Orphaned Inquiry**: Creating an inquiry with a non-existent `propertyId`. -> **DENIED**.
8. **Client-Spoofed Timestamp**: Creating a property with backdated `createdAt` not equal to `request.time`. -> **DENIED**.
9. **Terminal Status Tampering**: Non-admin attempting to update a property whose status is already `Sold` or `Rejected`. -> **DENIED**.
10. **Role Field Escalation on Update**: User updating `/users/{uid}` `affectedKeys` including `role` or `status`. -> **DENIED**.
11. **Unbounded Array / Payload Exhaustion**: Property with `images` array > 12 items or `description` > 4000 chars. -> **DENIED**.
12. **Blanket List Scraping of Pending Properties**: Public user listing `/properties` where `status == "Pending Approval"`. -> **DENIED**.
