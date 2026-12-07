import type { ReactNode } from "react";

/* A notice body with its web addresses made clickable, the same way students
   see it in their inbox (studybond-web features/notifications/linked-text.tsx;
   keep the two finders in step). Catches "https://…", "www.…", bare addresses
   like "wa.me/123" and email addresses. Every link opens in a new tab, since
   student pages live on another site. Only http(s) and mailto links are made. */

const TLDS = "com|app|ng|org|net|io|co|me|edu|gov|info|link|ly|gl|gg|tv|ai|dev|uk|us";
const FINDER = new RegExp(
  [
    String.raw`([a-z0-9._%+-]+@(?:[a-z0-9-]+\.)+[a-z]{2,})`, // email
    String.raw`((?:https?:\/\/|www\.)[^\s<>"]+)`, // full address
    String.raw`((?:[a-z0-9-]+\.)+(?:${TLDS})(?:\.[a-z]{2})?(?::\d+)?(?:\/[^\s<>"]*)?)(?![a-z0-9@-])`, // bare address
  ].join("|"),
  "gi",
);

/** Drop a full stop, comma or unmatched ")" that ends the sentence, not the link. */
function trimEnd(raw: string): [string, string] {
  let link = raw;
  while (link.length > 0) {
    const last = link[link.length - 1];
    if (/[.,;:!?'"*]/.test(last)) {
      link = link.slice(0, -1);
    } else if (last === ")" && (link.match(/\(/g)?.length ?? 0) < (link.match(/\)/g)?.length ?? 0)) {
      link = link.slice(0, -1);
    } else {
      break;
    }
  }
  return [link, raw.slice(link.length)];
}

function toHref(link: string, isEmail: boolean): string | null {
  if (isEmail) return `mailto:${link}`;
  const full = /^https?:\/\//i.test(link) ? link : `https://${link}`;
  try {
    const url = new URL(full);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

export function LinkedText({ text, className }: { text: string; className?: string }) {
  const parts: ReactNode[] = [];
  let at = 0;

  for (const match of text.matchAll(FINDER)) {
    const start = match.index ?? 0;
    if (start > 0 && /[@/]/.test(text[start - 1])) continue;

    const isEmail = Boolean(match[1]);
    const [link, rest] = isEmail ? [match[0], ""] : trimEnd(match[0]);
    const href = link ? toHref(link, isEmail) : null;
    if (!href) continue;

    if (start > at) parts.push(text.slice(at, start));
    parts.push(
      <a
        key={start}
        href={href}
        target={isEmail ? undefined : "_blank"}
        rel="noopener noreferrer"
        className="text-[var(--sb-accent-text)] underline decoration-1 underline-offset-2 hover:text-[var(--sb-text)]"
      >
        {link}
      </a>,
    );
    if (rest) parts.push(rest);
    at = start + match[0].length;
  }

  if (at < text.length) parts.push(text.slice(at));
  return <p className={className}>{parts}</p>;
}
