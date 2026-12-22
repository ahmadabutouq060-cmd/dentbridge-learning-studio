import { IdentityServiceClient } from "@lovableapis/identity";

import { lovable } from "@/integrations/lovable.server";

let identity: IdentityServiceClient | null = null;

/** The account system of this app. Callers check the caller's role before using it. */
export function getIdentity(): IdentityServiceClient {
  identity ??= new IdentityServiceClient({
    accessTokenProvider: lovable.auth.service.accessTokenProvider({
      resource: "https://identity.lovableapis.com",
    }),
  });
  return identity;
}
