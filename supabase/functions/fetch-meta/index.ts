// Admin-only helper: fetch a job posting and return its title and company from
// og tags or <title>. Any failure returns {} so the form falls back to manual entry.
// Deploy: supabase functions deploy fetch-meta
// Secret: supabase secrets set OWNER_ID=<your auth user id>

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();

function meta(html: string, prop: string) {
  const a = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)`, "i"));
  const b = html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`, "i"));
  return decode((a || b)?.[1] ?? "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    // Ask Supabase Auth who the caller is; a plain fetch keeps the function small.
    const who = await fetch(`${Deno.env.get("SUPABASE_URL")}/auth/v1/user`, {
      headers: { Authorization: req.headers.get("Authorization") ?? "", apikey: req.headers.get("apikey") ?? "" },
      signal: AbortSignal.timeout(5000),
    });
    const user = who.ok ? await who.json() : null;
    if (!user || user.id !== Deno.env.get("OWNER_ID")) return reply({ error: "forbidden" }, 403);

    const { url } = await req.json();
    const u = new URL(url);
    if (u.protocol !== "https:" || /^(localhost|127\.|10\.|192\.168\.|169\.254\.|\[)/.test(u.hostname)) return reply({});

    const res = await fetch(u, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; ReferralTracker/1.0)" },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return reply({});
    const html = (await res.text()).slice(0, 300_000);
    const title = meta(html, "og:title") || decode(html.match(/<title[^>]*>([^<]*)/i)?.[1] ?? "");
    // Bot checks and error pages (Cloudflare, Akamai, etc.) are not job titles.
    if (/just a moment|attention required|access denied|security check|are you a robot|captcha|forbidden|not found|^error/i.test(title)) {
      return reply({});
    }
    const company = meta(html, "og:site_name");
    return reply({ title: title.slice(0, 200), company: company.slice(0, 100) });
  } catch {
    return reply({});
  }
});
