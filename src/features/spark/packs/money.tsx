"use client";

import { ErrorState } from "@/components/ui/error-state";
import { SectionTitle } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkPackTotals } from "@/lib/api/types";
import { formatInteger } from "@/lib/utils/format";
import { useQuery } from "@tanstack/react-query";
import { creditCount, nairaPrice } from "../lib/packs";
import { Cell } from "../today-strip";

const PERIODS: Array<[keyof AdminSparkPackTotals, string]> = [
  ["today", "Today"],
  ["sevenDays", "Last 7 days"],
  ["thirtyDays", "Last 30 days"],
  ["allTime", "All time"],
];

/** Money from packs whose credits were added. */
export function PackMoney() {
  const totals = useQuery({ queryKey: ["admin", "spark", "pack-totals"], queryFn: adminSparkApi.packTotals, refetchInterval: 60_000 });
  const data = totals.data;

  return (
    <section className="flex flex-col gap-3.5">
      <SectionTitle title="Money" description="Held payments are not counted. This is separate from premium." />
      {data ? (
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-border)] lg:grid-cols-4">
          {PERIODS.map(([key, label]) => {
            const { paidNaira, payments, credits } = data[key];
            const hint = payments === 0 ? "No payments" : `${formatInteger(payments)} ${payments === 1 ? "payment" : "payments"}, ${creditCount(credits)}`;
            return <Cell key={key} label={label} value={nairaPrice(paidNaira)} hint={hint} />;
          })}
        </div>
      ) : totals.isError ? (
        <ErrorState title="Could not load the money" error={totals.error} onRetry={() => void totals.refetch()} />
      ) : (
        <div role="status" aria-label="Loading the money">
          <Skeleton className="h-24 w-full" />
        </div>
      )}
    </section>
  );
}
