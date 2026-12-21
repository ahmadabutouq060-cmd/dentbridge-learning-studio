import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getDashboard } from "@/lib/dentbridge.functions";

export function useDashboard() {
  const load = useServerFn(getDashboard);
  return useSuspenseQuery({ queryKey: ["dashboard"], queryFn: () => load() }).data;
}
export type Dashboard = ReturnType<typeof useDashboard>;
export type DashboardCase = Dashboard["cases"][number];
