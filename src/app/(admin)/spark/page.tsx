"use client";

import { ErrorState } from "@/components/ui/error-state";
import { PageHeader } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminSession } from "@/features/admin-auth/hooks/use-admin-session";
import { ChangesLog } from "@/features/spark/changes-log";
import { DaysTable } from "@/features/spark/days-table";
import { GiveCredits } from "@/features/spark/give-credits";
import { LimitsPanel } from "@/features/spark/limits-panel";
import { PauseButton, SparkBanner, SparkChips } from "@/features/spark/spark-status";
import { TestMessage } from "@/features/spark/test-message";
import { TodayStrip } from "@/features/spark/today-strip";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkStatus } from "@/lib/api/types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

const STATUS_KEY = ["admin", "spark", "status"] as const;
const TITLE = "Spark";
const DESCRIPTION = "The AI tutor. Switch it off, set how much it may spend, give credits, and send a test message.";

/**
 * Spark admin page. Any admin can read it, pause Spark and send a test.
 * Switching it back on, the limits, the naira rate and credits are
 * superadmin only; the backend checks that too.
 */
export default function SparkPage() {
  const queryClient = useQueryClient();
  const session = useAdminSession();
  const status = useQuery({ queryKey: STATUS_KEY, queryFn: adminSparkApi.status, refetchInterval: 30_000 });
  const [showSaved, setShowSaved] = useState(false);

  const isSuperadmin = session.data?.user?.role === "SUPERADMIN";
  const myUserId = session.data?.user?.id;

  const apply = (next: AdminSparkStatus) => queryClient.setQueryData(STATUS_KEY, next);

  if (status.isLoading || session.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!status.data) {
    return (
      <div className="space-y-6">
        <PageHeader title={TITLE} description={DESCRIPTION} />
        <ErrorState title="Could not load Spark" error={status.error} onRetry={() => void status.refetch()} />
      </div>
    );
  }

  const data = status.data;
  const limitsKey = [data.limits.dailySpendLimitUsd, data.limits.studentDailySpendLimitUsd, data.naira.perUsd, data.naira.overridePerUsd, data.limits.premiumDailyCredits].join(":");

  return (
    <div className="sb-enter space-y-8 pb-2">
      <PageHeader
        title={TITLE}
        description={DESCRIPTION}
        meta={
          <>
            <SparkChips status={data} />
            <Link
              href="/spark/knowledge"
              className="inline-flex min-h-11 items-center text-[length:var(--sb-text-sm)] text-[var(--sb-accent-text)] underline underline-offset-2 md:min-h-0"
            >
              What Spark knows
            </Link>
            <Link
              href="/spark/packs"
              className="inline-flex min-h-11 items-center text-[length:var(--sb-text-sm)] text-[var(--sb-accent-text)] underline underline-offset-2 md:min-h-0"
            >
              Credit packs
            </Link>
          </>
        }
        action={data.paused ? null : <PauseButton onDone={apply} />}
      />
      <SparkBanner status={data} isSuperadmin={isSuperadmin} onDone={apply} />
      <TodayStrip status={data} />
      <DaysTable nairaPerUsd={data.naira.perUsd} />
      <LimitsPanel
        key={limitsKey}
        status={data}
        isSuperadmin={isSuperadmin}
        showSaved={showSaved}
        onSaved={(next) => {
          setShowSaved(true);
          apply(next);
        }}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <GiveCredits isSuperadmin={isSuperadmin} />
        <TestMessage keyConfigured={data.keyConfigured} />
      </div>
      <ChangesLog history={data.history} myUserId={myUserId} />
    </div>
  );
}
