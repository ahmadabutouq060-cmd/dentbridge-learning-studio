import type { QueryClient } from "@tanstack/react-query";

/** Refresh inactive lists as well, before navigating back to them. */
export async function refreshLearning(client: QueryClient, encounterId?: string) {
  const keys: readonly unknown[][] = [
    ["dashboard"],
    ["doctor"],
    ["learning"],
    ...(encounterId ? [["encounter", encounterId]] : []),
  ];
  await Promise.all(
    keys.map((queryKey) => client.invalidateQueries({ queryKey, refetchType: "all" })),
  );
}
