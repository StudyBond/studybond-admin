import type { AdminSparkPack, AdminSparkPackPayment, AdminSparkPacks } from "@/lib/api/types";
import { describe, expect, it } from "vitest";
import {
  bestValueId,
  creditPriceRange,
  creditPriceText,
  heldDetails,
  noStudentText,
  offerText,
  packWarnings,
  paidText,
  pricePerCredit,
  readDraft,
  readWhole,
  samePacks,
  withChange,
} from "./packs";

const pack = (id: number, credits: number, priceNaira: number, onSale = true): AdminSparkPack => ({
  id,
  credits,
  priceNaira,
  pricePerCredit: Number((priceNaira / credits).toFixed(2)),
  position: id,
  onSale,
  updatedAt: "2026-12-29T10:00:00.000Z",
});
const limits = { minCredits: 5, maxCredits: 900, minNaira: 150, maxNaira: 40_000 };
const shop = (packs = [pack(1, 20, 200), pack(2, 60, 500), pack(3, 160, 1200)], onSale = true): AdminSparkPacks => ({ onSale, packs, limits });

describe("best value", () => {
  it("is the cheapest per credit among packs on sale", () => {
    expect(bestValueId(shop().packs)).toBe(3);
    expect(bestValueId([pack(1, 20, 200), pack(2, 60, 500), pack(3, 160, 1200, false)])).toBe(2);
  });

  it("gives a tie to the bigger pack, in either order", () => {
    expect(bestValueId([pack(1, 20, 200), pack(2, 50, 500)])).toBe(2);
    expect(bestValueId([pack(1, 50, 500), pack(2, 20, 200)])).toBe(1);
  });

  it("sees a difference that rounding to kobo would hide", () => {
    expect(pricePerCredit({ credits: 900, priceNaira: 9001 })).toBe(10);
    expect(bestValueId([pack(1, 900, 9001), pack(2, 20, 200)])).toBe(2);
  });

  it("is nobody when nothing is on sale", () => {
    expect(bestValueId([])).toBeNull();
    expect(bestValueId([pack(1, 20, 200, false)])).toBeNull();
  });
});

describe("what the student will see", () => {
  it("reads as one line", () => {
    expect(offerText({ credits: 60, priceNaira: 500 })).toBe("₦500 for 60 credits, ₦8.33 a credit");
    expect(offerText({ credits: 1, priceNaira: 40_000 })).toBe("₦40,000 for 1 credit, ₦40,000.00 a credit");
  });
});

describe("reading the boxes", () => {
  it("takes whole numbers only and never drops a decimal point", () => {
    expect(["1200", " 60 ", "1,200"].map(readWhole)).toEqual([1200, 60, 1200]);
    for (const bad of ["", "12.5", "12.00", "-5", "1e3", "1,2", "12,00", "₦500", "abc"]) expect(readWhole(bad), bad).toBeNull();
  });

  it("sends only the box that changed", () => {
    expect(readDraft({ credits: null, price: "600" }, pack(2, 60, 500), limits)).toMatchObject({ change: { priceNaira: 600 }, canSave: true });
    expect(readDraft({ credits: "70", price: null }, pack(2, 60, 500), limits).change).toEqual({ credits: 70 });
    expect(readDraft({ credits: "70", price: "600" }, pack(2, 60, 500), limits).change).toEqual({ credits: 70, priceNaira: 600 });
  });

  it("leaves out the untouched price when someone else changes it", () => {
    const read = readDraft({ credits: "70", price: null }, pack(2, 60, 900), limits);
    expect(read.change).toEqual({ credits: 70 });
  });

  it("has nothing to save when the number is the saved one", () => {
    expect(readDraft({ credits: "60", price: null }, pack(2, 60, 500), limits)).toMatchObject({ change: {}, canSave: false });
    expect(readDraft({ credits: null, price: null }, pack(2, 60, 500), limits).canSave).toBe(false);
  });

  it("uses the server's limits, edges included", () => {
    const read = (credits: string | null, price: string | null) => readDraft({ credits, price }, pack(2, 60, 500), limits);
    expect(read("5", "150").canSave).toBe(true);
    expect(read("900", "40000").canSave).toBe(true);
    expect(read("4", null).creditsError).toBe("A whole number, from 5 to 900.");
    expect(read("901", null).canSave).toBe(false);
    expect(read(null, "149").priceError).toBe("A whole number of naira, from ₦150 to ₦40,000.");
    expect(read("70", "40001").canSave).toBe(false);
    expect(read("", null).canSave).toBe(false);
  });
});

describe("warnings", () => {
  it("says when a bigger pack costs more per credit", () => {
    expect(packWarnings(shop(), 3, { priceNaira: 1600 })).toEqual([
      "The bigger pack costs more per credit: ₦10.00 a credit for 160, but ₦8.33 a credit for 60.",
    ]);
    expect(packWarnings(shop(), 1, { priceNaira: 140 })).toHaveLength(2);
    expect(packWarnings(shop(), 3, { priceNaira: 1100 })).toEqual([]);
  });

  it("ignores packs that are off sale, and checks one that is put on sale", () => {
    const packs = [pack(1, 20, 200), pack(2, 60, 900, false)];
    expect(packWarnings(shop(packs), 1, { priceNaira: 190 })).toEqual([]);
    expect(packWarnings(shop(packs), 2, { onSale: true })).toHaveLength(1);
  });

  it("says when the price per credit moves by more than half, up or down", () => {
    const one = shop([pack(1, 100, 1000)]);
    const says = (change: object) => packWarnings(one, 1, change).some((text) => text.includes("more than half"));
    expect(says({ priceNaira: 1500 })).toBe(false);
    expect(says({ priceNaira: 1501 })).toBe(true);
    expect(says({ priceNaira: 500 })).toBe(false);
    expect(says({ priceNaira: 499 })).toBe(true);
    expect(says({ credits: 10 })).toBe(true);
    expect(says({ credits: 200, priceNaira: 2000 })).toBe(false);
  });

  it("says when the last pack on sale is switched off while selling is on", () => {
    const packs = [pack(1, 20, 200), pack(2, 60, 500, false)];
    expect(packWarnings(shop(packs), 1, { onSale: false })[0]).toContain("last pack on sale");
    expect(packWarnings(shop(packs, false), 1, { onSale: false })).toEqual([]);
    expect(packWarnings(shop(), 1, { onSale: false })).toEqual([]);
  });
});

describe("noticing someone else's change", () => {
  it("compares what is sold, not when it was saved", () => {
    const later = shop();
    later.packs[0].updatedAt = "2026-12-30T10:00:00.000Z";
    expect(samePacks(shop(), later)).toBe(true);
    expect(samePacks(shop(), withChange(shop(), 2, { priceNaira: 501 }))).toBe(false);
    expect(samePacks(shop(), withChange(shop(), 2, { onSale: false }))).toBe(false);
    expect(samePacks(shop(), { ...shop(), onSale: false })).toBe(false);
  });
});

describe("the credit price range for the limits panel", () => {
  it("uses the packs on sale", () => {
    expect(creditPriceRange(shop().packs)).toEqual({ cheapest: 7.5, dearest: 10 });
    expect(creditPriceRange([pack(1, 20, 200), pack(2, 50, 1000, false)])).toEqual({ cheapest: 10, dearest: 10 });
  });

  it("uses all packs when none is on sale, and the fixed numbers when there are none", () => {
    expect(creditPriceRange([pack(1, 10, 200, false), pack(2, 50, 500, false)])).toEqual({ cheapest: 10, dearest: 20 });
    expect(creditPriceRange(undefined)).toEqual({ cheapest: 7.5, dearest: 10 });
    expect(creditPriceRange([])).toEqual({ cheapest: 7.5, dearest: 10 });
  });

  it("reads as it did with the fixed numbers", () => {
    expect(creditPriceText(creditPriceRange(undefined))).toBe("₦7.50 to ₦10");
    expect(creditPriceText({ cheapest: 8, dearest: 8 })).toBe("₦8");
  });
});

describe("held payments", () => {
  const held = (over: Partial<AdminSparkPackPayment>): AdminSparkPackPayment => ({
    id: "1",
    reference: "SBSPK-1-a",
    status: "HELD",
    heldReason: "AMOUNT_MISMATCH",
    student: { id: 7, name: "Ada Obi" },
    board: "JAMB",
    packId: 2,
    credits: 60,
    priceNaira: 500,
    currency: "NGN",
    paystackAmount: 450.5,
    paystackCurrency: "NGN",
    channel: "card",
    gatewayResponse: "Approved",
    createdAt: "2026-12-29T10:00:00.000Z",
    paidAt: "2026-12-29T10:02:00.000Z",
    creditedAt: null,
    ...over,
  });

  it("shows what was expected next to what was paid", () => {
    expect(heldDetails(held({}))).toMatchObject({ expected: "₦500", paid: "₦450.50" });
    expect(heldDetails(held({ heldReason: "CURRENCY_MISMATCH", paystackAmount: 500, paystackCurrency: "USD" })).paid).toBe("USD 500");
    expect(paidText(null, "NGN")).toBe("not known");
  });

  it("does not pass off the paid amount as the price when there was no checkout", () => {
    expect(heldDetails(held({ heldReason: "NO_CHECKOUT", credits: 0, student: null, paystackAmount: 500 }))).toMatchObject({
      expected: "not known",
      paid: "₦500",
    });
  });

  it("only offers a refund when the account is gone", () => {
    expect(heldDetails(held({ heldReason: "ACCOUNT_DELETED", student: null })).todo).toMatch(/^Refund it\./);
  });

  it("still says something for a reason it doesn't know", () => {
    expect(heldDetails(held({ heldReason: "NEW_REASON" as never })).why).toBe("The server did not say why.");
  });

  it("names a missing student", () => {
    expect(noStudentText({ heldReason: "NO_CHECKOUT" })).toBe("Unknown");
    expect(noStudentText({ heldReason: "ACCOUNT_DELETED" })).toBe("Deleted account");
    expect(noStudentText({ heldReason: null })).toBe("Deleted account");
  });
});
