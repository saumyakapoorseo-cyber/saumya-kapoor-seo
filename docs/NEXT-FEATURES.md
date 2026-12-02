# Next feature implementation notes

## Added in this iteration

### Content management
- Article persistence model with draft, published and archived states.
- Authenticated article create/list/update endpoints.
- Editors can save drafts; admin/owner roles control publication.
- Public article list/detail endpoints and Next.js journal pages.
- Published article URLs are included in sitemap data.

### Moderation and safety
- Public report, appeal and takedown intake associated with an existing listing.
- Rate-limited case intake.
- Admin case queue with in-review, resolved and dismissed states.
- Resolving a takedown suspends the listing and removes its publication date.
- Public profile page includes a report/takedown request form.

### Audit and operations
- Audit-event model and audit records for listing creation, edits, moderation, article changes and case updates.
- Admin overview counts for published/pending listings, open cases, published articles and audit events.
- Admin pages for article and moderation workflows.

### Listing and SEO improvements
- Category/location dropdowns on listing intake instead of requiring MongoDB IDs.
- Approve/reject actions for pending listings in the admin listing table.
- Profile canonical metadata and ProfilePage structured data.
- Article canonical metadata and article sitemap entries.
- Updated robots, product description and environment documentation.

### Security hardening
- State-changing requests require the configured same-origin `Origin` header.
- Moderation intake is rate limited.
- Existing HTTP-only Mongo-backed sessions, login throttling, Helmet, and role checks are retained.

## Current implementation and launch limitations

The following are implemented in the current source (see `README.md` and `README-VERCEL.md` for setup):

- Optional administrator TOTP MFA enrollment, login challenge, encrypted secrets, one-time recovery codes, and password-confirmed disable.
- Image upload, normalization to WebP, pending review, approval/rejection, and local or private Vercel Blob storage.
- Public privacy request intake, admin verification/review, scoped listing/media erasure, and rejected-media retention sweep.
- Owner-only administrator account management and audit event recording.

Remaining operational work includes making MFA mandatory by policy, distributing rate limits for serverless deployments, retention-protecting audit records, monitoring/alerting, backup and restore drills, media quotas and orphan cleanup, requester authority checks by an approved process, and security, legal/privacy, accessibility and performance reviews. MFA is currently opt-in. Access and correction requests are handled manually; erasure is scoped to a linked listing and its associated media. No full end-to-end suite is included.

## Validation commands

```bash
cd backend && npm install && npm run build
cd ../frontend && npm install && npm run lint && npm run build
```

## Security iteration — administrator MFA (implemented)

- Added RFC 6238 TOTP generation and verification using Node's built-in crypto module; no external OTP service is required. TOTP secrets are encrypted at rest with AES-256-GCM using a separate `MFA_ENCRYPTION_KEY`.
- Added authenticated MFA enrollment with password re-confirmation, an `otpauth://` provisioning URI, and a confirmation step before enabling MFA.
- Login now pauses after password validation for enabled accounts and requires an authenticator token or a single-use recovery code before establishing the authenticated session.
- Generates ten one-time recovery codes at enrollment; only SHA-256 digests are stored, and a used code is removed.
- Added password + current TOTP confirmation before MFA can be disabled.
- Added `/admin/security` settings UI and login challenge UI.
- MFA events are written to the existing audit log.
- Added unit tests for TOTP verification and recovery-code handling.

### MFA operational notes

MFA is currently opt-in per administrator; it is not yet enforced as a mandatory organization-wide policy. Recovery codes must be saved by the administrator when displayed because they cannot be retrieved. There is no email-based account recovery workflow: do not add a password-reset endpoint without a verified email delivery provider, expiring single-use tokens, and audit controls. Owner-assisted recovery should be designed as a separate, explicitly approved process.


## Media upload and moderation iteration (implemented)

- Added authenticated multipart image uploads (JPEG, PNG, WebP only; 4 MB maximum).
- Images are decoded and re-encoded to WebP with EXIF metadata removed, auto-orientation, 2,000 px maximum dimensions, and a 40 MP input-pixel ceiling. Original uploads are never served.
- Media assets are private and pending review by default. Admin/owner users can approve or reject with a required rejection reason.
- Added an admin media-review page with authenticated previews and upload control.
- Public media delivery returns only approved assets, with nosniff and immutable cache headers.
- Files use random UUID names; local development uses `MEDIA_STORAGE_DIR`, while Vercel deployments use private Vercel Blob storage.

### Media deployment requirements and limitations

- Install backend dependencies (`multer`, `sharp`, `@vercel/blob`) and connect a private Vercel Blob store. Local disk is development-only and is not suitable for ephemeral serverless hosting.
- This implements human review, not automated AI/content classification. Do not auto-approve uploads.
- Production deployment still needs malware scanning, storage quotas, orphan cleanup, backup/restore testing, and a formal content policy.
- Connect approved media IDs to listing `portfolioMedia` references as a separate product-flow change; the new upload/review API is available but existing listing create/edit screens still accept existing media references.

## Privacy management and retention iteration (implemented)

- Added public privacy request intake for access, correction and erasure requests.
- Added an admin-only privacy request queue with submitted, verifying, approved, rejected and completed states.
- Approval requires an explicit identity/authority verification flag and a written verification note.
- Added a separate irreversible erasure action, restricted to approved and verified erasure requests that reference an existing listing. It removes the listing and associated media records/files and records an audit event.
- Added a daily retention sweep for rejected media older than `REJECTED_MEDIA_RETENTION_DAYS` (default 90, minimum 30); the sweep removes stored files, media records and stale listing references, then writes a system audit event.
- Added `/privacy-request` and `/admin/privacy` screens and linked the admin queue from the dashboard.

### Privacy workflow limitations
- Access and correction requests are queued for manual handling; this iteration does not automatically generate data exports or edit records on behalf of requesters.
- Erasure is currently scoped to a linked professional listing and its associated media. It does not erase admin accounts, audit events, moderation history or arbitrary contact data. Review applicable legal retention duties and related records before completing requests.
- Identity verification is an operator-recorded assertion, not a remote identity proofing integration. Use an approved secure process outside this form; do not collect identity documents in the public request form.
- Rejected-media cleanup is automated. Test it with a staging database and persistent media backup before enabling in production.


## Vercel deployment iteration

- Express API is exported from `backend/src/server.ts` for Vercel serverless hosting; local development uses `backend/src/dev.ts` to start the listener.
- Next.js frontend uses same-origin `/api/*` rewrites to the backend deployment.
- Private Vercel Blob stores hold normalized media; public delivery is gated by approved database status.
- Rejected-media cleanup runs through a CRON_SECRET-protected Vercel Cron endpoint.
- See `README-VERCEL.md` for two-project deployment setup and environment variables.
