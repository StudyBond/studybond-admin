"use client";

import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { cn } from "@/lib/utils/cn";
import { toast } from "sonner";

export const KNOWLEDGE_KEY = ["admin", "spark", "knowledge"] as const;

/** 44px high on a phone, the usual height from a tablet up. */
export const TOUCH = "max-md:h-11";

export const CARD = "rounded-[var(--sb-radius-lg)] border border-[var(--sb-border)] bg-[var(--sb-surface-1)] p-[18px]";

export const MUTED = "text-[length:var(--sb-text-xs)] leading-relaxed text-[var(--sb-text-tertiary)]";

export const LINK = "text-[var(--sb-accent-text)] underline underline-offset-2";

export function failToast(title: string, error: unknown) {
  toast.error(title, { description: <ApiErrorMessage error={error} fallback="Please try again." /> });
}

export function Count({ id, length, limit }: { id?: string; length: number; limit: number }) {
  return (
    <p id={id} className={cn("sb-nums text-right", MUTED, length > limit && "text-[var(--sb-danger)]")}>
      {length} of {limit} letters
    </p>
  );
}

export function Problem({ id, children }: { id?: string; children?: string }) {
  return children ? (
    <p id={id} className="text-[length:var(--sb-text-xs)] text-[var(--sb-danger)]">
      {children}
    </p>
  ) : null;
}
