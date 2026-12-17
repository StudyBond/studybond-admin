"use client";

import { adminNotesApi, type NoteDetail } from "@/lib/api/admin-notes";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

const LIST = ["admin", "study-notes", "list"] as const;
const one = (id: number) => ["admin", "study-notes", "note", id] as const;

export function useNotes() {
  return useQuery({ queryKey: LIST, queryFn: adminNotesApi.list, staleTime: 15_000 });
}

export function useNote(id: number) {
  return useQuery({
    queryKey: one(id),
    queryFn: () => adminNotesApi.get(id),
    enabled: Number.isFinite(id),
    staleTime: 15_000,
  });
}

/** Every change answers with the whole note, so the page shows it at once. */
export function useNoteAction<T>(id: number, action: (input: T) => Promise<NoteDetail>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: (detail) => {
      queryClient.setQueryData(one(id), detail);
      void queryClient.invalidateQueries({ queryKey: LIST });
    },
  });
}
