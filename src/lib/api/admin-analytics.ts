import { apiClient } from "@/lib/api/client";
import type {
  AdminActivityResponse,
  AdminOverviewResponse,
  AdminPremiumInsightsResponse,
  AdminSignupSourcesResponse,
  AdminSystemHealthResponse,
} from "@/lib/api/types";

export const adminAnalyticsApi = {
  getOverview(institutionCode?: string) {
    const search = institutionCode
      ? `?institutionCode=${encodeURIComponent(institutionCode)}`
      : "";
    return apiClient<AdminOverviewResponse>(`/api/admin/analytics/overview${search}`);
  },
  getActivity(days = 7, institutionCode?: string) {
    const search = new URLSearchParams({ days: String(days) });
    if (institutionCode) {
      search.set("institutionCode", institutionCode);
    }
    return apiClient<AdminActivityResponse>(`/api/admin/analytics/activity?${search.toString()}`);
  },
  getPremium(days = 30) {
    return apiClient<AdminPremiumInsightsResponse>(`/api/admin/analytics/premium?days=${days}`);
  },
  /** "How did you hear about StudyBond?" answers. No days = since the card started. */
  getSignupSources(days?: number, institutionCode?: string) {
    const search = new URLSearchParams();
    if (days) search.set("days", String(days));
    if (institutionCode) search.set("institutionCode", institutionCode);
    const query = search.toString();
    return apiClient<AdminSignupSourcesResponse>(
      `/api/admin/analytics/signup-sources${query ? `?${query}` : ""}`,
    );
  },
  getSystemHealth() {
    return apiClient<AdminSystemHealthResponse>(`/api/admin/analytics/system-health`);
  },
};
