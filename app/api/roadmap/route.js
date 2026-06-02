import { Redis } from "@upstash/redis";

// Don't run Redis route logic at build time (env vars only exist at runtime).
export const dynamic = "force-dynamic";

// Lazy Redis client — instantiated on first request, not at build time.
// Reads UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN, which Vercel
// auto-populates when you add an Upstash Redis integration from the Marketplace.
let _redis = null;
function getRedis() {
  if (!_redis) _redis = Redis.fromEnv();
  return _redis;
}

const KV_KEY = "state-nutrition:roadmap";

// GET /api/roadmap → returns the saved roadmap edits (or empty object if none yet)
export async function GET() {
  try {
    const data = (await getRedis().get(KV_KEY)) || {};
    return Response.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return Response.json(
      { error: "Failed to read roadmap", detail: String(err.message || err) },
      { status: 500 }
    );
  }
}

// POST /api/roadmap → saves the full roadmap state
// Auth: requires `Authorization: Bearer <EDIT_PASSWORD>` header.
// Body: JSON object of shape { [productKey]: { steps: string[], northstar: string } }
export async function POST(request) {
  const expected = process.env.EDIT_PASSWORD;
  if (!expected) {
    return Response.json(
      { error: "Server misconfigured: EDIT_PASSWORD env var is not set" },
      { status: 500 }
    );
  }

  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (token !== expected) {
    return Response.json({ error: "Invalid edit password" }, { status: 401 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Body must be valid JSON" }, { status: 400 });
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return Response.json({ error: "Body must be a JSON object" }, { status: 400 });
  }
  for (const [k, v] of Object.entries(body)) {
    if (!v || typeof v !== "object") {
      return Response.json({ error: `Invalid entry for ${k}` }, { status: 400 });
    }
    if (!Array.isArray(v.steps) || !v.steps.every(s => typeof s === "string")) {
      return Response.json({ error: `Entry ${k} missing valid steps[]` }, { status: 400 });
    }
    if (typeof v.northstar !== "string") {
      return Response.json({ error: `Entry ${k} missing valid northstar string` }, { status: 400 });
    }
  }

  try {
    await getRedis().set(KV_KEY, body);
    return Response.json({ ok: true, savedAt: new Date().toISOString() });
  } catch (err) {
    return Response.json(
      { error: "Failed to save roadmap", detail: String(err.message || err) },
      { status: 500 }
    );
  }
}
