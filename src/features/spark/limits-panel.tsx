"use client";

import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { SectionTitle } from "@/components/ui/page-header";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { formatInteger } from "@/lib/utils/format";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { creditPriceRange, creditPriceText } from "./lib/packs";
import {
  DAILY_CREDITS_MAX,
  DAILY_CREDITS_MIN,
  naira,
  OLD_SERVER_DAILY_CREDITS,
  readAmount,
  readDailyCredits,
  saveSummary,
  sparkCalc,
  type Pair,
} from "./lib/spark-calc";
import { hoursSinceLagosMidnight, lagosDayTime } from "./lib/spark-format";
import { usePacks } from "./packs/shared";
import { SparkDialog, SparkNote } from "./spark-dialog";

const MONO = "font-mono text-[length:var(--sb-text-base)]";

function CompareTable({ title, rows, footer }: { title: string; rows: Array<{ label: string; pair: Pair }>; footer?: React.ReactNode }) {
  return (
    <div className="overflow-hidden rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)]">
      <h3 className="px-3.5 pb-2.5 pt-3.5 text-[length:var(--sb-text-md)] font-semibold text-[var(--sb-text)]">{title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-[length:var(--sb-text-sm)]">
          <thead>
            <tr className="bg-[var(--sb-surface-2)] text-left text-[length:var(--sb-text-xs)] text-[var(--sb-text-tertiary)]">
              <th scope="col" className="w-[52%] border-b border-[var(--sb-border)] px-3.5 py-2 font-medium">What it means</th>
              <th scope="col" className="w-[24%] border-b border-[var(--sb-border)] px-3.5 py-2 font-medium">Now</th>
              <th scope="col" className="w-[24%] border-b border-[var(--sb-border)] px-3.5 py-2 font-medium">With your numbers</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => {
              const last = index === rows.length - 1;
              const cell = cn("px-3.5 py-2 align-top", !last && "border-b border-[var(--sb-border)]");
              return (
                <tr key={row.label}>
                  <th scope="row" className={cn(cell, "text-left font-normal text-[var(--sb-text)]")}>{row.label}</th>
                  <td className={cell}>
                    <span className="sb-nums font-mono text-[#d4d4d8]">{row.pair.now}</span>
                  </td>
                  <td className={cell}>
                    <span className={cn("sb-nums font-mono", row.pair.changed ? "font-semibold text-[var(--sb-accent-text)]" : "text-[#d4d4d8]")}>
                      {row.pair.next}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer ? (
        <p className="border-t border-[var(--sb-border)] px-3.5 pb-3.5 pt-3 text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-secondary)]">
          {footer}
        </p>
      ) : null}
    </div>
  );
}

const hintText = "text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-tertiary)]";

/**
 * Spending limits. Anyone can try numbers; the tables show what they mean
 * before anything is saved. Only a superadmin can save. Remount it with a
 * new key after a save so the fields start from the saved values.
 */
export function LimitsPanel({
  status,
  isSuperadmin,
  showSaved,
  onSaved,
}: {
  status: AdminSparkStatus;
  isSuperadmin: boolean;
  /** True right after this page saved; the note goes once the fields change. */
  showSaved: boolean;
  onSaved: (status: AdminSparkStatus) => void;
}) {
  const saved = status.limits;
  const rate = status.naira;
  /* Missing from an older server: the field is then left out. */
  const savedDaily = (saved.premiumDailyCredits as number | undefined) ?? null;
  const [dailyText, setDailyText] = useState(String(savedDaily ?? OLD_SERVER_DAILY_CREDITS));
  const [platform, setPlatform] = useState(saved.dailySpendLimitUsd.toFixed(2));
  const [student, setStudent] = useState(saved.studentDailySpendLimitUsd.toFixed(2));
  const [rateText, setRateText] = useState(String(Math.round(rate.perUsd * 100) / 100));
  const [useMarket, setUseMarket] = useState(false);
  const [balance, setBalance] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const platformValue = readAmount(platform);
  const studentValue = readAmount(student);
  const dailyValue = savedDaily === null ? OLD_SERVER_DAILY_CREDITS : readDailyCredits(dailyText);
  const dailyChanged = savedDaily !== null && dailyValue !== savedDaily;
  const typedRate = readAmount(rateText);
  const marketOrDefault = rate.marketPerUsd ?? 1400;
  /* An unchanged rate keeps whatever is saved; a new one becomes the
     superadmin's own; "Use the market rate" clears it. */
  const nextOverride = useMarket ? null : typedRate > 0 && typedRate !== rate.perUsd ? typedRate : rate.overridePerUsd;
  const rateValue = useMarket ? marketOrDefault : typedRate > 0 ? typedRate : rate.perUsd;

  const dirty =
    dailyChanged ||
    platformValue !== saved.dailySpendLimitUsd ||
    studentValue !== saved.studentDailySpendLimitUsd ||
    nextOverride !== rate.overridePerUsd;
  const rateInRange = nextOverride === null || (nextOverride >= 100 && nextOverride <= 100_000);

  /* If the packs can't be loaded, this falls back to fixed prices. */
  const creditPrice = creditPriceRange(usePacks().data?.packs);

  const calc = sparkCalc({
    cheapestCreditNaira: creditPrice.cheapest,
    savedPlatform: saved.dailySpendLimitUsd,
    savedStudent: saved.studentDailySpendLimitUsd,
    platform: platformValue,
    student: studentValue,
    savedDaily: savedDaily ?? OLD_SERVER_DAILY_CREDITS,
    daily: dailyValue,
    nairaPerUsd: rateValue,
    balanceUsd: readAmount(balance),
    costPerAnswerUsd: status.lastSevenDays.costPerAnswerUsd,
    spentTodayUsd: status.today.spentUsd,
    hoursToday: hoursSinceLagosMidnight(),
    premiumPlans: status.premiumPlans,
  });

  const summary = saveSummary({
    savedPlatform: saved.dailySpendLimitUsd,
    savedStudent: saved.studentDailySpendLimitUsd,
    platform: platformValue,
    student: studentValue,
    savedDaily,
    daily: dailyValue,
    spentTodayUsd: status.today.spentUsd,
    savedRate: { overridePerUsd: rate.overridePerUsd, marketPerUsd: rate.marketPerUsd },
    nextOverride,
  });

  const save = useMutation({
    mutationFn: () =>
      adminSparkApi.setLimits({
        ...(dailyChanged && dailyValue !== null ? { premiumDailyCredits: dailyValue } : {}),
        ...(platformValue !== saved.dailySpendLimitUsd ? { dailySpendLimitUsd: platformValue } : {}),
        ...(studentValue !== saved.studentDailySpendLimitUsd ? { studentDailySpendLimitUsd: studentValue } : {}),
        ...(nextOverride !== rate.overridePerUsd ? { nairaPerUsdOverride: nextOverride } : {}),
      }),
    onSuccess: (data) => {
      setConfirmOpen(false);
      toast.success("Limits saved");
      onSaved(data);
    },
    onError: (error) => toast.error("Could not save the limits", { description: <ApiErrorMessage error={error} fallback="Please try again." /> }),
  });

  const reset = () => {
    setDailyText(String(savedDaily ?? OLD_SERVER_DAILY_CREDITS));
    setPlatform(saved.dailySpendLimitUsd.toFixed(2));
    setStudent(saved.studentDailySpendLimitUsd.toFixed(2));
    setRateText(String(Math.round(rate.perUsd * 100) / 100));
    setUseMarket(false);
  };

  const rateSource =
    rate.source === "OVERRIDE"
      ? `A superadmin's own rate.${rate.marketPerUsd ? ` The market rate is ${naira(rate.marketPerUsd)}.` : ""}`
      : rate.source === "MARKET" && rate.marketUpdatedAt
        ? `The market rate, checked ${lagosDayTime(rate.marketUpdatedAt)}.`
        : "The plan's working rate, until the market rate is first fetched.";
  const showUseMarket = !useMarket && (rate.overridePerUsd !== null || nextOverride !== null);
  const each = calc.costEach;
  const week = status.lastSevenDays;

  return (
    <section className="flex flex-col gap-3.5">
      <SectionTitle
        title="Spending limits"
        description="Spark checks both dollar limits before every answer. Try numbers on the left; the tables show what they mean before you save."
      />
      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="flex flex-col gap-[18px] rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-[18px]">
          {savedDaily !== null ? (
            <div className="space-y-1.5">
              <Field
                label="Premium daily credits"
                inputMode="numeric"
                className={MONO}
                value={dailyText}
                onChange={(event) => {
                  setDailyText(event.target.value);
                }}
              />
              <p className={hintText}>
                Free Spark messages a premium student gets each day, on each exam they paid for. They come back at midnight and do not add up.
                A change works at once, for today too.
              </p>
              {dailyValue === null ? (
                <SparkNote tone="danger">
                  Premium daily credits must be a whole number from {DAILY_CREDITS_MIN} to {DAILY_CREDITS_MAX}.
                </SparkNote>
              ) : null}
            </div>
          ) : null}
          <div className="space-y-1.5">
            <Field
              label="Whole platform, per day (US$)"
              inputMode="decimal"
              className={MONO}
              value={platform}
              onChange={(event) => {
                setPlatform(event.target.value);
              }}
            />
            <p className={hintText}>
              When everyone&apos;s spend today reaches this, Spark switches itself off for all students, bought credits too. It comes back on
              by itself at midnight, or a superadmin can switch it back on sooner.
            </p>
          </div>
          <div className="space-y-1.5">
            <Field
              label="Each student, per day (US$)"
              inputMode="decimal"
              className={MONO}
              value={student}
              onChange={(event) => {
                setStudent(event.target.value);
              }}
            />
            <p className={hintText}>
              A student who reaches this is told to come back tomorrow. It applies to everyone, bought credits too. Credits are the real
              limit; this is a safety net.
            </p>
          </div>

          <div className="flex flex-col gap-3 border-t border-[var(--sb-border)] pt-4">
            <div className="grid grid-cols-2 items-end gap-2.5">
              <Field
                label="Naira per dollar"
                inputMode="decimal"
                className={MONO}
                value={useMarket ? String(marketOrDefault) : rateText}
                onChange={(event) => {
                  setRateText(event.target.value);
                  setUseMarket(false);
                }}
              />
              <Field
                label="Claude balance ($)"
                hint="sums only"
                inputMode="decimal"
                className={MONO}
                placeholder="5.00"
                value={balance}
                onChange={(event) => setBalance(event.target.value)}
              />
            </div>
            <p className={hintText}>
              {useMarket ? "Goes back to the market rate when you save." : rateSource}{" "}
              {showUseMarket ? (
                <button type="button" className="text-[var(--sb-accent-text)] underline-offset-2 hover:underline" onClick={() => setUseMarket(true)}>
                  Use the market rate
                </button>
              ) : null}
            </p>
            <p className={hintText}>
              The rate is saved with the limits. Type the balance from the Claude Console; it is not saved. The cost of an answer, {each}, is
              the real average from the last 7 days ({formatInteger(week.answers)} answers). Market rates by{" "}
              <a href="https://www.exchangerate-api.com" target="_blank" rel="noreferrer">
                Exchange Rate API
              </a>
              .
            </p>
            {!rateInRange ? <SparkNote tone="danger">The naira rate must be between ₦100 and ₦100,000.</SparkNote> : null}
          </div>

          {isSuperadmin ? (
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={!dirty || !rateInRange || dailyValue === null} onClick={() => setConfirmOpen(true)}>
                Save limits
              </Button>
              <Button type="button" variant="secondary" disabled={!dirty} onClick={reset}>
                Undo changes
              </Button>
            </div>
          ) : (
            <SparkNote tone="plain">Only a superadmin can save limits. You can still try numbers here.</SparkNote>
          )}
          {showSaved && !dirty ? (
            <SparkNote tone="success">Limits saved. Spark uses them within 5 seconds, and the change is in the log below.</SparkNote>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-3.5">
          <CompareTable
            title="One student"
            rows={[
              { label: "Cap for one day", pair: calc.one.cap },
              { label: "Answers that allows in a day", pair: calc.one.answers },
              { label: "What a student pays for that many bought credits", pair: calc.one.paid },
              { label: "Free daily credits used up, cost to us", pair: calc.one.free },
              { label: "Cost to us if they hit the cap every day for a week", pair: calc.one.week },
              ...calc.one.boards.map((board) => ({
                label: `That week next to a ${board.code} premium week (${naira(board.weekNaira)})`,
                pair: board.times,
              })),
            ]}
            footer={
              calc.dailyCreditsCost ? (
                <>
                  Premium&apos;s free credits, {calc.dailyCredits} a day, pay for up to {calc.dailyCredits}{" "}
                  {calc.dailyCredits === 1 ? "answer" : "answers"}, fewer in a long chat where one costs 2. All used, they cost us about{" "}
                  {calc.dailyCreditsCost} a day ({calc.dailyCreditsWeekCost} a week).{" "}
                  {calc.freeOverCap ? null : (
                    <>
                      Only students with bought credits can get near the cap, and they pay {creditPriceText(creditPrice)} a credit for
                      answers that cost us about {calc.costEachNaira}.{" "}
                    </>
                  )}
                  The cap is there to stop a runaway chat or a bug, not normal use.
                </>
              ) : (
                "The figures per answer fill in once Spark has answered students for a few days."
              )
            }
          />
          <CompareTable
            title="Whole platform"
            rows={[
              { label: "Limit for one day", pair: calc.all.limit },
              { label: "Answers it pays for in a day", pair: calc.all.answers },
              { label: "Premium students using up their daily credits", pair: calc.all.premium },
              { label: "Students at their cap that it takes to reach it", pair: calc.all.capped },
              { label: "Cost if it is reached every day for 30 days", pair: calc.all.month },
              { label: "Your Claude balance lasts at least", pair: calc.all.balance },
              { label: "At today's pace, Spark switches off", pair: calc.all.pace },
            ]}
          />
          {calc.warnings.map((warning) => (
            <SparkNote key={warning.text} tone={warning.tone}>
              {warning.text}
            </SparkNote>
          ))}
        </div>
      </div>

      <SparkDialog open={confirmOpen} title="Change Spark's limits?" busy={save.isPending} onClose={() => setConfirmOpen(false)}>
        <dl className="flex flex-col gap-2 text-[length:var(--sb-text-sm)]">
          {[
            ...(summary.daily ? [["Premium daily credits", summary.daily]] : []),
            ["Whole platform, per day", summary.platform],
            ["Each student, per day", summary.student],
            ["Naira per dollar", summary.rate],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-[var(--sb-text-secondary)]">{label}</dt>
              <dd className="sb-nums text-right font-mono text-[var(--sb-text)]">{value}</dd>
            </div>
          ))}
        </dl>
        {summary.warning ? <SparkNote tone="warning">{summary.warning}</SparkNote> : null}
        <p className="text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">
          Every student gets the new limits within 5 seconds. The change goes in the log with your name.
        </p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => setConfirmOpen(false)} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="button" data-autofocus onClick={() => save.mutate()} isLoading={save.isPending}>
            Save limits
          </Button>
        </div>
      </SparkDialog>
    </section>
  );
}
