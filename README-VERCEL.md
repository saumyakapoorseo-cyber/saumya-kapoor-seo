# Vercel deployment guide

This repository is configured as one Vercel project with two services: a public Next.js frontend and an Express backend exposed under `/api/*`. The frontend uses a service binding for server-side API reads, while browser requests use the same-origin `/api/*` path.

## 1. Configure the Vercel project

1. Import this repository as one Vercel project and keep the repository root as the project root.
2. In **Build and Deployment → Framework Preset**, select **Services**. Services mode requires both this project setting and the root `vercel.json` configuration.
3. The root `vercel.json` defines `backend` and `frontend`, routes `/api/*` to the backend, and routes all other paths to the frontend.
4. The frontend declares a binding to `backend` named `BACKEND_INTERNAL_URL`. Vercel injects this URL at runtime; do not add it to the project environment variables.

## 2. Configure managed services and secrets

1. Create a MongoDB Atlas cluster and database user with a strong password. Allow network access from Vercel according to your Atlas network policy; do not commit credentials.
2. Create a **Private** Vercel Blob store and connect it to this Vercel project. Vercel OIDC credentials are preferred to a static token.
3. Generate secrets locally:

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -hex 32      # MFA_ENCRYPTION_KEY (64 hex characters)
openssl rand -base64 48   # CRON_SECRET
```

4. Add these Production environment variables to the Vercel project:
   - `MONGODB_URI`
   - `SESSION_SECRET`
   - `MFA_ENCRYPTION_KEY`
   - `FRONTEND_ORIGINS` (the exact public project origin, e.g. `https://your-site.vercel.app`)
   - `NEXT_PUBLIC_SITE_URL` (the exact public project origin)
   - `CRON_SECRET`
   - The connected Blob store credentials; a static `BLOB_READ_WRITE_TOKEN` is optional if Vercel OIDC is available
   - Optional first-run `ADMIN_EMAIL` and `ADMIN_PASSWORD` (password minimum 14 characters)

After the first owner account is created, remove `ADMIN_PASSWORD` from the project environment and redeploy. Use separate MongoDB credentials and secrets for Preview deployments. Set `NEXT_PUBLIC_SITE_URL` to the relevant public origin and use exact values in `FRONTEND_ORIGINS`; do not use a broad wildcard.

## 3. Service routing and API calls

- `backend` uses the Express framework with `src/server.ts` as its entrypoint. The Express app handles `/api/*` paths.
- The top-level rewrite routes `/api/(.*)` to `backend` first. Vercel preserves the original request path, so the backend receives `/api/...` unchanged.
- The catch-all rewrite routes `/(.*)` to `frontend`.
- The backend is public only on `/api/*`. The frontend is public on all remaining paths. The internal binding lets frontend server-rendered pages call the backend without hardcoding a host.
- API-dependent pages render at runtime because service bindings are not available during builds. API fetch responses keep their own revalidation windows.
- `frontend/next.config.ts` keeps a localhost API rewrite for the existing two-process local development workflow; it does not add a production rewrite.

## 4. Vercel Blob media storage

- The API stores normalized WebP images in a private Blob store and serves them only after media approval.
- Images are capped at 4 MB to stay under Vercel Function request-body limits.
- Local disk is used only for local development. Existing files in an old local `uploads/` directory are not migrated automatically; re-upload and approve them after deployment or plan a separate private Blob migration.
- Uploaded videos currently pass through the backend upload endpoint. Vercel Function body limits are smaller than the configured local 100 MB limit, so production video uploads larger than the platform limit require a direct-to-Blob upload flow.

## 5. Scheduled retention

The root `vercel.json` registers `/api/cron/retention` daily at 03:00 UTC. That public path is routed to the backend and requires the `CRON_SECRET` bearer token. Vercel Cron runs on production deployments; test the cleanup function manually in staging before enabling it against production data.

## 6. Local development

- Backend: `cd backend && npm install && cp .env.example .env && npm run dev`
- Frontend: `cd frontend && npm install && cp .env.example .env.local && npm run dev`
- To run both services with Vercel's injected binding locally, use `vercel dev` or `vercel dev --local` from the repository root.
- To use the same private Blob store locally, set `BLOB_READ_WRITE_TOKEN` in `backend/.env`; local development automatically uses Blob when the token is present. Without it, local development uses disk storage. Configure `MONGODB_URI`, `SESSION_SECRET`, and `MFA_ENCRYPTION_KEY` as usual.

## 7. Pre-launch checks

- Set secrets in Vercel Environment Variables, never in Git.
- Test login, MFA, logout, admin actions, media upload/review, public image delivery, privacy erasure, and the cron route on a Preview deployment.
- Review Vercel Function logs and MongoDB Atlas metrics after deployment.
- The current Express rate-limit middleware uses per-instance in-memory counters, not a global distributed limit. Move rate limits to a shared store before relying on them as a production abuse-control boundary.
- Test backup and restore of MongoDB and Blob data. Vercel hosting does not replace application-level backups or privacy/legal review.
