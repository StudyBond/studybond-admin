import { apiClient } from "@/lib/api/client";
import type {
  AdminSparkDays,
  AdminSparkGrantResult,
  AdminSparkKnowledge,
  AdminSparkLimitsInput,
  AdminSparkNews,
  AdminSparkNewsInput,
  AdminSparkStatus,
  AdminSparkStudent,
  AdminSparkTestResult,
  AdminSparkTopic,
  AdminSparkTopicInput,
  AdminSparkTopicUpdate,
  AdminSparkTopicVersion,
  SuccessEnvelope,
} from "@/lib/api/types";

/**
 * Spark, the AI tutor, admin side: /api/admin/spark.
 *
 * Any admin can read everything, pause Spark and send a test. Switching it
 * back on, the limits, the naira rate and giving credits are superadmin
 * only; the backend refuses the rest with 403.
 *
 * What Spark knows: the guide is superadmin only to change. Any admin can
 * write and delete news drafts; everything else about news is superadmin only.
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
  knowledge() {
    return call<AdminSparkKnowledge>(`${BASE}/knowledge`);
  },
  addTopic(input: AdminSparkTopicInput) {
    return call<AdminSparkTopic>(`${BASE}/knowledge/topics`, { method: "POST", body: JSON.stringify(input) });
  },
  saveTopic(id: number, input: AdminSparkTopicUpdate) {
    return call<AdminSparkTopic>(`${BASE}/knowledge/topics/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  topicVersions(id: number) {
    return call<AdminSparkTopicVersion[]>(`${BASE}/knowledge/topics/${id}/versions`);
  },
  restoreTopic(id: number, versionId: number, updatedAt: string) {
    return call<AdminSparkTopic>(`${BASE}/knowledge/topics/${id}/restore`, {
      method: "POST",
      body: JSON.stringify({ versionId, updatedAt }),
    });
  },
  addNews(input: AdminSparkNewsInput) {
    return call<AdminSparkNews>(`${BASE}/knowledge/news`, { method: "POST", body: JSON.stringify(input) });
  },
  saveNews(id: number, input: AdminSparkNewsInput & { updatedAt: string }) {
    return call<AdminSparkNews>(`${BASE}/knowledge/news/${id}`, { method: "PUT", body: JSON.stringify(input) });
  },
  async newsStillTrue(id: number) {
    await apiClient(`${BASE}/knowledge/news/${id}/checked`, { method: "POST" });
  },
  async takeNewsOff(id: number) {
    await apiClient(`${BASE}/knowledge/news/${id}/take-off`, { method: "POST" });
  },
  async deleteNews(id: number) {
    await apiClient(`${BASE}/knowledge/news/${id}`, { method: "DELETE" });
  },
};
