import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-shelfcheck-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

/**
 * Family-prototype gate: the app sends a shared code in x-shelfcheck-key.
 * Stops strangers who find the function URL from spending your AI credits.
 * (A real sign-in replaces this in the public version.)
 */
export function checkAppKey(req: Request): Response | null {
  const expected = Deno.env.get("SHELFCHECK_APP_KEY");
  if (!expected) return json({ error: "Server is missing SHELFCHECK_APP_KEY" }, 500);
  if (req.headers.get("x-shelfcheck-key") !== expected) return json({ error: "Wrong app key" }, 401);
  return null;
}

let admin: SupabaseClient | null = null;
/** Database client with the project's secret key (bypasses row level security; server only). */
export function db(): SupabaseClient {
  if (!admin) {
    const url = Deno.env.get("SUPABASE_URL")!;
    let key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (secretKeys) {
      try {
        const parsed = JSON.parse(secretKeys);
        key = parsed.default ?? Object.values(parsed)[0] ?? key;
      } catch {
        // keep legacy key
      }
    }
    admin = createClient(url, key, { auth: { persistSession: false } });
  }
  return admin;
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
