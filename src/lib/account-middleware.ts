import { createMiddleware } from "@tanstack/react-start";
import { requireSupabaseAuth } from "./cloud-auth.middleware";

/** Signed in and not suspended. Every data function except the account sync uses this. */
export const requireAccount = createMiddleware({ type: "function" })
  .middleware([requireSupabaseAuth])
  .server(async ({ next, context }) => {
    const { assertActive } = await import("./account.server");
    await assertActive(context.userId);
    return next();
  });
