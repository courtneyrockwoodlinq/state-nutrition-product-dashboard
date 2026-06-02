import fs from "node:fs/promises";
import path from "node:path";

// Serve the dashboard HTML directly at the root URL.
// The HTML is self-contained (Chart.js from CDN, inline CSS/JS); edits are
// persisted via /api/roadmap (GET/POST) against Vercel KV.
export async function GET() {
  const filePath = path.join(process.cwd(), "public", "dashboard.html");
  const html = await fs.readFile(filePath, "utf-8");
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
