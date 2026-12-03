# Saumya Kapoor directory

This repository contains a public Next.js website, an Express API, MongoDB-backed directory content, and private Vercel Blob media storage. There is no admin panel, login system, CMS, or approval workflow. Public API records are shown directly on the site; only add information that is ready to be public.

## Public pages

- `/` — directory home and profile search
- `/categories`, `/category/[slug]` — category directory
- `/locations`, `/location/[slug]` — locality directory
- `/profiles/[slug]` — profile details, photos, reviews, and report form
- `/gallery`, `/videos`, `/articles` — public media and editorial pages
- `/privacy-request` — privacy request intake
- `/sitemap.xml`, `/robots.txt` — search engine metadata

## Data and API

The Express API reads the public collections in MongoDB. Records in those collections are public; legacy `isActive`, `draft`, `moderationStatus`, and `approved` fields do not gate visibility. There is no website interface or API for editing content. Manage MongoDB records through your own trusted database tooling, and do not store drafts, private information, or files that should not be public in these collections.

Profile images are represented by `MediaAsset` records linked to a listing. The backend returns same-origin `/api/media/:id` URLs and reads the corresponding private Blob object. All media assets appear in the public gallery. Uploaded video records use `/api/videos/:id/file`; YouTube videos use their `videoId`.

`/api/health` is a liveness endpoint. Other API routes are under `/api/public`, `/api/media`, and `/api/videos`, with privacy/report intake endpoints under `/api/privacy/requests` and `/api/public/cases`.

## Environment

Backend `.env`:

```env
MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/saumya_kapoor?retryWrites=true&w=majority
NODE_ENV=development
BLOB_READ_WRITE_TOKEN=
```

Set `BLOB_READ_WRITE_TOKEN` locally to use the private Vercel Blob store. With no token, local development uses `MEDIA_STORAGE_DIR` (default `backend/uploads`). Vercel uses the connected Blob store or token and never falls back to local disk.

Frontend `.env.local` for two-process local development:

```env
BACKEND_URL=http://localhost:4000
API_INTERNAL_URL=http://localhost:4000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

Browser API calls use relative `/api/...` paths. `frontend/next.config.ts` proxies them to the local backend during local development; the root `vercel.json` routes them to the backend service in production. Same-origin API routing does not require CORS.

## Local development

1. Install dependencies in `backend` and `frontend` with `npm install`.
2. Set the environment variables above and make sure MongoDB is reachable.
3. Run `npm run dev` in `backend`.
4. Run `npm run dev` in `frontend`.

The API seeds the default Bengaluru locality records when it starts. Optional fictional demo records are available only with `LOCAL_DEMO_MODE=true` and a local MongoDB database whose name contains `demo`.

## Deployment

Deploy from the repository root using the Services configuration in `vercel.json`. Set `MONGODB_URI`, `NEXT_PUBLIC_SITE_URL`, and the connected private Blob store credentials in Vercel. See [README-VERCEL.md](./README-VERCEL.md) for deployment details.
