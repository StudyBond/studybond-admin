"use client";

import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { NoteWorkspace } from "@/features/notes/components/note-workspace";
import { useNote } from "@/features/notes/hooks/use-notes";
import { useParams } from "next/navigation";

export default function NotePage() {
  const id = Number.parseInt(useParams<{ id: string }>().id, 10);
  const query = useNote(id);

  if (!Number.isFinite(id)) return <EmptyState title="This note is not here" description="Go back to Study notes to find it." />;
  if (query.data) return <NoteWorkspace key={id} detail={query.data} />;
  if (query.isError) return <ErrorState title="Could not load this note" error={query.error} onRetry={() => query.refetch()} />;
  return <Skeleton className="h-[70vh] w-full" />;
}
