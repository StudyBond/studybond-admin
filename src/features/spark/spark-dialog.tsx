"use client";

import { cn } from "@/lib/utils/cn";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * The frame for the pause and save dialogs. Portalled to the body and
 * scroll-locked like the unsaved-changes dialog. Escape and the backdrop
 * close it, except while a request is running.
 */
export function SparkDialog({
  open,
  title,
  busy,
  tall,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  busy?: boolean;
  /** For a long form: the whole screen on a phone, and it scrolls. */
  tall?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
      /* The button that opened it can be gone, for example on a deleted card. */
      if (opener?.isConnected) opener.focus?.();
      else document.querySelector<HTMLElement>("[data-focus-fallback]")?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(
        ref.current?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input:not(:disabled), textarea:not(:disabled)") ?? [],
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      /* A button that was busy or has gone leaves focus outside; bring it back. */
      if (!ref.current?.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className={cn("sb-fade fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4", tall && "max-sm:p-0")}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "flex w-full max-w-[460px] flex-col gap-3.5 rounded-[var(--sb-radius-xl)] border border-[var(--sb-border-hover)] bg-[var(--sb-surface-2)] p-[22px] shadow-[var(--sb-shadow-xl)]",
          tall && "max-h-full overflow-y-auto overscroll-contain sm:max-w-[560px] max-sm:h-full max-sm:max-w-none max-sm:rounded-none max-sm:border-0 [&>*]:shrink-0",
        )}
      >
        <h2 id={titleId} className="text-[length:var(--sb-text-lg)] font-semibold text-[var(--sb-text)]">
          {title}
        </h2>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** The coloured note boxes the mockup uses under the tables and in dialogs. */
export function SparkNote({
  tone,
  children,
  className = "",
}: {
  tone: "warning" | "danger" | "info" | "plain" | "success";
  children: React.ReactNode;
  className?: string;
}) {
  const styles = {
    warning: "border border-[rgba(245,181,68,0.22)] bg-[rgba(245,181,68,0.08)] text-[#f5d08a]",
    danger: "border border-[rgba(248,113,113,0.22)] bg-[rgba(248,113,113,0.08)] text-[#fca5a5]",
    info: "border border-[rgba(96,165,250,0.22)] bg-[rgba(96,165,250,0.08)] text-[#bfdbfe]",
    success: "border border-[rgba(74,222,128,0.22)] bg-[rgba(74,222,128,0.08)] text-[#86efac]",
    plain: "bg-[var(--sb-surface-2)] text-[var(--sb-text-secondary)]",
  }[tone];
  return (
    <p className={`rounded-[var(--sb-radius)] px-3.5 py-2.5 text-[length:var(--sb-text-sm)] leading-relaxed ${styles} ${className}`}>
      {children}
    </p>
  );
}
