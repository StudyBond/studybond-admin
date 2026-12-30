import type { paths } from "./generated/openapi-types";

type Operation<
  Path extends keyof paths,
  Method extends keyof paths[Path],
> = NonNullable<paths[Path][Method]>;

type JsonResponse<
  Path extends keyof paths,
  Method extends keyof paths[Path],
  Status extends number,
> = Operation<Path, Method> extends { responses: Record<Status, infer Response> }
  ? Response extends { content: { "application/json": infer Body } }
    ? Body
    : never
  : never;

type JsonRequestBody<
  Path extends keyof paths,
  Method extends keyof paths[Path],
> = Operation<Path, Method> extends {
  requestBody: { content: { "application/json": infer Body } };
}
  ? Body
  : never;

type QueryParams<
  Path extends keyof paths,
  Method extends keyof paths[Path],
> = Operation<Path, Method> extends { parameters: { query?: infer Params } }
  ? NonNullable<Params>
  : never;

type PathParams<
  Path extends keyof paths,
  Method extends keyof paths[Path],
> = Operation<Path, Method> extends { parameters: { path: infer Params } }
  ? Params
  : never;

type EnvelopeData<T> = T extends { data: infer Data } ? Data : never;
type WithContract<T, Additional> = T & Additional;
export type SuccessEnvelope<T> = {
  success: true;
  data: T;
};

export type AuthLoginInput = JsonRequestBody<"/api/auth/login", "post">;
export type AuthVerifyOtpInput = JsonRequestBody<"/api/auth/verify-otp", "post">;
type RawAuthLoginResponse = JsonResponse<"/api/auth/login", "post", 200>;
type RawAuthVerifyOtpResponse = JsonResponse<"/api/auth/verify-otp", "post", 200>;
type RawAuthSuccessPayload = Extract<RawAuthLoginResponse, { requiresOTP: false }>;
type RawAuthVerifyOtpSuccessPayload = Extract<
  RawAuthVerifyOtpResponse,
  { requiresOTP: false }
>;
type RawAuthMeResponse = JsonResponse<"/api/auth/me", "get", 200>;

export type AuthUser = WithContract<
  RawAuthSuccessPayload["user"],
  {
    id: number;
    email: string;
    fullName: string;
    isPremium: boolean;
    role: "USER" | "ADMIN" | "SUPERADMIN" | string;
  }
>;
export type AuthSuccessPayload = WithContract<
  RawAuthSuccessPayload,
  { user: AuthUser }
>;
export type AuthOtpChallengePayload = Extract<
  RawAuthLoginResponse,
  { requiresOTP: true }
>;
export type AuthLoginResponse = AuthSuccessPayload | AuthOtpChallengePayload;
export type AuthVerifyOtpResponse =
  | WithContract<RawAuthVerifyOtpSuccessPayload, { user: AuthUser }>
  | {
      message: string;
      requiresOTP?: never;
      user?: never;
    };
export type AuthMeResponse = WithContract<RawAuthMeResponse, { user: AuthUser }>;

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type AdminOverviewResponse = JsonResponse<
  "/api/admin/analytics/overview",
  "get",
  200
>;
export type AdminActivityResponse = JsonResponse<
  "/api/admin/analytics/activity",
  "get",
  200
>;
export type AdminPremiumInsightsResponse = JsonResponse<
  "/api/admin/analytics/premium",
  "get",
  200
>;
export type AdminSignupSourcesResponse = JsonResponse<
  "/api/admin/analytics/signup-sources",
  "get",
  200
>;
export type AdminSystemHealthResponse = JsonResponse<
  "/api/admin/analytics/system-health",
  "get",
  200
>;

export type AdminUserListResponse = JsonResponse<"/api/admin/users", "get", 200>;
export type AdminUser360Response = JsonResponse<"/api/admin/users/{id}/360", "get", 200>;
/** One live board, with this student's use and premium on it. */
export type AdminUserBoard = AdminUser360Response["boards"][number];
export type AdminActionResponse = JsonResponse<"/api/admin/users/{id}/ban", "post", 200>;

export type AdminStepUpRequestResponse = JsonResponse<
  "/api/admin/step-up/request",
  "post",
  200
>;
export type AdminStepUpVerifyResponse = JsonResponse<
  "/api/admin/step-up/verify",
  "post",
  200
>;

export type PremiumUserListResponse = JsonResponse<
  "/api/admin/premium-users",
  "get",
  200
>;
export type PremiumHistoryResponse = JsonResponse<
  "/api/admin/users/{id}/premium/history",
  "get",
  200
>;
export type PremiumCoverageState = PremiumHistoryResponse["currentAccess"];
export type PremiumGrantMutationResponse = JsonResponse<
  "/api/admin/users/{id}/premium/grants",
  "post",
  200
>;
export type PremiumRevokeMutationResponse = JsonResponse<
  "/api/admin/users/{id}/premium/revoke",
  "post",
  200
>;

export type AdminSystemSettingsResponse = JsonResponse<
  "/api/admin/system/settings",
  "get",
  200
>;

export type AdminReportsListEnvelope = JsonResponse<
  "/api/admin/reports/",
  "get",
  200
>;
export type AdminReportsListParams = QueryParams<"/api/admin/reports/", "get">;
export type AdminReportEnvelope = JsonResponse<
  "/api/admin/reports/{reportId}",
  "get",
  200
>;
export type AdminReportStatusPayload = JsonRequestBody<
  "/api/admin/reports/{reportId}/status",
  "patch"
>;
export type AdminReportStatusEnvelope = JsonResponse<
  "/api/admin/reports/{reportId}/status",
  "patch",
  200
>;
export type AdminReportHardDeletePayload = JsonRequestBody<
  "/api/admin/reports/{reportId}/hard-delete",
  "delete"
>;
export type AdminReportDeleteEnvelope = JsonResponse<
  "/api/admin/reports/{reportId}/hard-delete",
  "delete",
  200
>;
export type AdminReportsListResponse = EnvelopeData<AdminReportsListEnvelope>;
export type AdminReportListItem = AdminReportsListResponse["reports"][number];
export type AdminReport = EnvelopeData<AdminReportEnvelope>;
export type AdminReportStatusResult = EnvelopeData<AdminReportStatusEnvelope>;
export type AdminReportDeleteResult = EnvelopeData<AdminReportDeleteEnvelope>;

export type AdminAuditLogsResponse = JsonResponse<"/api/admin/audit-logs", "get", 200>;
export type AdminAuditLogEntry = AdminAuditLogsResponse["logs"][number];

type RawQuestionRecord = JsonResponse<"/api/questions/{id}", "get", 200>;
type RawQuestionListResponse = JsonResponse<"/api/questions/", "get", 200>;
type RawQuestionListItem = RawQuestionListResponse["questions"][number];
type RawBulkUploadResponse = JsonResponse<"/api/questions/bulk", "post", 201>;

export type QuestionPayload = WithContract<JsonRequestBody<"/api/questions/", "post">, { year?: number | null; isFeaturedFree?: boolean }>;
export type QuestionRecord = WithContract<RawQuestionRecord, { year?: number | null; isFeaturedFree?: boolean }>;
export type QuestionListItem = WithContract<
  RawQuestionListItem,
  {
    year?: number | null;
    isFeaturedFree?: boolean;
    /**
     * Where this question matched the search. Only sent when the match is
     * not in the question text, which the row already shows.
     */
    searchMatch?: {
      field: "option" | "explanation" | "notes";
      label: string;
      snippet: string;
      term: string;
    };
  }
>;
/**
 * The list response has to carry the corrected item type, not the raw one.
 * `year` and `isFeaturedFree` are returned by the backend but missing from
 * the generated contract, and `QuestionListItem` already overlays them —
 * it was just never wired in here, so every caller saw the raw shape and
 * had to reach for `any` to read a year off a row.
 */
export type QuestionListResponse = Omit<RawQuestionListResponse, "questions"> & {
  questions: QuestionListItem[];
  /**
   * Only present when a search was made. Optional so an older backend that
   * does not send them still type-checks.
   * - exact: these match the search as typed.
   * - allWords: the phrase found nothing, so these contain every word.
   * - corrected: misspelled words were corrected, then every word matched.
   */
  searchMode?: "exact" | "allWords" | "corrected";
  /** The search after correction, when searchMode is "corrected". */
  correctedTerm?: string;
  /** Other close searches to offer, when searchMode is "corrected". */
  alternativeTerms?: string[];
};
/**
 * Which parts of a question a search looks through. Mirrors the backend's
 * `searchIn` query parameter.
 */
export type QuestionSearchScope =
  | "all"
  | "question"
  | "options"
  | "explanation";

export type QuestionListParams = WithContract<
  QueryParams<"/api/questions/", "get">,
  { year?: number; searchIn?: QuestionSearchScope; reviewStatus?: string }
>;
export type QuestionFacetsResponse = JsonResponse<"/api/questions/facets", "get", 200>;
export type QuestionAssetKind = PathParams<
  "/api/questions/assets/upload/{kind}",
  "post"
>["kind"];
export type QuestionAssetUploadResponse = JsonResponse<
  "/api/questions/assets/upload/{kind}",
  "post",
  201
>;
export type BulkUploadRowError = RawBulkUploadResponse["errors"][number];
/* warnings and institutionCode are newer than the generated contract. They
   are optional so an older backend that does not send them still type-checks. */
export type BulkUploadResponse = RawBulkUploadResponse & {
  warnings?: BulkUploadRowError[];
  /** The board the questions are for. */
  institutionCode?: string | null;
  /** The file names no board and none was chosen. Nothing was saved; ask, then send again. */
  institutionCodeMissing?: boolean;
};

// ── Bulk Upload Batch Tracking ────────────────────────

export type BulkUploadBatch = {
  id: number;
  institutionId: number;
  institutionCode: string;
  uploadedById: number;
  uploaderName: string;
  fileName: string;
  fileHash: string;
  totalRows: number;
  successCount: number;
  errorCount: number;
  questionCount: number;
  status: "COMPLETED" | "FAILED";
  createdAt: string;
};

export type BulkUploadHistoryResponse = {
  batches: BulkUploadBatch[];
  total: number;
};

export type BulkUploadDuplicateCheckResponse = {
  isDuplicate: boolean;
  existingBatch: BulkUploadBatch | null;
};

/** Moving a whole upload to another board. A preview has dryRun true and saved nothing. */
export type BulkUploadBatchMoveResponse = {
  success: true;
  dryRun: boolean;
  message: string;
  batchId: number;
  fileName: string;
  fromInstitutionCode: string;
  toInstitutionCode: string;
  movedCount: number;
  questionIds: number[];
  subjects: Array<{ subject: string; count: number }>;
  years: number[];
  /** Left where they are: deleted since, or already moved one by one. */
  skipped: { deleted: number; elsewhere: number };
  warnings: string[];
};

export type AdminNotificationPriority = "LOW" | "DEFAULT" | "HIGH" | "URGENT";
export type AdminNotificationAudience = "ALL" | "PREMIUM" | "FREE";
export type AdminNotificationAnnouncementsFilter =
  | "all"
  | "scheduled"
  | "active"
  | "expired"
  | "cancelled";

/** Where tapping a notice goes in the student app. */
export type AdminNoticeOpens = "home" | "duel" | "plan" | "league" | "streak" | "link";

export type AdminNotificationAnnouncement = {
  id: string;
  title: string;
  body: string;
  /** A screen name, "link", or null for nowhere. */
  opens: string | null;
  /** With opens "link": a StudyBond path or an outside https address. */
  link: string | null;
  /** The button text for a link; null means "Open the link". */
  linkLabel: string | null;
  priority: AdminNotificationPriority;
  targetAudience: AdminNotificationAudience;
  institutionId: number | null;
  institutionCode: string | null;
  institutionName: string | null;
  verifiedOnly: boolean;
  /** "Also send as an alert". */
  sendAsAlert: boolean;
  alertsQueuedAt: string | null;
  startAt: string;
  expiresAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdByAdminId: number;
};

export type AdminNotificationAnnouncementsList = {
  items: AdminNotificationAnnouncement[];
  pagination: PaginationMeta;
  /** When the last announcement alert went out. */
  lastAlertAt: string | null;
};

export type AdminNotificationAnnouncementMutation = {
  announcement: AdminNotificationAnnouncement;
};

export type AdminCreateNotificationAnnouncementPayload = {
  title: string;
  body: string;
  opens?: AdminNoticeOpens | null;
  /** With opens "link". */
  link?: string;
  linkLabel?: string | null;
  targetAudience: AdminNotificationAudience;
  institutionCode?: string | null;
  verifiedOnly: boolean;
  sendAsAlert: boolean;
  startAt?: string;
  expiresAt?: string | null;
};

/* ── Alerts on phones and laptops: the pause button ───────────── */

export type AdminAlertPerson = { id: number; name: string } | null;

export type AdminAlertStatus = {
  paused: { at: string; by: AdminAlertPerson } | null;
  sentLastHour: number;
  /** Alerts waiting to go out (held while paused). */
  waiting: number;
  failedToday: number;
  oldestWaitingAt: string | null;
  newestWaitingAt: string | null;
  waitingOlderThanHour: number;
  devicesWithAlerts: number;
  lastNoticeAlertAt: string | null;
  history: Array<{ action: "PAUSED" | "RESUMED"; at: string; by: AdminAlertPerson; dropped: number | null }>;
};

/* ── Institution and subject configuration ────────────────────── */

export type AdminInstitutionListResponse = JsonResponse<
  "/api/admin/institutions",
  "get",
  200
>;
export type AdminInstitutionDetailResponse = JsonResponse<
  "/api/admin/institutions/{id}",
  "get",
  200
>;
export type AdminInstitutionConfigMutationResponse = JsonResponse<
  "/api/admin/institutions/{id}/exam-config",
  "patch",
  200
>;
export type AdminInstitutionSubjectsMutationResponse = JsonResponse<
  "/api/admin/institutions/{id}/subjects",
  "put",
  200
>;
export type AdminSubjectCatalogueResponse = JsonResponse<
  "/api/admin/subjects",
  "get",
  200
>;
export type AdminSubjectMutationResponse = JsonResponse<
  "/api/admin/subjects",
  "post",
  200
>;

export type AdminInstitutionExamConfigInput = JsonRequestBody<
  "/api/admin/institutions/{id}/exam-config",
  "patch"
>;
export type AdminInstitutionSubjectsInput = JsonRequestBody<
  "/api/admin/institutions/{id}/subjects",
  "put"
>;
export type AdminCreateSubjectInput = JsonRequestBody<"/api/admin/subjects", "post">;
export type AdminUpdateSubjectInput = JsonRequestBody<
  "/api/admin/subjects/{id}",
  "patch"
>;

/** One row of the institution list. */
export type AdminInstitutionListItem =
  AdminInstitutionListResponse["institutions"][number];
/** One subject as a single institution uses it. */
export type AdminInstitutionSubject =
  AdminInstitutionDetailResponse["subjects"][number];
/** One subject in the shared catalogue. */
export type AdminSubjectCatalogueItem =
  AdminSubjectCatalogueResponse["subjects"][number];

/* ── Aspiring-course catalogue ────────────────────────────────── */

type RawCourseSuggestionsEnvelope = JsonResponse<
  "/api/courses/suggestions",
  "get",
  200
>;
type RawAdminCoursesListEnvelope = JsonResponse<"/api/admin/courses/", "get", 200>;
type RawAdminCourseMutationEnvelope = JsonResponse<
  "/api/admin/courses/",
  "post",
  201
>;
type RawAdminCourseUpdateEnvelope = JsonResponse<
  "/api/admin/courses/{courseId}",
  "patch",
  200
>;
type RawAdminUnmatchedCoursesEnvelope = JsonResponse<
  "/api/admin/courses/unmatched",
  "get",
  200
>;
type RawAdminPromoteCourseSuggestionEnvelope = JsonResponse<
  "/api/admin/courses/promote",
  "post",
  200
>;

export type CourseSuggestionsResponse = EnvelopeData<RawCourseSuggestionsEnvelope>;
export type AdminCoursesListResponse = EnvelopeData<RawAdminCoursesListEnvelope>;
export type AdminCourseMutationResponse =
  EnvelopeData<RawAdminCourseMutationEnvelope>;
export type AdminCourseUpdateResponse = EnvelopeData<RawAdminCourseUpdateEnvelope>;
export type AdminUnmatchedCoursesResponse =
  EnvelopeData<RawAdminUnmatchedCoursesEnvelope>;
export type AdminPromoteCourseSuggestionResponse =
  EnvelopeData<RawAdminPromoteCourseSuggestionEnvelope>;

export type AdminCreateCourseInput = JsonRequestBody<"/api/admin/courses/", "post">;
export type AdminUpdateCourseInput = JsonRequestBody<
  "/api/admin/courses/{courseId}",
  "patch"
>;
export type AdminPromoteCourseSuggestionInput = JsonRequestBody<
  "/api/admin/courses/promote",
  "post"
>;

/** One course in the catalogue. */
export type AdminCourseItem = AdminCoursesListResponse["courses"][number];
/** One free-text aspiringCourse value that matches no course today. */
export type AdminUnmatchedCourseValue =
  AdminUnmatchedCoursesResponse["values"][number];

/**
 * The bulk review-status endpoint is new enough that the vendored
 * openapi-types.d.ts snapshot does not carry it yet, so these are declared
 * directly rather than derived through WithContract — matching the backend
 * contract in questions.types.ts by hand until the next sync.
 */
export type BulkReviewStatusUpdateInput = {
  questionIds: number[];
  reviewStatus: "DRAFT" | "VERIFIED" | "PUBLISHED";
};

export type BulkReviewStatusUpdateResponse = {
  success: true;
  message: string;
  updatedCount: number;
  questionIds: number[];
  /** Left unpublished because their picture is not on yet. Optional for an older backend. */
  skippedIds?: number[];
};

export type PictureSummary = JsonResponse<"/api/pictures/summary", "get", 200>;
export type PictureList = JsonResponse<"/api/pictures/", "get", 200>;
export type PictureTask = PictureList["tasks"][number];
export type PictureStrength = "light" | "normal" | "strong";
export type PictureMaker = PictureTask["maker"];
/** A picture still to come for a question, as the question list sends it. */
export type OpenPicture = NonNullable<QuestionRecord["openPictures"]>[number];
export type HandwritingSheet = JsonResponse<"/api/pictures/handwriting-sheet", "get", 200>;

/* Spark, the AI tutor (admin). */
export type AdminSparkStatus = JsonResponse<"/api/admin/spark/", "get", 200>["data"];
export type AdminSparkHistoryItem = AdminSparkStatus["history"][number];
export type AdminSparkPremiumPlan = AdminSparkStatus["premiumPlans"][number];
export type AdminSparkDays = JsonResponse<"/api/admin/spark/days", "get", 200>["data"];
export type AdminSparkDay = AdminSparkDays["days"][number];
export type AdminSparkStudent = JsonResponse<"/api/admin/spark/students/{userId}", "get", 200>["data"];
export type AdminSparkLimitsInput = JsonRequestBody<"/api/admin/spark/limits", "put">;
export type AdminSparkTestResult = JsonResponse<"/api/admin/spark/test", "post", 200>["data"];
export type AdminSparkGrantResult = JsonResponse<"/api/admin/spark/grant", "post", 200>["data"];

/* Spark credit packs. */
export type AdminSparkPacks = JsonResponse<"/api/admin/spark/packs", "get", 200>["data"];
export type AdminSparkPack = AdminSparkPacks["packs"][number];
export type AdminSparkPackChange = JsonRequestBody<"/api/admin/spark/packs/{id}", "patch">;
export type AdminSparkPackPayments = JsonResponse<"/api/admin/spark/packs/payments", "get", 200>["data"];
export type AdminSparkPackPayment = AdminSparkPackPayments["payments"][number];
export type AdminSparkPackPaymentsQuery = QueryParams<"/api/admin/spark/packs/payments", "get">;
export type AdminSparkPackTotals = JsonResponse<"/api/admin/spark/packs/totals", "get", 200>["data"];

/* What Spark knows. Written by hand until the generated contract has these. */
export type AdminSparkEditor = { id: number; name: string };
export type AdminSparkTopic = {
  id: number;
  slug: string;
  title: string;
  body: string;
  position: number;
  hidden: boolean;
  updatedAt: string;
  updatedBy: AdminSparkEditor | null;
};
export type AdminSparkNewsStatus = "DRAFT" | "LIVE" | "TAKEN_OFF";
export type AdminSparkNews = {
  id: number;
  title: string;
  fact: string;
  boardCode: string | null;
  sourceUrl: string | null;
  /** YYYY-MM-DD */
  lastDay: string;
  status: AdminSparkNewsStatus;
  ended: boolean;
  needsCheck: boolean;
  checkedAt: string | null;
  updatedAt: string;
  updatedBy: AdminSparkEditor | null;
};
export type AdminSparkBoard = { code: string; name: string };
export type AdminSparkFillIn = { name: "premium_price" | "premium_daily_credits"; now: string };
export type AdminSparkKnowledge = {
  topics: AdminSparkTopic[];
  news: AdminSparkNews[];
  boards: AdminSparkBoard[];
  fillIns: AdminSparkFillIn[];
};
export type AdminSparkTopicVersion = {
  id: number;
  title: string;
  body: string;
  savedAt: string;
  savedBy: AdminSparkEditor | null;
};
export type AdminSparkTopicInput = { title: string; body: string };
export type AdminSparkTopicUpdate = AdminSparkTopicInput & { hidden: boolean; updatedAt: string };
export type AdminSparkNewsInput = {
  title: string;
  fact: string;
  boardCode: string | null;
  sourceUrl: string | null;
  lastDay: string;
  live: boolean;
  checked: boolean;
};
