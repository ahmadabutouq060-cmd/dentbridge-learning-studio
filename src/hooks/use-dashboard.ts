import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useClinicalAuth } from "./use-clinical-auth";
import { getDashboard } from "@/lib/dentbridge.functions";

export function useDashboardQuery(options: { live?: boolean } = {}) {
  const load = useServerFn(getDashboard);
  const { user } = useClinicalAuth();
  return useSuspenseQuery({
    queryKey: ["dashboard", user?.id],
    queryFn: () => load(),
    refetchInterval: options.live ? 30_000 : false,
    refetchIntervalInBackground: false,
    refetchOnMount: options.live ? "always" : true,
    refetchOnWindowFocus: true,
  });
}
export function useDashboard(options: { live?: boolean } = {}) {
  return useDashboardQuery(options).data;
}
export type Dashboard = ReturnType<typeof useDashboard>;
export type DashboardCase = Dashboard["cases"][number];
