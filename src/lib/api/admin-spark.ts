import { apiClient } from "@/lib/api/client";
import type {
  AdminSparkDays,
  AdminSparkGrantResult,
  AdminSparkLimitsInput,
  AdminSparkStatus,
  AdminSparkStudent,
  AdminSparkTestResult,
  SuccessEnvelope,
} from "@/lib/api/types";

/**
 * Spark, the AI tutor, admin side: /api/admin/spark.
 *
 * Any admin can read everything, pause Spark and send a test. Switching it
 * back on, the limits, the naira rate and giving credits are superadmin
 * only; the backend refuses the rest with 403.
 */

const BASE = "/api/admin/spark";

async function call<T>(input: string, init?: RequestInit): Promise<T> {
  const envelope = await apiClient<SuccessEnvelope<T>>(input, init);
  return envelope.data;
}

export const adminSparkApi = {
  status() {
    return call<AdminSparkStatus>(BASE);
  },
  days(days: number) {
    return call<AdminSparkDays>(`${BASE}/days?days=${days}`);
  },
  student(userId: number) {
    return call<AdminSparkStudent>(`${BASE}/students/${userId}`);
  },
  pause(reason: string) {
    return call<AdminSparkStatus>(`${BASE}/pause`, { method: "POST", body: JSON.stringify({ reason }) });
  },
  resume() {
    return call<AdminSparkStatus>(`${BASE}/resume`, { method: "POST" });
  },
  setLimits(input: AdminSparkLimitsInput) {
    return call<AdminSparkStatus>(`${BASE}/limits`, { method: "PUT", body: JSON.stringify(input) });
  },
  grant(userId: number, credits: number, note: string) {
    return call<AdminSparkGrantResult>(`${BASE}/grant`, {
      method: "POST",
      body: JSON.stringify({ userId, credits, note }),
    });
  },
  test(message: string) {
    return call<AdminSparkTestResult>(`${BASE}/test`, { method: "POST", body: JSON.stringify({ message }) });
  },
};
