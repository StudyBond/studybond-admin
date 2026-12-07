"use client";

import { useState } from "react";
import { Megaphone, MessageSquareText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { CustomSelect } from "@/components/ui/custom-select";
import { DataTable, type Column } from "@/components/ui/data-table";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { StatCardSkeleton } from "@/components/ui/skeleton";
import { StatCard, StatGrid } from "@/components/ui/stat-card";
import { useAdminSignupSources } from "@/features/analytics/hooks/use-admin-signup-sources";
import { useAdminInstitutions } from "@/features/institutions/hooks/use-admin-institutions";
import type { AdminSignupSourcesResponse } from "@/lib/api/types";
import { formatDateTime, formatInteger } from "@/lib/utils/format";

/**
 * "How did you hear about StudyBond?" (decided 2026-12-07). New students
 * answer it once on a card after sign-up. This page counts the answers and,
 * for each one, how many of those students have paid for premium, so the
 * video channels are judged by students who pay, not by views.
 */

type AnswerRow = AdminSignupSourcesResponse["answers"][number];
type OtherRow = AdminSignupSourcesResponse["otherTexts"][number];

const ANSWER_LABELS: Record<AnswerRow["answer"], string> = {
  TIKTOK: "TikTok",
  YOUTUBE: "YouTube",
  WHATSAPP: "WhatsApp",
  INSTAGRAM: "Instagram",
  FACEBOOK: "Facebook",
  X: "X (Twitter)",
  GOOGLE: "Google search",
  FRIEND: "A friend told me",
  SCHOOL: "My school or teacher",
  OTHER: "Other",
};

const WINDOWS = [
  { value: "7", label: "Last 7 days" },
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
  { value: "all", label: "Since the card started" },
];

function percent(part: number, whole: number) {
  if (!whole) return "–";
  return `${Math.round((part / whole) * 100)}%`;
}

export default function SignupSourcesPage() {
  const [windowValue, setWindowValue] = useState("all");
  const [board, setBoard] = useState("all");
  const days = windowValue === "all" ? undefined : Number(windowValue);
  const query = useAdminSignupSources(days, board === "all" ? undefined : board);
  const institutions = useAdminInstitutions();
  const data = query.data;

  const boardOptions = [
    { value: "all", label: "All boards" },
    ...(institutions.data?.institutions ?? [])
      .filter((item) => item.isActive)
      .map((item) => ({ value: item.code, label: `${item.code} · ${item.name}` })),
  ];

  const answered = data?.totals.answered ?? 0;

  const answerColumns: Column<AnswerRow>[] = [
    {
      key: "answer",
      header: "Answer",
      primary: true,
      cell: (row) => ANSWER_LABELS[row.answer] ?? row.answer,
    },
    {
      key: "students",
      header: "Students",
      numeric: true,
      cell: (row) => formatInteger(row.students),
    },
    {
      key: "share",
      header: "Share of answers",
      numeric: true,
      cell: (row) => percent(row.students, answered),
    },
    {
      key: "paid",
      header: "Paid for premium",
      numeric: true,
      cell: (row) => formatInteger(row.premiumBuyers),
    },
    {
      key: "paidRate",
      header: "Of them, paid",
      numeric: true,
      cell: (row) => percent(row.premiumBuyers, row.students),
    },
  ];

  const otherColumns: Column<OtherRow>[] = [
    {
      key: "text",
      header: "What they typed",
      primary: true,
      cell: (row) => <span className="break-words">{row.text}</span>,
    },
    {
      key: "when",
      header: "Answered",
      width: "12rem",
      cell: (row) => <span className="sb-nums">{formatDateTime(row.answeredAt)}</span>,
    },
  ];

  return (
    <div className="sb-enter space-y-6 pb-2">
      <PageHeader
        title="Where students heard about us"
        description="New students answer once, on a card right after sign-up. Students from before the card were never asked."
        meta={
          data ? (
            <Badge tone="neutral">Generated {formatDateTime(data.generatedAt)}</Badge>
          ) : null
        }
      />

      <div className="flex flex-wrap gap-3">
        <CustomSelect
          aria-label="Time window"
          className="w-56"
          value={windowValue}
          onValueChange={setWindowValue}
          options={WINDOWS}
        />
        <CustomSelect
          aria-label="Exam board"
          className="w-64"
          value={board}
          onValueChange={setBoard}
          options={boardOptions}
        />
      </div>

      {query.isError ? (
        <ErrorState
          title="Could not load the answers"
          error={query.error}
          fallback="Check that the backend is running and this account is an admin."
          onRetry={() => query.refetch()}
        />
      ) : null}

      {query.isLoading ? (
        <StatGrid>
          {Array.from({ length: 4 }).map((_, index) => (
            <StatCardSkeleton key={index} />
          ))}
        </StatGrid>
      ) : data ? (
        <StatGrid>
          <StatCard
            label="Asked"
            value={formatInteger(data.totals.asked)}
            hint="New students who got the card"
          />
          <StatCard
            label="Answered"
            value={formatInteger(data.totals.answered)}
            hint={`${percent(data.totals.answered, data.totals.asked)} of those asked`}
          />
          <StatCard
            label="Skipped or not yet"
            value={formatInteger(data.totals.skipped + data.totals.waiting)}
            hint={`${formatInteger(data.totals.skipped)} skipped, ${formatInteger(data.totals.waiting)} haven't opened Home since`}
          />
          <StatCard
            label="Paid for premium"
            value={formatInteger(data.totals.premiumBuyers)}
            hint="Of all students asked, answered or not"
          />
        </StatGrid>
      ) : null}

      <section className="space-y-3">
        <SectionTitle
          title="By answer"
          description="Paid means a successful Paystack payment. Premium given by hand doesn't count, since nobody bought it."
        />
        <DataTable
          caption="Students and premium buyers for each answer"
          items={data?.answers ?? []}
          columns={answerColumns}
          getKey={(row) => row.answer}
          isLoading={query.isLoading}
          error={query.isError ? query.error : undefined}
          onRetry={() => query.refetch()}
          emptyIcon={<Megaphone className="h-4 w-4" />}
          emptyTitle="No answers yet"
          emptyDescription="Answers appear here once new students sign up and answer the card."
        />
      </section>

      <section className="space-y-3">
        <SectionTitle
          title="Other answers"
          description="What students typed after picking Other, newest first."
        />
        <DataTable
          caption="What students typed after Other"
          items={data?.otherTexts ?? []}
          columns={otherColumns}
          getKey={(row) => `${row.answeredAt}-${row.text}`}
          isLoading={query.isLoading}
          error={query.isError ? query.error : undefined}
          onRetry={() => query.refetch()}
          emptyIcon={<MessageSquareText className="h-4 w-4" />}
          emptyTitle="Nobody picked Other yet"
          emptyDescription="When a student picks Other and types where they heard about us, it shows here."
        />
      </section>
    </div>
  );
}
