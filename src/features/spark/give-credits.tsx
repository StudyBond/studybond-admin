"use client";

import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { Button } from "@/components/ui/button";
import { Field, SearchField } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { adminSparkApi } from "@/lib/api/admin-spark";
import { adminUsersApi } from "@/lib/api/admin-users";
import type { AdminSparkStudent } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { formatInteger } from "@/lib/utils/format";
import { useDebouncedValue } from "@/lib/utils/use-debounced-value";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { initials, lagosDayTime, usd } from "./lib/spark-format";
import { SparkNote } from "./spark-dialog";

const MOVE_LABEL: Record<string, string> = {
  CHAT_REPLY: "Answer",
  LONG_CHAT_REPLY: "Answer in a long chat",
  PACK_BOUGHT: "Pack bought",
  ADMIN_GRANT: "Given by the team",
};

function moveText(move: AdminSparkStudent["recent"][number]) {
  const label = MOVE_LABEL[move.reason] ?? move.reason;
  const state = move.status === "RELEASED" ? ", given back" : move.status === "HELD" ? ", still being written" : "";
  return `${label}${move.board ? ` on ${move.board}` : ""}${state}`;
}

function StudentCard({ student }: { student: AdminSparkStudent }) {
  const premium = student.premiumBoards.length ? `${student.premiumBoards.join(", ")} premium` : "Free";
  return (
    <div className="flex flex-col gap-3 rounded-[var(--sb-radius)] border border-[rgba(193,122,40,0.35)] bg-[var(--sb-surface-2)] px-3 py-2.5">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--sb-radius-sm)] bg-[var(--sb-accent-soft)] text-[length:var(--sb-text-xs)] font-semibold text-[var(--sb-accent-text)]">
          {initials(student.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[length:var(--sb-text-sm)] font-medium text-[var(--sb-text)]">{student.name}</p>
          <p className="text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">
            ID {student.userId} · {premium} · {formatInteger(student.bought)} bought credits left
          </p>
        </div>
      </div>
      <p className={cn("text-[length:var(--sb-text-xs)]", student.today.atCap ? "text-[var(--sb-warning)]" : "text-[var(--sb-text-secondary)]")}>
        Today: {usd(student.today.spentUsd, 4)} of their {usd(student.today.capUsd)} cap, {formatInteger(student.today.answers)}{" "}
        {student.today.answers === 1 ? "answer" : "answers"}
        {student.today.atCap ? ". They reached their cap." : "."}
      </p>
      {student.recent.length ? (
        <div>
          <p className="mb-1 text-[length:var(--sb-text-xs)] font-medium text-[var(--sb-text-secondary)]">Last credit moves</p>
          <ul className="flex flex-col gap-1">
            {student.recent.map((move) => (
              <li key={`${move.at}-${move.reason}-${move.change}`} className="flex items-baseline justify-between gap-3 text-[length:var(--sb-text-xs)]">
                <span className="min-w-0 text-[var(--sb-text-secondary)]">
                  <span className="sb-nums font-mono text-[var(--sb-text-tertiary)]">{lagosDayTime(move.at)}</span> · {moveText(move)}
                  {move.by ? ` by ${move.by}` : ""}
                  {move.note ? <span className="text-[var(--sb-text-tertiary)]"> · {move.note}</span> : null}
                </span>
                <span className={cn("sb-nums shrink-0 font-mono", move.change > 0 ? "text-[var(--sb-success)]" : "text-[var(--sb-text)]")}>
                  {move.change > 0 ? `+${move.change}` : move.change}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">No credit moves yet.</p>
      )}
    </div>
  );
}

/** Give credits: superadmin only. For refunds and prizes. */
export function GiveCredits({ isSuperadmin }: { isSuperadmin: boolean }) {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [pickedId, setPickedId] = useState<number | null>(null);
  const [credits, setCredits] = useState("20");
  const [note, setNote] = useState("");
  const term = useDebouncedValue(search.trim(), 300);

  const matches = useQuery({
    queryKey: ["admin", "spark", "student-search", term],
    queryFn: () => adminUsersApi.getUsers({ search: term, limit: 5 }),
    enabled: isSuperadmin && term.length >= 2 && pickedId === null,
    staleTime: 30_000,
  });
  const student = useQuery({
    queryKey: ["admin", "spark", "student", pickedId],
    queryFn: () => adminSparkApi.student(pickedId as number),
    enabled: pickedId !== null,
  });

  const amount = Number.parseInt(credits, 10);
  const amountOk = Number.isInteger(amount) && amount >= 1 && amount <= 500 && String(amount) === credits.trim();
  const noteOk = note.trim().length >= 3;

  const grant = useMutation({
    mutationFn: () => adminSparkApi.grant(pickedId as number, amount, note.trim()),
    onSuccess: (result) => {
      toast.success(`Gave ${amount} credits`, { description: `They now have ${formatInteger(result.bought)} bought credits.` });
      setNote("");
      void queryClient.invalidateQueries({ queryKey: ["admin", "spark", "student", pickedId] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "spark", "status"] });
    },
    onError: (error) => toast.error("Could not give the credits", { description: <ApiErrorMessage error={error} fallback="Please try again." /> }),
  });

  return (
    <section className="flex flex-col gap-3.5 rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-[18px]">
      <div>
        <h2 className="text-[length:var(--sb-text-lg)] font-semibold text-[var(--sb-text)]">Give credits</h2>
        <p className="mt-0.5 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
          For refunds and prizes. Given credits never expire and work on every board.
        </p>
      </div>

      {!isSuperadmin ? (
        <SparkNote tone="plain">Only a superadmin can give credits.</SparkNote>
      ) : (
        <div className="flex flex-col gap-3.5">
          <div className="space-y-1.5">
            <label htmlFor="spark-student" className="block text-[length:var(--sb-text-xs)] font-medium text-[var(--sb-text-secondary)]">
              Student
            </label>
            <SearchField
              id="spark-student"
              placeholder="Name, email or ID"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPickedId(null);
              }}
            />
            {pickedId === null && term.length >= 2 ? (
              matches.isLoading ? (
                <Skeleton className="h-12 w-full" />
              ) : matches.error ? (
                <SparkNote tone="danger">
                  <ApiErrorMessage error={matches.error} fallback="Could not search students." />
                </SparkNote>
              ) : matches.data?.users.length ? (
                <ul className="overflow-hidden rounded-[var(--sb-radius)] border border-[var(--sb-border)]">
                  {matches.data.users.map((user) => (
                    <li key={user.id} className="border-b border-[var(--sb-border)] last:border-b-0">
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-3 bg-[var(--sb-bg-inset)] px-3 py-2 text-left hover:bg-[var(--sb-surface-2)]"
                        onClick={() => {
                          setPickedId(user.id);
                          setSearch(user.fullName);
                        }}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">{user.fullName}</span>
                          <span className="block truncate text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">{user.email}</span>
                        </span>
                        <span className="shrink-0 text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">ID {user.id}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">No student matches that.</p>
              )
            ) : null}
            {pickedId !== null ? (
              student.isLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : student.data ? (
                <StudentCard student={student.data} />
              ) : (
                <SparkNote tone="danger">
                  <ApiErrorMessage error={student.error} fallback="Could not load this student." />
                </SparkNote>
              )
            ) : null}
          </div>

          <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-2.5">
            <Field
              label="Credits"
              inputMode="numeric"
              className="font-mono"
              value={credits}
              onChange={(event) => setCredits(event.target.value)}
              error={credits && !amountOk ? "1 to 500" : undefined}
            />
            <Field
              label="Note (goes in the log)"
              value={note}
              maxLength={200}
              placeholder="Refund: answer cut off on 19 Dec"
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              disabled={pickedId === null || !student.data || !amountOk || !noteOk}
              isLoading={grant.isPending}
              onClick={() => grant.mutate()}
            >
              {amountOk ? `Give ${amount} credits` : "Give credits"}
            </Button>
            <p className="text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">Up to 500 at a time.</p>
          </div>
        </div>
      )}
    </section>
  );
}
