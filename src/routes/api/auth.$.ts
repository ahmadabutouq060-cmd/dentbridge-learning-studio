import { createFileRoute } from "@tanstack/react-router";
// Keep the legacy endpoint reachable while all new account flows use Cloud.
export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: ({ request }) => Response.redirect(new URL("/login", request.url), 307),
      POST: () =>
        new Response(
          JSON.stringify({ error: "This sign-in endpoint has moved. Sign in through /login." }),
          {
            status: 410,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          },
        ),
    },
  },
});
