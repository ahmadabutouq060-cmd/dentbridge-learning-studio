import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import { refreshLearning } from "@/lib/learning-cache";

describe("Learning cache after creation, grading and review", () => {
  it("awaits refresh of an inactive history/dashboard before returning", async () => {
    const client = new QueryClient();
    let attempts = 1;
    await client.fetchQuery({
      queryKey: ["dashboard", "student-a"],
      queryFn: async () => attempts,
      staleTime: Infinity,
    });
    attempts = 2;
    await refreshLearning(client);
    expect(client.getQueryData(["dashboard", "student-a"])).toBe(2);
    client.clear();
  });
  it("refreshes grade and doctor lists without discarding unrelated account state", async () => {
    const client = new QueryClient();
    let grade = 0;
    await client.fetchQuery({
      queryKey: ["encounter", "attempt-1"],
      queryFn: async () => grade,
      staleTime: Infinity,
    });
    await client.fetchQuery({
      queryKey: ["doctor", "dashboard"],
      queryFn: async () => grade,
      staleTime: Infinity,
    });
    client.setQueryData(["account", "student-a"], { role: "student" });
    grade = 84;
    await refreshLearning(client, "attempt-1");
    expect(client.getQueryData(["encounter", "attempt-1"])).toBe(84);
    expect(client.getQueryData(["doctor", "dashboard"])).toBe(84);
    expect(client.getQueryData(["account", "student-a"])).toEqual({ role: "student" });
    client.clear();
  });
});
