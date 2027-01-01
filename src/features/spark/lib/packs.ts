import type { AdminSparkPack, AdminSparkPackChange, AdminSparkPackPayment, AdminSparkPacks } from "@/lib/api/types";
import { formatInteger } from "@/lib/utils/format";
import { CHEAPEST_PACK_CREDIT_NAIRA, DEAREST_PACK_CREDIT_NAIRA } from "./spark-calc";

/* The rules behind the Credit packs page. The server has the last word on all of them. */

type Offer = Pick<AdminSparkPack, "credits" | "priceNaira">;

export const nairaPrice = (amount: number) => `₦${formatInteger(amount)}`;
export const creditCount = (count: number) => `${formatInteger(count)} ${count === 1 ? "credit" : "credits"}`;
export const packName = (pack: Offer) => `${formatInteger(pack.credits)}-credit pack`;

/** Rounded to kobo the same way as the server. */
export const pricePerCredit = (pack: Offer) => Number((pack.priceNaira / pack.credits).toFixed(2));

export const perCreditText = (pack: Offer) =>
  `₦${pricePerCredit(pack).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} a credit`;

/** "₦500 for 60 credits, ₦8.33 a credit" */
export const offerText = (pack: Offer) => `${nairaPrice(pack.priceNaira)} for ${creditCount(pack.credits)}, ${perCreditText(pack)}`;

/** Below 0 when a is cheaper per credit than b. Whole numbers, so no rounding can hide a difference. */
const comparePerCredit = (a: Offer, b: Offer) => a.priceNaira * b.credits - b.priceNaira * a.credits;

/** The pack students see marked "Best value". Same rule as bestValueId on the server. */
export function bestValueId(packs: AdminSparkPack[]): number | null {
  let best: AdminSparkPack | null = null;
  for (const pack of packs) {
    if (!pack.onSale) continue;
    const difference = best ? comparePerCredit(pack, best) : -1;
    if (!best || difference < 0 || (difference === 0 && pack.credits > best.credits)) best = pack;
  }
  return best?.id ?? null;
}

/** "1200" and "1,200" are fine. "12.5" is not, and must never turn into 125. */
export function readWhole(text: string): number | null {
  const trimmed = text.trim();
  return /^(\d+|\d{1,3}(,\d{3})+)$/.test(trimmed) ? Number(trimmed.replaceAll(",", "")) : null;
}

/** What is typed in the boxes. Null for a box nobody has changed. */
export type PackDraft = { credits: string | null; price: string | null };

/**
 * Reads the boxes against the pack as it is now. Only a box the person
 * changed goes in `change`, so the other one keeps whatever is saved.
 */
export function readDraft(draft: PackDraft, pack: AdminSparkPack, limits: AdminSparkPacks["limits"]) {
  const credits = draft.credits === null ? pack.credits : readWhole(draft.credits);
  const price = draft.price === null ? pack.priceNaira : readWhole(draft.price);
  const creditsOk = draft.credits === null || (credits !== null && credits >= limits.minCredits && credits <= limits.maxCredits);
  const priceOk = draft.price === null || (price !== null && price >= limits.minNaira && price <= limits.maxNaira);

  const change: AdminSparkPackChange = {};
  if (creditsOk && credits !== null && credits !== pack.credits) change.credits = credits;
  if (priceOk && price !== null && price !== pack.priceNaira) change.priceNaira = price;

  return {
    creditsError: creditsOk ? undefined : `A whole number, from ${formatInteger(limits.minCredits)} to ${formatInteger(limits.maxCredits)}.`,
    priceError: priceOk ? undefined : `A whole number of naira, from ${nairaPrice(limits.minNaira)} to ${nairaPrice(limits.maxNaira)}.`,
    change,
    canSave: creditsOk && priceOk && Object.keys(change).length > 0,
  };
}

export function withChange(data: AdminSparkPacks, id: number, change: AdminSparkPackChange): AdminSparkPacks {
  return { ...data, packs: data.packs.map((pack) => (pack.id === id ? { ...pack, ...change } : pack)) };
}

/** True when both say the same about what is sold and for how much. */
export function samePacks(a: AdminSparkPacks, b: AdminSparkPacks) {
  const facts = (data: AdminSparkPacks) =>
    JSON.stringify([data.onSale, data.packs.map((pack) => [pack.id, pack.credits, pack.priceNaira, pack.onSale])]);
  return facts(a) === facts(b);
}

/** Things worth a second look before saving. None of them stops the save. */
export function packWarnings(data: AdminSparkPacks, id: number, change: AdminSparkPackChange): string[] {
  const before = data.packs.find((pack) => pack.id === id);
  if (!before) return [];
  const after = { ...before, ...change };
  const others = data.packs.filter((pack) => pack.id !== id && pack.onSale);

  if (before.onSale && !after.onSale) {
    return data.onSale && others.length === 0
      ? ["This is the last pack on sale. Selling stays on, but students will have nothing to buy."]
      : [];
  }

  const warnings: string[] = [];
  for (const other of others) {
    if (other.credits === after.credits) continue;
    const [bigger, smaller] = after.credits > other.credits ? [after, other] : [other, after];
    if (comparePerCredit(bigger, smaller) > 0) {
      warnings.push(
        `The bigger pack costs more per credit: ${perCreditText(bigger)} for ${formatInteger(bigger.credits)}, but ${perCreditText(smaller)} for ${formatInteger(smaller.credits)}.`,
      );
    }
  }
  if (Math.abs(comparePerCredit(after, before)) * 2 > before.priceNaira * after.credits) {
    warnings.push(`The price per credit changes by more than half, from ${perCreditText(before)} to ${perCreditText(after)}. Check for a typing mistake.`);
  }
  return warnings;
}

/** The cheapest and dearest bought credit, for the limits panel. */
export function creditPriceRange(packs: AdminSparkPack[] | undefined): { cheapest: number; dearest: number } {
  const onSale = packs?.filter((pack) => pack.onSale) ?? [];
  const used = onSale.length ? onSale : (packs ?? []);
  if (!used.length) return { cheapest: CHEAPEST_PACK_CREDIT_NAIRA, dearest: DEAREST_PACK_CREDIT_NAIRA };
  const prices = used.map((pack) => pack.priceNaira / pack.credits);
  return { cheapest: Math.min(...prices), dearest: Math.max(...prices) };
}

/** "₦7.50 to ₦10", or one price when they are the same. */
export function creditPriceText({ cheapest, dearest }: { cheapest: number; dearest: number }) {
  const text = (value: number) => `₦${value.toFixed(2).replace(/\.00$/, "")}`;
  return text(cheapest) === text(dearest) ? text(cheapest) : `${text(cheapest)} to ${text(dearest)}`;
}

/* ── Payments ── */

export type PackPaymentStatus = AdminSparkPackPayment["status"];

export const PAYMENT_STATUS: Record<PackPaymentStatus, string> = {
  SUCCESS: "Added",
  PENDING: "Waiting",
  ABANDONED: "Not finished",
  FAILED: "Failed",
  REVERSED: "Sent back",
  HELD: "Held",
};

const HELD: Record<NonNullable<AdminSparkPackPayment["heldReason"]>, { why: string; todo: string }> = {
  AMOUNT_MISMATCH: {
    why: "The amount paid is not the price of the pack.",
    todo: "Refund it, or give the credits by hand.",
  },
  CURRENCY_MISMATCH: {
    why: "It was paid in another currency.",
    todo: "Refund it, or give the credits by hand.",
  },
  OWNER_MISMATCH: {
    why: "Paystack's record does not match this student.",
    todo: "Find out who paid in Paystack first.",
  },
  ACCOUNT_DELETED: {
    why: "The account was deleted before the credits could be added.",
    todo: "Refund it. There is no account to give credits to.",
  },
  NO_CHECKOUT: {
    why: "We have no record of this checkout, so we don't know the student or the pack.",
    todo: "Find out who paid in Paystack first.",
  },
};

/** Paystack's amount can be in any currency, and can have kobo. */
export function paidText(amount: number | null, currency: string | null) {
  if (amount === null) return "not known";
  const places = Number.isInteger(amount) ? 0 : 2;
  const number = amount.toLocaleString("en-NG", { minimumFractionDigits: places, maximumFractionDigits: 2 });
  if (currency === "NGN") return `₦${number}`;
  return currency ? `${currency} ${number}` : `${number}, currency not known`;
}

export function heldDetails(payment: AdminSparkPackPayment) {
  const known = payment.heldReason ? HELD[payment.heldReason] : undefined;
  return {
    why: known?.why ?? "The server did not say why.",
    todo: known?.todo ?? "Check it in Paystack first.",
    /* With no checkout, the saved price is only a copy of what was paid. */
    expected: payment.heldReason === "NO_CHECKOUT" ? "not known" : paidText(payment.priceNaira, payment.currency),
    paid: paidText(payment.paystackAmount, payment.paystackCurrency),
  };
}

/** For a payment with no student on it. */
export const noStudentText = (payment: Pick<AdminSparkPackPayment, "heldReason">) =>
  payment.heldReason === "NO_CHECKOUT" ? "Unknown" : "Deleted account";
