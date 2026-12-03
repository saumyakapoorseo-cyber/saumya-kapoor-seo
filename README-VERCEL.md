# Vercel deployment

The repository is configured as one Vercel Services project with a Next.js frontend and Express backend. The root `vercel.json` routes `/api/*` to the backend and all other paths to the frontend. The frontend's `BACKEND_INTERNAL_URL` service binding is injected by Vercel.

## Configure the project

1. Import the repository with its root as the project root and select the Services framework preset.
2. Connect a MongoDB database and add `MONGODB_URI` to the Vercel project environment.
3. Connect a private Vercel Blob store to the project. A `BLOB_READ_WRITE_TOKEN` may be used when a connected store is unavailable.
4. Set `NEXT_PUBLIC_SITE_URL` to the canonical public domain.
5. Deploy. The Express app is exported from `backend/src/server.ts`; local `app.listen()` calls are in separate development entrypoints.

There is no admin panel, authentication system, CMS, or approval workflow. The site displays records from its public MongoDB collections. Add only content and media that are ready to be public. Existing legacy status fields such as `draft`, `isActive`, and `approved` are ignored by the public API.

## API and media

- Browser requests use relative `/api/...` paths. Vercel routes them to the backend, so they are same-origin and do not need CORS configuration.
- Frontend server-side fetches use the Vercel service binding. Do not set `BACKEND_INTERNAL_URL` manually.
- Private Blob objects are served through `/api/media/:id` and `/api/videos/:id/file`; the browser does not access private Blob URLs directly.
- For local development, put `MONGODB_URI` and `BLOB_READ_WRITE_TOKEN` in `backend/.env`. If the token is present, the backend uses Blob locally; without it, it uses local disk.
- The frontend local proxy uses `BACKEND_URL=http://localhost:4000`. Server-side local fetches use `API_INTERNAL_URL=http://localhost:4000`.

## Verify a deployment

Check `GET /api/health`, then check the public category, location, profile, article, gallery, and video API routes. Confirm that MongoDB points to the intended database and that each profile media record has a matching Blob object. Review Vercel function logs for backend errors and Blob access failures.
