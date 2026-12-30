"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkPacks } from "@/lib/api/types";
import { useId, useState } from "react";
import { toast } from "sonner";
import { CARD, TOUCH } from "../knowledge/shared";
import { offerText } from "../lib/packs";
import { SparkDialog, SparkNote } from "../spark-dialog";
import { useSavePacks } from "./shared";

const BODY = "text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-text-secondary)]";

function whatStudentsSee(onSale: boolean, count: number) {
  if (!onSale) return "Students can't buy credits. The website shows them no packs.";
  if (count === 0) return "Selling is on, but no pack is on sale, so students have nothing to buy.";
  return `Students can buy credits with real money on the website. They see ${count === 1 ? "1 pack" : `${count} packs`}.`;
}

/** The switch for selling as a whole. Superadmin only. */
export function Selling({ data, isSuperadmin }: { data: AdminSparkPacks; isSuperadmin: boolean }) {
  /* The packs as they were when the dialog opened, so the list can't change under the person reading it. */
  const [shown, setShown] = useState<AdminSparkPacks | null>(null);
  const [stale, setStale] = useState(false);
  const { save, isSaving } = useSavePacks();
  const blockedId = useId();

  const onSaleCount = data.packs.filter((pack) => pack.onSale).length;
  const blocked = !data.onSale && onSaleCount === 0;
  const turningOn = shown ? !shown.onSale : false;
  const willSell = shown?.packs.filter((pack) => pack.onSale) ?? [];
  const close = () => setShown(null);

  const confirm = () => {
    if (!shown) return;
    save({
      shown,
      expected: { ...shown, onSale: turningOn },
      send: () => adminSparkApi.setPacksOnSale(turningOn),
      success: turningOn ? "Credit packs are on sale" : "Credit packs are not on sale now",
      fail: turningOn ? "Could not start selling" : "Could not stop selling",
      onSaved: close,
      onStale: (now) => {
        if (now.onSale === turningOn) {
          toast.info(turningOn ? "Someone else already started selling" : "Someone else already stopped selling");
          close();
          return;
        }
        setShown(now);
        setStale(true);
      },
    });
  };

  return (
    <section className={`${CARD} flex flex-wrap items-start justify-between gap-4`}>
      <div className="min-w-0 flex-[1_1_320px]">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-[length:var(--sb-text-lg)] font-semibold tracking-tight text-[var(--sb-text)]">Selling</h2>
          <Badge tone={data.onSale ? "success" : "neutral"} dot>
            {data.onSale ? "On sale" : "Not on sale"}
          </Badge>
        </div>
        <p className={`mt-1.5 ${BODY}`}>{whatStudentsSee(data.onSale, onSaleCount)}</p>
        {!isSuperadmin ? (
          <p className={`mt-1 ${BODY}`}>Only a superadmin can change this.</p>
        ) : blocked ? (
          <p id={blockedId} className="mt-1 text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-warning)]">
            You can&apos;t start selling yet: no pack is on sale, so there would be nothing to buy. Put a pack on sale first.
          </p>
        ) : null}
      </div>
      {isSuperadmin ? (
        <Button
          type="button"
          variant={data.onSale ? "danger" : "primary"}
          className={`${TOUCH} max-sm:w-full`}
          disabled={blocked}
          aria-describedby={blocked ? blockedId : undefined}
          onClick={() => {
            setStale(false);
            setShown(data);
          }}
        >
          {data.onSale ? "Stop selling" : "Start selling"}
        </Button>
      ) : null}

      <SparkDialog
        open={shown !== null}
        title={turningOn ? "Start selling credit packs?" : "Stop selling credit packs?"}
        busy={isSaving}
        onClose={close}
      >
        {stale ? (
          <div role="alert">
            <SparkNote tone="danger">Someone else just changed the packs. Nothing was switched. Check the packs again.</SparkNote>
          </div>
        ) : null}
        {turningOn ? (
          <>
            <p className={BODY}>Students can pay real money on the website straight away. These packs will be on sale:</p>
            {willSell.length ? (
              <ul className="flex flex-col gap-1.5 rounded-[var(--sb-radius)] bg-[var(--sb-surface-1)] px-3.5 py-2.5">
                {willSell.map((pack) => (
                  <li key={pack.id} className="sb-nums text-[length:var(--sb-text-sm)] text-[var(--sb-text)]">
                    {offerText(pack)}
                  </li>
                ))}
              </ul>
            ) : (
              <SparkNote tone="warning">No pack is on sale now, so you can&apos;t start selling. Put a pack on sale first.</SparkNote>
            )}
            <p className={BODY}>Right after this, buy one small pack yourself with real money. Check that the credits are added.</p>
          </>
        ) : (
          <p className={BODY}>Students can&apos;t start a new payment. Anyone who is already paying still gets their credits.</p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" className={TOUCH} data-autofocus onClick={close} disabled={isSaving}>
            Cancel
          </Button>
          <Button
            type="button"
            variant={turningOn ? "primary" : "danger"}
            className={TOUCH}
            onClick={confirm}
            disabled={turningOn && willSell.length === 0}
            isLoading={isSaving}
          >
            {turningOn ? "Start selling" : "Stop selling"}
          </Button>
        </div>
      </SparkDialog>
    </section>
  );
}
