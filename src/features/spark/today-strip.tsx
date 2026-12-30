"use client";

import type { AdminSparkStatus } from "@/lib/api/types";
import { formatInteger } from "@/lib/utils/format";
import { naira, nairaExact } from "./lib/spark-calc";
import { usd } from "./lib/spark-format";

export function Cell({ label, value, hint, children }: { label: string; value: string; hint: string; children?: React.ReactNode }) {
  return (
    <div className="min-w-0 bg-[var(--sb-surface-1)] p-4">
      <p className="text-[length:var(--sb-text-xs)] font-medium text-[var(--sb-text-secondary)]">{label}</p>
      <p className="sb-nums mt-1.5 font-mono text-[length:var(--sb-text-2xl)] font-semibold leading-none text-[var(--sb-text)]">{value}</p>
      {children}
      <p className="mt-1.5 text-[length:var(--sb-text-xs)] leading-snug text-[var(--sb-text-tertiary)]">{hint}</p>
    </div>
  );
}

/** Today so far: spend against the limit, answers, students, failures. */
export function TodayStrip({ status }: { status: AdminSparkStatus }) {
  const { today, limits, naira: rate, lastSevenDays } = status;
  const limit = limits.dailySpendLimitUsd;
  const share = limit > 0 ? Math.min(1, today.spentUsd / limit) : 1;
  const reached = limit > 0 ? today.spentUsd >= limit : true;
  const spentNaira = naira(today.spentUsd * rate.perUsd);
  const spentHint = reached
    ? `${spentNaira} · the whole ${usd(limit)} limit`
    : `${spentNaira} of the ${usd(limit)} limit (${Math.round(share * 100)}%)`;
  const each = lastSevenDays.costPerAnswerUsd;
  const failedTotal = today.failed.busy + today.failed.faults + today.failed.refused;
  const capped = today.studentsAtCap === 0 ? "None reached their own cap" : `${formatInteger(today.studentsAtCap)} reached their own cap`;

  return (
    <section
      aria-label="Today so far"
      className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-border)] lg:grid-cols-4"
    >
      <Cell label="Spent today" value={usd(today.spentUsd)} hint={spentHint}>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-[var(--sb-surface-3)]" aria-hidden="true">
          <div
            className="h-1"
            style={{ width: `${Math.round(share * 100)}%`, background: reached ? "var(--sb-warning)" : "var(--sb-accent)" }}
          />
        </div>
      </Cell>
      <Cell
        label="Answers today"
        value={formatInteger(today.answers)}
        hint={each ? `About $${each.toFixed(4)} (${nairaExact(each * rate.perUsd)}) each, last 7 days` : "No answers in the last 7 days"}
      />
      <Cell label="Students today" value={formatInteger(today.students)} hint={capped} />
      <Cell
        label="Failed today"
        value={formatInteger(failedTotal)}
        hint={
          today.answers === 0 && failedTotal === 0
            ? "Nothing sent yet"
            : `${today.failed.busy} busy · ${today.failed.faults} faults · ${today.failed.refused} refused`
        }
      />
    </section>
  );
}
