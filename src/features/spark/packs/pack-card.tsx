"use client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkPack, AdminSparkPackChange, AdminSparkPacks } from "@/lib/api/types";
import { useState } from "react";
import { toast } from "sonner";
import { CARD, MUTED, TOUCH } from "../knowledge/shared";
import {
  bestValueId,
  creditCount,
  nairaPrice,
  offerText,
  type PackDraft,
  packName,
  packWarnings,
  perCreditText,
  readDraft,
  withChange,
} from "../lib/packs";
import { lagosDayTimeYear } from "../lib/spark-format";
import { SparkDialog, SparkNote } from "../spark-dialog";
import { useSavePacks } from "./shared";

const BODY = "text-[length:var(--sb-text-sm)] leading-relaxed text-[var(--sb-text-secondary)]";
const UNTOUCHED: PackDraft = { credits: null, price: null };

type Pending = { shown: AdminSparkPacks; change: AdminSparkPackChange; stale: boolean };

const saleText = (onSale: boolean) => (onSale ? "On sale" : "Off sale");

/** One pack. A superadmin can change its numbers here and put it on or off sale. */
export function PackCard({ data, pack, isSuperadmin }: { data: AdminSparkPacks; pack: AdminSparkPack; isSuperadmin: boolean }) {
  /* The pack's updatedAt when editing began, or null when not editing. */
  const [editingFrom, setEditingFrom] = useState<string | null>(null);
  const [hasEdited, setHasEdited] = useState(false);
  const [draft, setDraft] = useState<PackDraft>(UNTOUCHED);
  const [pending, setPending] = useState<Pending | null>(null);
  const { save, isSaving } = useSavePacks();

  const editing = editingFrom !== null;
  const read = readDraft(draft, pack, data.limits);
  const isBest = bestValueId(data.packs) === pack.id;
  const typed = { ...pack, ...read.change };
  const readable = !read.creditsError && !read.priceError;

  const stopEditing = () => {
    setEditingFrom(null);
    setDraft(UNTOUCHED);
  };
  const ask = (change: AdminSparkPackChange) => setPending({ shown: data, change, stale: false });
  /* A box back at the saved number counts as untouched. */
  const type = (box: keyof PackDraft, value: string, saved: number) => setDraft((now) => ({ ...now, [box]: value === String(saved) ? null : value }));

  const confirm = () => {
    if (!pending) return;
    const { shown, change } = pending;
    const switching = change.onSale !== undefined;
    save({
      shown,
      expected: withChange(shown, pack.id, change),
      send: () => adminSparkApi.changePack(pack.id, change),
      success: switching ? `The ${packName(pack)} is ${change.onSale ? "on" : "off"} sale` : "Pack saved",
      fail: "Could not change the pack",
      onSaved: () => {
        setPending(null);
        stopEditing();
      },
      onStale: (now) => {
        const current = now.packs.find((item) => item.id === pack.id);
        const left = current ? leftToChange(current, change) : {};
        if (Object.keys(left).length === 0) {
          toast.info("Someone else already made this change");
          setPending(null);
          stopEditing();
          return;
        }
        setPending({ shown: now, change: left, stale: true });
      },
    });
  };

  return (
    <li className={`${CARD} flex min-w-0 flex-col gap-3.5`}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto text-[length:var(--sb-text-md)] font-semibold text-[var(--sb-text)]">{creditCount(pack.credits)}</h3>
        {isBest ? <Badge tone="brand">Best value</Badge> : null}
        <Badge tone={pack.onSale ? "success" : "neutral"}>{saleText(pack.onSale)}</Badge>
      </div>
      <div>
        <p className="sb-nums font-mono text-[length:var(--sb-text-2xl)] font-semibold leading-none text-[var(--sb-text)]">
          {nairaPrice(pack.priceNaira)}
        </p>
        <p className="sb-nums mt-1.5 text-[length:var(--sb-text-sm)] text-[var(--sb-text-secondary)]">{perCreditText(pack)}</p>
        <p className={`mt-1.5 ${MUTED}`}>Last changed {lagosDayTimeYear(pack.updatedAt)}</p>
      </div>

      {isSuperadmin && editing ? (
        <form
          className="flex flex-col gap-3 border-t border-[var(--sb-border)] pt-3.5"
          onSubmit={(event) => {
            event.preventDefault();
            if (read.canSave) ask(read.change);
          }}
        >
          <Field
            label="Credits"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            className={`font-mono ${TOUCH}`}
            value={draft.credits ?? String(pack.credits)}
            error={read.creditsError}
            onChange={(event) => type("credits", event.target.value, pack.credits)}
          />
          <Field
            label="Price in naira"
            inputMode="numeric"
            autoComplete="off"
            className={`font-mono ${TOUCH}`}
            value={draft.price ?? String(pack.priceNaira)}
            error={read.priceError}
            onChange={(event) => type("price", event.target.value, pack.priceNaira)}
          />
          {editingFrom !== pack.updatedAt ? (
            <SparkNote tone="warning">
              Someone else changed this pack while you were here. It is now {offerText(pack)}. Only the boxes you change are saved.
            </SparkNote>
          ) : null}
          <div aria-live="polite" className="flex flex-col gap-3 empty:hidden">
            {readable ? (
              <p className={BODY}>
                Students will see: <span className="sb-nums text-[var(--sb-text)]">{offerText(typed)}</span>
              </p>
            ) : null}
            {readable && read.canSave
              ? packWarnings(data, pack.id, read.change).map((text) => (
                  <SparkNote key={text} tone="warning">
                    {text}
                  </SparkNote>
                ))
              : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" className={TOUCH} disabled={!read.canSave}>
              Save pack
            </Button>
            <Button type="button" variant="secondary" className={TOUCH} onClick={stopEditing}>
              Cancel
            </Button>
          </div>
        </form>
      ) : isSuperadmin ? (
        <div className="mt-auto flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            className={TOUCH}
            autoFocus={hasEdited}
            aria-label={`Change the ${packName(pack)}`}
            onClick={() => {
              setHasEdited(true);
              setEditingFrom(pack.updatedAt);
            }}
          >
            Change
          </Button>
          <Button
            type="button"
            variant="secondary"
            className={TOUCH}
            aria-label={pack.onSale ? `Take the ${packName(pack)} off sale` : `Put the ${packName(pack)} on sale`}
            onClick={() => ask({ onSale: !pack.onSale })}
          >
            {pack.onSale ? "Take off sale" : "Put on sale"}
          </Button>
        </div>
      ) : null}

      <PackConfirm pending={pending} id={pack.id} isSaving={isSaving} onClose={() => setPending(null)} onConfirm={confirm} />
    </li>
  );
}

/** What is still different after someone else's save. */
function leftToChange(pack: AdminSparkPack, change: AdminSparkPackChange) {
  const left: AdminSparkPackChange = {};
  if (change.credits !== undefined && change.credits !== pack.credits) left.credits = change.credits;
  if (change.priceNaira !== undefined && change.priceNaira !== pack.priceNaira) left.priceNaira = change.priceNaira;
  if (change.onSale !== undefined && change.onSale !== pack.onSale) left.onSale = change.onSale;
  return left;
}

function PackConfirm({
  pending,
  id,
  isSaving,
  onClose,
  onConfirm,
}: {
  pending: Pending | null;
  id: number;
  isSaving: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const before = pending?.shown.packs.find((pack) => pack.id === id);
  if (!pending || !before) return null;

  const { shown, change, stale } = pending;
  const after = { ...before, ...change };
  const next = withChange(shown, id, change);
  const bestBefore = bestValueId(shown.packs);
  const bestAfter = bestValueId(next.packs);
  const newBest = next.packs.find((pack) => pack.id === bestAfter);
  const oldAndNew = (from: string, to: string) => (from === to ? `No change, ${from}` : `${from} → ${to}`);
  const rows = [
    ["Credits", oldAndNew(creditCount(before.credits), creditCount(after.credits))],
    ["Price", oldAndNew(nairaPrice(before.priceNaira), nairaPrice(after.priceNaira))],
    ["Price per credit", oldAndNew(perCreditText(before), perCreditText(after))],
    ["On sale", oldAndNew(before.onSale ? "Yes" : "No", after.onSale ? "Yes" : "No")],
  ];

  const name = packName(before);
  const title =
    change.onSale === undefined ? `Change the ${name}?` : change.onSale ? `Put the ${name} on sale?` : `Take the ${name} off sale?`;

  let students: string;
  if (!after.onSale) students = "Students don't see this pack while it is off sale.";
  else if (!shown.onSale) students = `Selling is off. When it is on, students will see: ${offerText(after)}.`;
  else students = `Students will see this straight away: ${offerText(after)}.`;

  return (
    <SparkDialog open title={title} busy={isSaving} onClose={onClose}>
      {stale ? (
        <div role="alert">
          <SparkNote tone="danger">Someone else just changed the packs. Nothing of yours was saved. Check the numbers again.</SparkNote>
        </div>
      ) : null}
      <dl className="flex flex-col gap-2 text-[length:var(--sb-text-sm)]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3">
            <dt className="shrink-0 text-[var(--sb-text-secondary)]">{label}</dt>
            <dd className="sb-nums text-right text-[var(--sb-text)]">{value}</dd>
          </div>
        ))}
      </dl>
      {packWarnings(shown, id, change).map((text) => (
        <SparkNote key={text} tone="warning">
          {text}
        </SparkNote>
      ))}
      <p className={BODY}>
        {students}
        {bestAfter !== bestBefore && newBest ? ` "Best value" moves to the ${packName(newBest)}.` : ""} Anyone already paying gets what they
        were shown.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" className={TOUCH} data-autofocus onClick={onClose} disabled={isSaving}>
          Cancel
        </Button>
        <Button type="button" className={TOUCH} onClick={onConfirm} isLoading={isSaving}>
          {change.onSale === undefined ? "Save pack" : change.onSale ? "Put on sale" : "Take off sale"}
        </Button>
      </div>
    </SparkDialog>
  );
}
