import push from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.90.1";
const headers = {
  "Access-Control-Allow-Origin": "https://queueiq-rushil.vercel.app",
  "Access-Control-Allow-Headers":
    "authorization,apikey,x-client-info,content-type",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};
const response = (status: number) => new Response(null, { status, headers });
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return response(204);
  if (req.method !== "POST") return response(405);
  const jwt = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!jwt) return response(401);
  try {
    const db = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const {
      data: { user },
    } = await db.auth.getUser(jwt);
    if (!user) return response(401);
    const { desk, ticket } = await req.json();
    if (!Number.isInteger(ticket) || !/^[-a-f0-9]{36}$/.test(desk))
      return response(400);
    const { data: sub, error } = await db.rpc("queueiq_dispatch", {
      owner: user.id,
      desk_id: desk,
      ticket,
    });
    if (error) return response(400);
    if (!sub) return response(204);
    const url = new URL(sub.endpoint);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(
        url.hostname,
      )
    )
      return response(400);
    push.setVapidDetails(
      "https://queueiq-rushil.vercel.app",
      Deno.env.get("QUEUEIQ_PUSH_PUBLIC")!,
      Deno.env.get("QUEUEIQ_PUSH_PRIVATE")!,
    );
    await push.sendNotification(
      { endpoint: url.href, keys: sub.keys },
      JSON.stringify({ desk, ticket }),
      { TTL: 90, timeout: 7000, urgency: "high" },
    );
    return response(200);
  } catch {
    return response(502);
  }
});
