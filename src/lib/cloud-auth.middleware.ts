import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { verifiedAccount } from "./verified-account";

export const attachSupabaseAuth = createMiddleware({ type: "function" }).client(
  async ({ next }) => {
    const { supabase } = await import("@/integrations/supabase/client");
    const { data } = await supabase.auth.getSession();
    return next({
      headers: data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {},
    });
  },
);

export const requireSupabaseAuth = createMiddleware({ type: "function" }).server(
  async ({ next }) => {
    const token = getRequest().headers.get("authorization");
    if (!token?.startsWith("Bearer ")) throw new Error("Please sign in to continue.");
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("Lovable Cloud is not configured.");
    const supabase = createClient<Database>(url, key, {
      global: { headers: { Authorization: token } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getUser(token.slice(7));
    if (error || !verifiedAccount(data.user))
      throw new Error("Verify your email and sign in again.");
    return next({ context: { supabase, userId: data.user!.id } });
  },
);
