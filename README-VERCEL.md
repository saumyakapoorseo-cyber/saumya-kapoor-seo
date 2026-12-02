# Vercel deployment guide

This repository is deployed as **two Vercel projects** from the same Git repository. This keeps the Next.js site and Express API independently deployable while the browser still calls a same-origin `/api` path through a Next.js rewrite.

## 1. Create managed services

1. Create a MongoDB Atlas cluster and a database user with a strong password. Allow network access from Vercel as appropriate for your Atlas network policy; do not commit credentials.
2. In Vercel, create a **Private** Blob store and connect it to the backend Vercel project. Vercel supplies OIDC credentials (`VERCEL_OIDC_TOKEN` and `BLOB_STORE_ID`) to the connected project; this is preferred to a static token.
3. Generate secrets locally:

```bash
openssl rand -base64 48   # SESSION_SECRET
openssl rand -hex 32      # MFA_ENCRYPTION_KEY (64 hex characters)
openssl rand -base64 48   # CRON_SECRET
```

## 2. Deploy the backend first

1. Import the Git repository as a Vercel project named, for example, `saumya-kapoor-api`.
2. Set **Root Directory** to `backend`.
3. Keep the detected Express framework / default Node.js runtime. Vercel recognizes `src/server.ts` as the Express entry point; it exports the Express app and does not call `listen()`.
4. Add these Production environment variables:
   - `MONGODB_URI`
   - `SESSION_SECRET`
   - `MFA_ENCRYPTION_KEY`
   - `FRONTEND_ORIGINS` (the exact public frontend origin, e.g. `https://your-site.vercel.app`)
   - `CRON_SECRET`
   - The Blob store connection (Vercel OIDC variables should be available automatically; a static `BLOB_READ_WRITE_TOKEN` is optional)
   - Optional first-run `ADMIN_EMAIL` and `ADMIN_PASSWORD` (password minimum 14 characters)
5. Deploy. Verify `https://YOUR-API.vercel.app/api/health` returns `{ "ok": true }`.
6. After the first owner account is created, remove `ADMIN_PASSWORD` from the backend environment and redeploy.

## 3. Deploy the frontend

1. Create a second Vercel project from the same repository, e.g. `saumya-kapoor-web`.
2. Set **Root Directory** to `frontend` and use the Next.js framework preset.
3. Add these environment variables:
   - `BACKEND_URL=https://YOUR-API.vercel.app` (no trailing slash, no `/api` suffix)
   - `API_INTERNAL_URL=https://YOUR-API.vercel.app` (server-side public page fetches)
   - `NEXT_PUBLIC_SITE_URL=https://YOUR-FRONTEND-DOMAIN`
4. Deploy. The Next.js rewrite proxies browser `/api/*` requests to the Express project. This keeps administrator session cookies same-origin in the browser; do not point browser requests directly at the API domain.
5. Set the exact frontend production origin in backend `FRONTEND_ORIGINS`, then redeploy the backend if you changed it.

For Preview deployments, add the exact Preview origin(s) to `FRONTEND_ORIGINS` on the backend if you need authenticated admin testing there. Do not use a broad wildcard origin.

## 4. Vercel Blob media storage

- Create a **Private** Blob store, not a public store. The API uploads normalized WebP files to private storage; the Express delivery route only streams an image when its database record is approved.
- Uploads are capped at 4 MB to leave room below Vercel Function request-body limits. The backend converts valid JPEG/PNG/WebP images to WebP before storage.
- Local disk is used only for local development. Vercel deployments require `BLOB_READ_WRITE_TOKEN`; no uploads are written to ephemeral function filesystems.
- Existing files in an old local `uploads/` directory are not migrated automatically. Re-upload and approve them after deployment, or perform a separately planned migration into the private Blob store.

## 5. Scheduled retention

`backend/vercel.json` registers `/api/cron/retention` once daily at 03:00 UTC. The endpoint requires the `CRON_SECRET` bearer token. Vercel Cron runs on production deployments; test the cleanup function manually in staging before enabling it against production data.

## 6. Local development

- Backend: `cd backend && npm install && cp .env.example .env && npm run dev`
- Frontend: `cd frontend && npm install && cp .env.example .env.local && npm run dev`
- For local media, leave `BLOB_READ_WRITE_TOKEN` unset; local disk storage is used. Configure `MONGODB_URI`, `SESSION_SECRET`, `MFA_ENCRYPTION_KEY`, and `FRONTEND_ORIGINS=http://localhost:3000`.

## 7. Pre-launch checks

- Set all secrets in Vercel Environment Variables, never in Git.
- Use separate MongoDB credentials for production and preview/staging.
- Test login, MFA, logout, admin actions, media upload/review, public image delivery, privacy erasure, and the cron route on a Preview/staging deployment.
- Review Vercel Function logs and MongoDB Atlas metrics after deployment.
- The current Express rate-limit middleware uses in-memory counters, which are per function instance and are not a global distributed limit. Move rate limits to a shared store (e.g. Redis) before relying on them as a production abuse-control boundary.
- Test backup and restore of MongoDB and Blob data. Vercel hosting does not replace application-level backups or privacy/legal review.
