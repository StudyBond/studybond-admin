"use client";

import { DataTable, type Column } from "@/components/ui/data-table";
import { SectionTitle } from "@/components/ui/page-header";
import type { AdminSparkHistoryItem } from "@/lib/api/types";
import { formatInteger } from "@/lib/utils/format";
import { lagosDayTime, shortName, usd } from "./lib/spark-format";

type Snapshot = NonNullable<AdminSparkHistoryItem["limits"]>["before"];

const WHAT: Record<string, string> = {
  PAUSED: "Paused",
  RESUMED: "Switched back on",
  LIMITS_CHANGED: "Limits changed",
  CREDITS_GIVEN: "Credits given",
  LIMIT_REACHED: "Switched itself off",
  BACK_ON_AT_MIDNIGHT: "Back on at midnight",
};

const BY_SPARK = new Set(["LIMIT_REACHED", "BACK_ON_AT_MIDNIGHT"]);

const money = (value: number | null) => (value === null ? "no limit" : usd(value));
const rate = (value: number | null) => (value === null ? "market rate" : `₦${formatInteger(value)}`);

function limitsNote({ before, after }: { before: Snapshot; after: Snapshot }) {
  const parts: string[] = [];
  if (before.daily !== after.daily) parts.push(`Platform ${money(before.daily)} → ${money(after.daily)}`);
  if (before.student !== after.student) parts.push(`Student ${money(before.student)} → ${money(after.student)}`);
  if (before.nairaOverride !== after.nairaOverride) parts.push(`Naira rate ${rate(before.nairaOverride)} → ${rate(after.nairaOverride)}`);
  return parts.length ? parts.join(" · ") : "No change";
}

function what(item: AdminSparkHistoryItem) {
  if (item.kind === "LIMITS_CHANGED" && item.limits) {
    const { before, after } = item.limits;
    if (before.daily === after.daily && before.student === after.student && before.nairaOverride !== after.nairaOverride) {
      return "Naira rate changed";
    }
  }
  return WHAT[item.kind] ?? item.action;
}

function note(item: AdminSparkHistoryItem): { text: string; mono?: boolean } {
  switch (item.kind) {
    case "LIMITS_CHANGED":
      return item.limits ? { text: limitsNote(item.limits), mono: true } : { text: item.reason ?? "" };
    case "CREDITS_GIVEN": {
      if (!item.grant) return { text: item.reason ?? "" };
      const who = item.grant.name ?? `student ${item.grant.userId}`;
      return { text: `${item.grant.credits} credits to ${who}${item.reason ? ` · ${item.reason}` : ""}` };
    }
    case "LIMIT_REACHED":
      return { text: item.limitUsd !== null ? `Today's spend reached the ${usd(item.limitUsd)} limit` : "Today's spend reached the limit" };
    case "BACK_ON_AT_MIDNIGHT":
      return { text: "A new day started, so the limit stop lifted" };
    default:
      return { text: item.reason ?? "" };
  }
}

/** The last 10 pauses, restarts, limit changes and credits given. */
export function ChangesLog({ history, myUserId }: { history: AdminSparkHistoryItem[]; myUserId: number | undefined }) {
  const columns: Column<AdminSparkHistoryItem>[] = [
    {
      key: "when",
      header: "When",
      width: "18%",
      cell: (item) => <span className="sb-nums font-mono text-[var(--sb-text-secondary)]">{lagosDayTime(item.at)}</span>,
    },
    { key: "what", header: "What happened", width: "24%", primary: true, cell: (item) => what(item) },
    {
      key: "who",
      header: "Who",
      width: "16%",
      cell: (item) => {
        if (BY_SPARK.has(item.kind)) return "Spark";
        if (!item.by) return <span className="text-[var(--sb-text-tertiary)]">Unknown</span>;
        return item.by.id === myUserId ? "You" : shortName(item.by.name);
      },
    },
    {
      key: "note",
      header: "Note",
      width: "42%",
      cell: (item) => {
        const { text, mono } = note(item);
        return <span className={mono ? "sb-nums text-[var(--sb-text-secondary)]" : "text-[var(--sb-text-secondary)]"}>{text}</span>;
      },
    },
  ];

  return (
    <section className="flex flex-col gap-3.5">
      <SectionTitle
        title="Changes"
        description="The last 10 pauses, restarts, limit changes and credits given. Every change an admin makes is also in Audit logs."
      />
      <DataTable
        caption="Spark changes"
        items={history}
        columns={columns}
        getKey={(item) => `${item.kind}-${item.at}`}
        emptyTitle="No changes yet"
        emptyDescription="Pauses, restarts, limit changes and credits given show here."
      />
    </section>
  );
}
