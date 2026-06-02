# State Nutrition Dashboard — Vercel deployment

A Next.js 14 wrapper around the State Nutrition Product Space dashboard, hosted on Vercel with edits persisted to Upstash Redis (via Vercel's Marketplace integration).

> **Note:** Vercel deprecated its own KV product in 2025 and moved everyone to Upstash Redis (same backend; same API access; you provision it from the Vercel Marketplace and Vercel auto-wires the credentials).

## What this gives you

- **Public read-only view** at the root URL. Anyone with the link sees the dashboard and the latest saved roadmap.
- **Password-gated edit mode**. Click "Enter edit mode", enter the shared password, then click any step or north star to edit. Add / remove roadmap steps. Changes save to Vercel KV and are visible to every viewer after they refresh.
- **No user accounts**. One shared edit password for the team. Simple by design.
- **Export / Import JSON** as backups (works without edit mode for Export; Import requires edit mode).
- **Reset to defaults** wipes server-saved edits and restores the original roadmap from the source PDF.

## Architecture

```
Browser ──GET /─────────────► Next.js (app/route.js) ─► serves /public/dashboard.html
       ──GET /api/roadmap──► route.js GET ──► Upstash Redis.get("state-nutrition:roadmap")
       ──POST /api/roadmap─► route.js POST ─► auth check ─► Upstash Redis.set(...)
```

- `app/route.js` — serves the dashboard HTML at `/`
- `app/api/roadmap/route.js` — GET (no auth, returns saved JSON) and POST (Bearer auth, saves JSON)
- `public/dashboard.html` — the dashboard, modified to fetch/save via the API instead of localStorage

## One-time setup (≈ 10 minutes)

You need: a GitHub account and a Vercel account (free tier).

### 1. Push this directory to GitHub

```bash
cd vercel-app
git init
git add .
git commit -m "Initial commit"
git branch -M main
# Create an empty repo on github.com first, then:
git remote add origin git@github.com:<your-username>/<repo-name>.git
git push -u origin main
```

### 2. Import into Vercel

1. Go to https://vercel.com/new
2. Import the GitHub repo you just pushed
3. Framework Preset should auto-detect **Next.js** — leave defaults
4. Click **Deploy**. First deploy will succeed but the API will return errors until you add the KV store + env var below.

### 3. Add an Upstash Redis store (via Vercel Marketplace)

Vercel deprecated its own KV product; the supported path is Upstash Redis through the Marketplace.

1. In the Vercel project dashboard, go to the **Storage** tab
2. Click **Browse Marketplace** → search for **Upstash** → choose **Redis**
3. Follow the prompts (sign up for Upstash if needed — free tier is fine) and connect it to this project
4. Vercel will auto-add `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to the project's environment variables

### 4. Add the edit password env var

1. In the Vercel project dashboard, go to **Settings → Environment Variables**
2. Add a new variable:
   - Name: `EDIT_PASSWORD`
   - Value: pick a long random string (e.g. `openssl rand -hex 24`)
   - Apply to: Production, Preview, Development (all three)
3. Click **Save**

### 5. Redeploy

In the Deployments tab, click the most recent deploy → "..." → **Redeploy**. This picks up the new env vars and KV bindings.

### 6. Share

- **View link**: `https://<your-project>.vercel.app/` — send to anyone
- **Edit password**: share via your preferred secure channel (1Password, Bitwarden, Slack DM, etc.) with people who should edit

## Local development

```bash
cd vercel-app
npm install

# Pull the Redis env vars from your Vercel project (run after step 3 above)
npx vercel link        # links this folder to the Vercel project
npx vercel env pull    # writes .env.local with UPSTASH_REDIS_REST_URL etc.

# Add EDIT_PASSWORD to .env.local manually
echo "EDIT_PASSWORD=any-password-you-want-locally" >> .env.local

npm run dev            # http://localhost:3000
```

## Updating the dashboard content

The dashboard's source data (ARR per state, product list, default roadmap steps, etc.) is baked into `public/dashboard.html`. When the underlying Cross-Product Report changes, regenerate the HTML and commit it — Vercel auto-deploys on push.

The roadmap state stored in KV survives dashboard HTML updates (the API key is `state-nutrition:roadmap`). If you want to also reset the saved edits when you push, use the **Reset to defaults** button in the UI.

## Customization notes

- **Read-only deploy** (no editing for anyone): unset `EDIT_PASSWORD` in Vercel env vars. POST requests will return 500.
- **Stricter access** (require password to *view*): wrap the root route in HTTP Basic Auth via a `middleware.js`. Not included by default.
- **Multiple users with attribution**: replace the shared-password model with real auth (NextAuth, Clerk, Auth.js). Out of scope for this starter.
- **Optimistic concurrency**: this starter uses last-write-wins. If two editors save simultaneously, the later one wins. For a team of 3–10 with low edit frequency, this is usually fine. If conflicts become a real problem, add an `If-Match` etag header pattern.

## File map

```
vercel-app/
├── README.md                     ← you are here
├── package.json                  ← Next.js + @upstash/redis
├── next.config.js
├── .env.example                  ← copy to .env.local for dev
├── .gitignore
├── app/
│   ├── route.js                  ← serves dashboard.html at /
│   └── api/
│       └── roadmap/
│           └── route.js          ← GET/POST roadmap state
└── public/
    └── dashboard.html            ← the dashboard (self-contained)
```

## Troubleshooting

- **"Server misconfigured: EDIT_PASSWORD env var is not set"** — Add `EDIT_PASSWORD` in Vercel Settings → Environment Variables and redeploy.
- **"Failed to read roadmap"** — Upstash Redis isn't connected. Re-do step 3, then redeploy.
- **Edits don't appear for other viewers** — Other viewers see the state cached at their last page load. Tell them to click **↻ Refresh** in the toolbar, or hard-refresh the browser tab.
- **Lost the edit password** — Set a new one in Vercel env vars and redeploy. The old password stops working immediately.
