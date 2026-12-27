"use client";

import { cn } from "@/lib/utils/cn";
import { useState } from "react";

/** The upright cover of a Short. Older ones only have the wide picture, with
    the upright one in its middle, so cropping gives the same thing. For a
    missing picture YouTube sends a small grey one (120 px wide), not an
    error, so the size says which it is. */
const PLACEHOLDER_WIDTH = 120;

export function VideoCover({ youtubeId, alt = "", className }: { youtubeId: string; alt?: string; className?: string }) {
  const [missing, setMissing] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const file = missing === youtubeId ? "hqdefault" : "oardefault";
  return (
    // eslint-disable-next-line @next/next/no-img-element -- YouTube's own picture
    <img
      src={`https://i.ytimg.com/vi/${youtubeId}/${file}.jpg`}
      alt={alt}
      loading="lazy"
      onLoad={(e) => {
        if (file === "oardefault" && e.currentTarget.naturalWidth <= PLACEHOLDER_WIDTH) setMissing(youtubeId);
        else setShown(youtubeId);
      }}
      onError={() => setMissing(youtubeId)}
      className={cn("block bg-[var(--sb-surface-3)] object-cover", shown !== youtubeId && "invisible", className)}
    />
  );
}
