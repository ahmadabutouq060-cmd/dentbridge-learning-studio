import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  query: vi.fn(() => ({ data: { cases: [] } })),
  load: vi.fn(),
}));

vi.mock("@tanstack/react-query", () => ({ useSuspenseQuery: mocks.query }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.load }));
vi.mock("@/lib/dentbridge.functions", () => ({ getDashboard: vi.fn() }));
vi.mock("@/hooks/use-clinical-auth", () => ({
  useClinicalAuth: () => ({ user: { id: "student-a" } }),
}));

import { useDashboard } from "@/hooks/use-dashboard";

describe("case library refresh", () => {
  beforeEach(() => vi.clearAllMocks());

  it("refreshes the open library while the tab is visible", () => {
    expect(useDashboard({ live: true })).toEqual({ cases: [] });
    expect(mocks.query).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKey: ["dashboard", "student-a"],
        refetchInterval: 30_000,
        refetchIntervalInBackground: false,
        refetchOnMount: "always",
        refetchOnWindowFocus: true,
      }),
    );
  });

  it("does not poll other dashboard views by default", () => {
    useDashboard();
    expect(mocks.query).toHaveBeenCalledWith(expect.objectContaining({ refetchInterval: false }));
  });
});
