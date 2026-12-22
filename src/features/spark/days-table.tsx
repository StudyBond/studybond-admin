"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { SectionTitle } from "@/components/ui/page-header";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkDay } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { formatInteger } from "@/lib/utils/format";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { naira } from "./lib/spark-calc";
import { dayKeyLabel, lagosTime, usd } from "./lib/spark-format";

const RANGES = [7, 30, 90] as const;

/** Day by day: the last 7 days by default, up to 90. */
export function DaysTable({ nairaPerUsd }: { nairaPerUsd: number }) {
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);
  const query = useQuery({
    queryKey: ["admin", "spark", "days", days],
    queryFn: () => adminSparkApi.days(days),
    staleTime: 60_000,
  });

  const columns: Column<AdminSparkDay>[] = [
    { key: "date", header: "Day", primary: true, cell: (day) => dayKeyLabel(day.date) },
    {
      key: "spent",
      header: "Spent",
      numeric: true,
      cell: (day) => (
        <span className="sb-nums font-mono">
          {usd(day.spentUsd)} <span className="text-[var(--sb-text-tertiary)]">· {naira(day.spentUsd * nairaPerUsd)}</span>
        </span>
      ),
    },
    { key: "answers", header: "Answers", numeric: true, cell: (day) => <span className="sb-nums font-mono">{formatInteger(day.answers)}</span> },
    { key: "students", header: "Students", numeric: true, cell: (day) => <span className="sb-nums font-mono">{formatInteger(day.students)}</span> },
    { key: "failed", header: "Failed", numeric: true, cell: (day) => <span className="sb-nums font-mono">{formatInteger(day.failed)}</span> },
    {
      key: "off",
      header: "Limit reached",
      cell: (day) =>
        day.switchedOffAt ? (
          <span className="text-[var(--sb-warning)]">Off at {lagosTime(day.switchedOffAt)}</span>
        ) : (
          <span className="text-[var(--sb-text-tertiary)]">No</span>
        ),
    },
  ];

  const total = query.data?.total;

  return (
    <section className="flex flex-col gap-3.5">
      <SectionTitle
        title="Day by day"
        description="What Spark spent and did each Lagos day. Use it to see if the limit fits real use before you change it."
        action={
          <div role="group" aria-label="How many days" className="inline-flex rounded-[var(--sb-radius)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-0.5">
            {RANGES.map((range) => (
              <button
                key={range}
                type="button"
                aria-pressed={days === range}
                onClick={() => setDays(range)}
                className={cn(
                  "h-8 rounded-[var(--sb-radius-sm)] px-3 text-[length:var(--sb-text-xs)] font-medium transition-colors",
                  days === range ? "bg-[var(--sb-accent-soft)] text-[var(--sb-accent-text)]" : "text-[var(--sb-text-secondary)] hover:text-[var(--sb-text)]",
                )}
              >
                {range} days
              </button>
            ))}
          </div>
        }
      />
      <DataTable
        caption={`Spark over the last ${days} days`}
        items={query.data?.days ?? []}
        columns={columns}
        getKey={(day) => day.date}
        isLoading={query.isLoading}
        error={query.error}
        onRetry={() => query.refetch()}
        emptyTitle="No days to show"
      />
      {total ? (
        <p className="text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-tertiary)]">
          {days} days: {usd(total.spentUsd)} ({naira(total.spentUsd * nairaPerUsd)}) for {formatInteger(total.answers)} answers
          {total.costPerAnswerUsd ? `, about $${total.costPerAnswerUsd.toFixed(4)} each` : ""}. {formatInteger(total.failed)} failed calls.{" "}
          {total.daysSwitchedOff === 0
            ? "The limit was never reached."
            : `The limit was reached on ${total.daysSwitchedOff} ${total.daysSwitchedOff === 1 ? "day" : "days"}.`}
        </p>
      ) : null}
    </section>
  );
}
