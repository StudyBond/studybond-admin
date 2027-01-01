"use client";

import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/field";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkTestResult } from "@/lib/api/types";
import { formatInteger } from "@/lib/utils/format";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { usd } from "./lib/spark-format";
import { SparkNote } from "./spark-dialog";

const HOW_IT_FINISHED: Record<string, string> = {
  end_turn: "finished normally",
  stop_sequence: "finished normally",
  max_tokens: "cut off at the length cap",
  refusal: "the model refused",
};

function finishText(result: AdminSparkTestResult) {
  if (result.outcome === "BUSY") return "Claude was busy";
  if (result.outcome === "FAULT") return "it failed";
  if (result.outcome === "REFUSED") return "the model refused";
  if (result.outcome === "CUT_OFF") return "cut off at the length cap";
  return (result.stopReason && HOW_IT_FINISHED[result.stopReason]) ?? `finished: ${result.stopReason ?? "unknown"}`;
}

function resultLine(result: AdminSparkTestResult) {
  const cached = result.cacheReadTokens ? ` (${formatInteger(result.cacheReadTokens)} from cache)` : "";
  const seconds = (result.latencyMs / 1000).toFixed(1);
  return `${formatInteger(result.inputTokens + result.cacheReadTokens + result.cacheWriteTokens)} tokens in${cached} · ${formatInteger(result.outputTokens)} out · ${usd(result.costUsd, 4)} · ${seconds} s · ${finishText(result)}`;
}

/** Send a test message through the real model with Spark's own rules. */
export function TestMessage({ keyConfigured }: { keyConfigured: boolean }) {
  const queryClient = useQueryClient();
  const [message, setMessage] = useState("Explain Boyle's law in two short lines.");

  const test = useMutation({
    mutationFn: () => adminSparkApi.test(message.trim()),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["admin", "spark", "status"] }),
  });

  return (
    <section className="flex flex-col gap-3.5 rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-[18px]">
      <div>
        <h2 className="text-[length:var(--sb-text-lg)] font-semibold text-[var(--sb-text)]">Send a test message</h2>
        <p className="mt-0.5 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
          Asks the real model with Spark&apos;s own rules. No student&apos;s credits are touched; the cost counts in today&apos;s spend.
        </p>
      </div>
      <TextArea label="Message" rows={2} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />
      <div>
        <Button
          type="button"
          variant="secondary"
          disabled={!keyConfigured || message.trim().length === 0}
          isLoading={test.isPending}
          onClick={() => test.mutate()}
        >
          Send test
        </Button>
      </div>

      {!keyConfigured ? (
        <SparkNote tone="plain">Add the Claude key on the server first. Then a test here is the quickest way to check it works.</SparkNote>
      ) : test.error ? (
        <SparkNote tone="danger">
          <ApiErrorMessage error={test.error} fallback="The test failed. Please try again." />
        </SparkNote>
      ) : test.data ? (
        <div className="flex flex-col gap-2 rounded-[var(--sb-radius)] border border-[var(--sb-border)] bg-[var(--sb-bg-inset)] px-3.5 py-3" aria-live="polite">
          <p className="whitespace-pre-wrap text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-text)]">
            {test.data.reply || "(No reply text came back.)"}
          </p>
          <p className="sb-nums font-mono text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">{resultLine(test.data)}</p>
        </div>
      ) : null}
    </section>
  );
}
