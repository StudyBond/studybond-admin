"use client";

import { adminAnalyticsApi } from "@/lib/api/admin-analytics";
import { useQuery } from "@tanstack/react-query";

export function useAdminSignupSources(days?: number, institutionCode?: string) {
  return useQuery({
    queryKey: ["admin", "analytics", "signup-sources", days ?? "all", institutionCode ?? "all"],
    queryFn: () => adminAnalyticsApi.getSignupSources(days, institutionCode),
    staleTime: 60_000,
  });
}
