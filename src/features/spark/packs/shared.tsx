"use client";

import { adminSparkApi } from "@/lib/api/admin-spark";
import type { AdminSparkPacks } from "@/lib/api/types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRef } from "react";
import { toast } from "sonner";
import { failToast, LINK } from "../knowledge/shared";
import { samePacks } from "../lib/packs";

const PACKS_KEY = ["admin", "spark", "packs"] as const;

/** The colour goes on a span: globals.css resets it on every link. */
export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href}>
      <span className={LINK}>{children}</span>
    </Link>
  );
}

export function usePacks() {
  return useQuery({ queryKey: PACKS_KEY, queryFn: adminSparkApi.packs, refetchInterval: 60_000 });
}

export type PacksSave = {
  /** The packs as the confirm dialog showed them. */
  shown: AdminSparkPacks;
  /** What they should be afterwards. */
  expected: AdminSparkPacks;
  send: () => Promise<AdminSparkPacks>;
  success: string;
  fail: string;
  onSaved: () => void;
  /** The packs are not what the dialog showed, so nothing was sent. */
  onStale: (now: AdminSparkPacks) => void;
};

/**
 * Saves a change to the packs. It reads them again first: these are real
 * prices, so nobody should confirm numbers that are no longer true.
 */
export function useSavePacks() {
  const queryClient = useQueryClient();
  const busy = useRef(false);

  const show = async (data: AdminSparkPacks) => {
    /* A refresh that started before the save must not put the old packs back. */
    await queryClient.cancelQueries({ queryKey: PACKS_KEY });
    queryClient.setQueryData(PACKS_KEY, data);
  };

  const mutation = useMutation({
    mutationFn: async (save: PacksSave) => {
      const now = await adminSparkApi.packs();
      if (!samePacks(save.shown, now)) return { sent: false, data: now };
      return { sent: true, data: await save.send() };
    },
    onSuccess: async ({ sent, data }, save) => {
      await show(data);
      if (!sent) {
        save.onStale(data);
        return;
      }
      if (samePacks(save.expected, data)) toast.success(save.success);
      else toast.warning(save.success, { description: "Someone else changed the packs at the same time. Check the numbers on the page." });
      save.onSaved();
    },
    onError: (error, save) => {
      failToast(save.fail, error);
      /* The change can have been saved even when the answer was lost. */
      void queryClient.invalidateQueries({ queryKey: PACKS_KEY });
    },
    onSettled: () => {
      busy.current = false;
    },
  });

  return {
    isSaving: mutation.isPending,
    save: (next: PacksSave) => {
      if (busy.current) return;
      busy.current = true;
      mutation.mutate(next);
    },
  };
}
