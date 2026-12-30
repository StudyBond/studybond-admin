"use client";

import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { PageHeader, SectionTitle } from "@/components/ui/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminSession } from "@/features/admin-auth/hooks/use-admin-session";
import { CARD, MUTED } from "@/features/spark/knowledge/shared";
import { PackMoney } from "@/features/spark/packs/money";
import { PackCard } from "@/features/spark/packs/pack-card";
import { PackPayments } from "@/features/spark/packs/payments";
import { Selling } from "@/features/spark/packs/selling";
import { TextLink, usePacks } from "@/features/spark/packs/shared";
import { SparkNote } from "@/features/spark/spark-dialog";

/**
 * Spark credit packs. Any admin can see everything here. Prices and the
 * selling switch are superadmin only; the backend checks that too.
 */
export default function SparkPacksPage() {
  return (
    <div className="sb-enter space-y-8 pb-2">
      <PageHeader title="Credit packs" description="The Spark credits students can buy on the website, what they cost, and who has paid." />
      <Packs />
      <PackMoney />
      <PackPayments />
    </div>
  );
}

function Packs() {
  const session = useAdminSession();
  const packs = usePacks();
  const isSuperadmin = session.data?.user?.role === "SUPERADMIN";
  const data = packs.data;

  if (packs.isLoading || session.isLoading) {
    return (
      <div className="space-y-6" role="status" aria-label="Loading the packs">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (!data) {
    return <ErrorState title="Could not load the packs" error={packs.error} onRetry={() => void packs.refetch()} />;
  }

  return (
    <>
      {packs.isError ? (
        <SparkNote tone="warning">Could not refresh the packs just now. What you see here may be old.</SparkNote>
      ) : null}
      <Selling data={data} isSuperadmin={isSuperadmin} />
      <section className="flex flex-col gap-3.5">
        <SectionTitle
          title="The packs"
          description={
            data.onSale
              ? "Students see the packs marked On sale."
              : "Selling is off, so students see none of these. The packs marked On sale show once selling is on."
          }
        />
        {data.packs.length ? (
          <ul className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.packs.map((pack) => (
              <PackCard key={pack.id} data={data} pack={pack} isSuperadmin={isSuperadmin} />
            ))}
          </ul>
        ) : (
          <div className={CARD}>
            <EmptyState title="No packs yet" description="The server has no credit packs. Packs can't be added from this page." />
          </div>
        )}
        {isSuperadmin ? (
          <p className={MUTED}>
            Every change to the packs is kept in{" "}
            <TextLink href="/audit-logs">Audit logs</TextLink>, not in the changes on the Spark page.
          </p>
        ) : null}
      </section>
    </>
  );
}
