import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { toast } from "sonner";

export function showVideoError(title: string, error: unknown) {
  toast.error(title, { description: <ApiErrorMessage error={error} fallback="Please try again." /> });
}
