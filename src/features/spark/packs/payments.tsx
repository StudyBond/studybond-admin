"use client";

import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DataTable, type Column } from "@/components/ui/data-table";
import { SectionTitle } from "@/components/ui/page-header";
import { Pagination } from "@/components/ui/toolbar";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkPackPayment } from "@/lib/api/types";
import { cn } from "@/lib/utils/cn";
import { formatInteger } from "@/lib/utils/format";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { MUTED } from "../knowledge/shared";
import { creditCount, heldDetails, nairaPrice, noStudentText, type PackPaymentStatus, PAYMENT_STATUS } from "../lib/packs";
import { lagosDayTimeYear } from "../lib/spark-format";
import { TextLink } from "./shared";

const PAGE_SIZE = 20;

const TONES: Record<PackPaymentStatus, BadgeTone> = {
  SUCCESS: "success",
  PENDING: "info",
  ABANDONED: "neutral",
  FAILED: "neutral",
  REVERSED: "neutral",
  HELD: "warning",
};

const FILTERS = [
  { label: "All payments", value: "" },
  ...(Object.keys(PAYMENT_STATUS) as PackPaymentStatus[]).map((status) => ({ label: PAYMENT_STATUS[status], value: status as string })),
];

async function copyReference(reference: string) {
  try {
    await navigator.clipboard.writeText(reference);
    toast.success("Reference copied");
  } catch {
    toast.error("Could not copy the reference", { description: "Select the text and copy it by hand." });
  }
}

function HeldReason({ payment }: { payment: AdminSparkPackPayment }) {
  const { why, todo, expected, paid } = heldDetails(payment);
  return (
    <div className="mt-1.5 flex flex-col gap-0.5 text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-secondary)]">
      <p>{why}</p>
      <p className="sb-nums">
        Expected: <span className="text-[var(--sb-text)]">{expected}</span>. Paystack says: <span className="text-[var(--sb-text)]">{paid}</span>.
      </p>
      <p className="text-[var(--sb-warning)]">{todo}</p>
    </div>
  );
}

const columns: Column<AdminSparkPackPayment>[] = [
  {
    key: "student",
    header: "Student",
    primary: true,
    width: "16%",
    cell: ({ student, board, ...payment }) => (
      <>
        {student ? (
          <TextLink href={`/users/${student.id}`}>{student.name}</TextLink>
        ) : (
          <span className="text-[var(--sb-text-tertiary)]">{noStudentText(payment)}</span>
        )}
        {board ? <span className={cn("block font-normal", MUTED)}>{board}</span> : null}
      </>
    ),
  },
  {
    key: "pack",
    header: "Pack",
    width: "13%",
    cell: (payment) =>
      payment.heldReason === "NO_CHECKOUT" ? (
        <span className="text-[var(--sb-text-tertiary)]">Unknown</span>
      ) : (
        <span className="sb-nums">
          <span className="block text-[var(--sb-text)]">{nairaPrice(payment.priceNaira)}</span>
          <span className="block">{creditCount(payment.credits)}</span>
        </span>
      ),
  },
  {
    key: "when",
    header: "When",
    width: "20%",
    cell: (payment) => (
      <span className="sb-nums">
        <span className="block">
          Started <span className="whitespace-nowrap">{lagosDayTimeYear(payment.createdAt)}</span>
        </span>
        {payment.paidAt ? (
          <span className="block">
            Paid <span className="whitespace-nowrap">{lagosDayTimeYear(payment.paidAt)}</span>
          </span>
        ) : null}
      </span>
    ),
  },
  {
    key: "status",
    header: "Status",
    width: "29%",
    wideOnCard: true,
    cell: (payment) => (
      <>
        <Badge tone={TONES[payment.status] ?? "neutral"}>{PAYMENT_STATUS[payment.status] ?? payment.status}</Badge>
        {payment.status === "HELD" ? <HeldReason payment={payment} /> : null}
        {payment.status === "FAILED" && payment.gatewayResponse ? (
          <p className={cn("mt-1 break-words", MUTED)}>{payment.gatewayResponse}</p>
        ) : null}
      </>
    ),
  },
  {
    key: "reference",
    header: "Reference",
    width: "22%",
    wideOnCard: true,
    cell: (payment) => (
      <span className="flex items-center gap-1.5">
        <span className="min-w-0 break-all font-mono text-[length:var(--sb-text-xs)]">{payment.reference}</span>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="max-md:h-11 max-md:w-11"
          aria-label={`Copy reference ${payment.reference}`}
          onClick={() => void copyReference(payment.reference)}
        >
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </span>
    ),
  },
];

function HeldWarning({ held, onShow }: { held: number; onShow: (() => void) | null }) {
  return (
    <section
      aria-label="Held payments"
      className="flex flex-wrap items-start justify-between gap-4 rounded-[var(--sb-radius-lg)] border border-[rgba(245,181,68,0.22)] bg-[rgba(245,181,68,0.08)] px-[18px] py-4 text-[#f5d08a]"
    >
      <div className="min-w-0 flex-[1_1_420px] text-[length:var(--sb-text-sm)] leading-relaxed">
        <h3 className="text-[length:var(--sb-text-md)] font-semibold text-[var(--sb-text)]">
          {held === 1 ? "1 payment is held: paid, but no credits added" : `${formatInteger(held)} payments are held: paid, but no credits added`}
        </h3>
        <p className="mt-1">
          For each one, refund it in Paystack, or give the credits by hand on the{" "}
          <TextLink href="/spark">Spark page</TextLink>
          . Do one, not both. Only a superadmin can give credits.
        </p>
        <p className="mt-1">
          A payment stays in this list after you deal with it: there is no way to mark it as done yet. When you give credits, put the payment
          reference in the note. Before you give any, check the student&apos;s last credit moves there, so nobody does it twice.
        </p>
      </div>
      {onShow ? (
        <Button type="button" variant="secondary" className="max-md:h-11" onClick={onShow}>
          Show held payments
        </Button>
      ) : null}
    </section>
  );
}

/** Every payment for a pack. The server puts held ones first. */
export function PackPayments() {
  const [status, setStatus] = useState<PackPaymentStatus | "">("");
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["admin", "spark", "pack-payments", status, page],
    queryFn: () => adminSparkApi.packPayments({ status: status || undefined, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const data = query.data;

  const filter = (next: PackPaymentStatus | "") => {
    setStatus(next);
    setPage(1);
  };
  const filterLabel = FILTERS.find((option) => option.value === status)?.label ?? "All payments";
  /* Payments change status, so a filtered page can empty while it is open. */
  const pastTheEnd = page > 1 && data?.payments.length === 0;

  return (
    <section className="flex flex-col gap-3.5">
      <SectionTitle
        title="Payments"
        description="Refunding a payment in Paystack does not take the credits back."
        action={
          <CustomSelect
            aria-label={`Show: ${filterLabel}`}
            className="w-full sm:w-48"
            value={status}
            onValueChange={(value) => filter(value as PackPaymentStatus | "")}
            options={FILTERS}
          />
        }
      />
      {data && data.held > 0 ? <HeldWarning held={data.held} onShow={status === "HELD" ? null : () => filter("HELD")} /> : null}
      <div aria-busy={query.isPlaceholderData || undefined} className={cn(query.isPlaceholderData && "opacity-60")}>
        <DataTable
          caption="Credit pack payments"
          items={data?.payments ?? []}
          columns={columns}
          getKey={(payment) => payment.id}
          isLoading={query.isLoading}
          error={data ? undefined : query.error}
          onRetry={() => void query.refetch()}
          emptyTitle={pastTheEnd ? "Nothing on this page now" : status ? "No payments like this" : "No payments yet"}
          emptyDescription={
            pastTheEnd ? undefined : status ? "Pick All payments to see the rest." : "When a student opens a payment for a pack, it shows here."
          }
          emptyAction={
            pastTheEnd ? (
              <Button type="button" variant="secondary" size="sm" onClick={() => setPage(1)}>
                Back to the first page
              </Button>
            ) : null
          }
        />
      </div>
      {data && !pastTheEnd ? (
        <Pagination
          page={data.pagination.page}
          totalPages={data.pagination.totalPages}
          total={data.pagination.total}
          pageSize={data.pagination.limit}
          onPageChange={setPage}
        />
      ) : null}
    </section>
  );
}
