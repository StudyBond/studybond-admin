"use client";

import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextArea } from "@/components/ui/field";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { useMutation } from "@tanstack/react-query";
import { Pause } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { lagosTime, shortName, usd } from "./lib/spark-format";
import { SparkDialog } from "./spark-dialog";

export type SparkMode = "running" | "limit" | "paused" | "nokey";

export function sparkMode(status: AdminSparkStatus): SparkMode {
  if (status.paused?.reason === "SPEND_LIMIT") return "limit";
  if (status.paused) return "paused";
  if (!status.keyConfigured) return "nokey";
  return "running";
}

const CHIPS: Record<SparkMode, { text: string; className: string }> = {
  running: { text: "Running", className: "bg-[var(--sb-success-soft)] text-[var(--sb-success)]" },
  limit: { text: "Off: daily limit reached", className: "bg-[var(--sb-warning-soft)] text-[var(--sb-warning)]" },
  paused: { text: "Paused", className: "bg-[var(--sb-warning-soft)] text-[var(--sb-warning)]" },
  nokey: { text: "Can't answer: no key", className: "bg-[var(--sb-danger-soft)] text-[var(--sb-danger)]" },
};

const pill = "rounded-[var(--sb-radius-full)] px-2.5 py-[3px] text-[length:var(--sb-text-xs)]";

/** The chips under the page title: state, model, key. */
export function SparkChips({ status }: { status: AdminSparkStatus }) {
  const chip = CHIPS[sparkMode(status)];
  return (
    <>
      <span className={cn(pill, "inline-flex items-center gap-1.5 font-medium", chip.className)}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />
        {chip.text}
      </span>
      <span className={cn(pill, "sb-nums bg-[var(--sb-surface-2)] font-mono text-[var(--sb-text-secondary)]")}>{status.model}</span>
      <span className={cn(pill, "bg-[var(--sb-surface-2)] text-[var(--sb-text-secondary)]")}>
        {status.keyConfigured ? "Key set" : "No key on the server"}
      </span>
    </>
  );
}

/** "Pause Spark for everyone": any admin, with a reason. */
export function PauseButton({ onDone }: { onDone: (status: AdminSparkStatus) => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const pause = useMutation({
    mutationFn: () => adminSparkApi.pause(reason.trim()),
    onSuccess: (data) => {
      onDone(data);
      setOpen(false);
      setReason("");
      toast.success("Spark is paused for everyone", { description: "Superadmins have been told." });
    },
    onError: (error) => toast.error("Could not pause Spark", { description: <ApiErrorMessage error={error} fallback="Please try again." /> }),
  });
  const tooShort = reason.trim().length < 3;

  return (
    <>
      <Button type="button" variant="danger" onClick={() => setOpen(true)}>
        <Pause className="h-3.5 w-3.5" />
        Pause Spark for everyone
      </Button>
      <SparkDialog open={open} title="Pause Spark for everyone?" busy={pause.isPending} onClose={() => setOpen(false)}>
        <p className="text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-text-secondary)]">
          Every student sees &ldquo;Spark is resting&rdquo; and no credits are taken. Only a superadmin can switch it back on,
          and every superadmin is told now.
        </p>
        <TextArea
          label="Why? (goes in the log and the alert)"
          rows={2}
          maxLength={200}
          value={reason}
          data-autofocus
          onChange={(event) => setReason(event.target.value)}
          placeholder="Physics answers look wrong, checking"
        />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setOpen(false)} disabled={pause.isPending}>
            Cancel
          </Button>
          <Button type="button" variant="danger" onClick={() => pause.mutate()} disabled={tooShort} isLoading={pause.isPending}>
            Pause Spark
          </Button>
        </div>
      </SparkDialog>
    </>
  );
}

/** The banner for the off, paused and no-key states. */
export function SparkBanner({
  status,
  isSuperadmin,
  onDone,
}: {
  status: AdminSparkStatus;
  isSuperadmin: boolean;
  onDone: (status: AdminSparkStatus) => void;
}) {
  const mode = sparkMode(status);
  const resume = useMutation({
    mutationFn: adminSparkApi.resume,
    onSuccess: (data) => {
      onDone(data);
      toast.success("Spark is back on");
    },
    onError: (error) => toast.error("Could not switch Spark on", { description: <ApiErrorMessage error={error} fallback="Please try again." /> }),
  });

  const banners: Array<{ tone: "warning" | "danger"; title: string; body: string; canResume: boolean }> = [];
  if (mode === "limit" && status.paused) {
    const limit = status.paused.limitUsd ?? status.limits.dailySpendLimitUsd;
    banners.push({
      tone: "warning",
      title: `Spark switched itself off at ${lagosTime(status.paused.at)}`,
      body:
        `Today's spend reached the ${usd(limit)} platform limit. Students see "Spark is resting" and no credits are taken. ` +
        "It comes back on by itself at midnight. To switch it on sooner, raise the limit first, or it switches off again on the next answer.",
      canResume: true,
    });
  }
  if (mode === "paused" && status.paused) {
    const by = status.paused.by ? shortName(status.paused.by.name) : "an admin";
    const note = status.paused.note ? `The note: "${status.paused.note}". ` : "";
    banners.push({
      tone: "warning",
      title: `Paused by ${by} at ${lagosTime(status.paused.at)}`,
      body: `${note}Students see "Spark is resting" and no credits are taken. It stays off until a superadmin switches it back on.`,
      canResume: true,
    });
  }
  if (!status.keyConfigured) {
    banners.push({
      tone: "danger",
      title: "Spark can't answer: there is no Claude key on the server",
      body: 'Add CLAUDE_API_KEY in Railway. Then send a test message below to check it works. Until then students see "Spark is resting".',
      canResume: false,
    });
  }
  if (banners.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      {banners.map((banner) => (
        <section
          key={banner.title}
          className={cn(
            "flex flex-wrap items-start justify-between gap-4 rounded-[var(--sb-radius-lg)] px-[18px] py-4",
            banner.tone === "danger"
              ? "border border-[rgba(248,113,113,0.22)] bg-[rgba(248,113,113,0.08)] text-[#fca5a5]"
              : "border border-[rgba(245,181,68,0.22)] bg-[rgba(245,181,68,0.08)] text-[#f5d08a]",
          )}
        >
          <div className="min-w-0 flex-[1_1_420px]">
            <h2 className="text-[length:var(--sb-text-md)] font-semibold text-[var(--sb-text)]">{banner.title}</h2>
            <p className="mt-1 text-[length:var(--sb-text-sm)] leading-relaxed">{banner.body}</p>
          </div>
          {banner.canResume ? (
            isSuperadmin ? (
              <ConfirmButton
                variant="secondary"
                confirmLabel="Yes, switch on"
                onConfirm={() => resume.mutate()}
                isLoading={resume.isPending}
              >
                Switch Spark back on
              </ConfirmButton>
            ) : (
              <p className="self-center text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
                Ask a superadmin to switch it back on.
              </p>
            )
          ) : null}
        </section>
      ))}
    </div>
  );
}
