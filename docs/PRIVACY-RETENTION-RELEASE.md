# Privacy and retention milestone

## Delivered
- Public privacy request intake at `/privacy-request`.
- Admin-only request queue at `/admin/privacy`.
- Access, correction and erasure request types.
- Explicit identity/authority verification and verification notes before approval.
- Manual completion for verified access/correction requests.
- Separate irreversible erasure action for approved, verified erasure requests tied to a listing; deletes that listing and linked media files/records and logs an audit event.
- Daily cleanup of rejected media older than the configured retention period (default 90 days, minimum 30 days).

## Configuration
- `REJECTED_MEDIA_RETENTION_DAYS=90`
- `RETENTION_JOBS_ENABLED=true`

## Validation status
- ZIP integrity is checked at packaging time.
- TypeScript compiler was invoked, but full type-check/build is blocked because npm dependencies could not be installed in this environment. Missing package/type declarations cause the compiler diagnostics; do not treat this as a successful build.
- Run backend `npm install && npm run build && npm test` and frontend `npm install && npm run lint && npm run build` in a network-enabled environment.
- Test retention and erasure against a staging database and backed-up media volume before production use.
