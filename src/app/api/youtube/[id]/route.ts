import { ADMIN_ACCESS_COOKIE, ADMIN_REFRESH_COOKIE } from "@/lib/auth/cookies";
import { NextRequest, NextResponse } from "next/server";

/* A video's title and length from YouTube, so adding one is only pasting its
   link. Best effort: anything YouTube doesn't give comes back as null and is
   typed instead. */

type RouteContext = { params: Promise<{ id: string }> };

async function read(url: string): Promise<string | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(9000), headers: { "accept-language": "en" } });
    return response.ok ? await response.text() : null;
  } catch {
    return null;
  }
}

function titleIn(json: string | null): string | null {
  try {
    const title: unknown = json ? JSON.parse(json).title : null;
    return typeof title === "string" ? title.slice(0, 160) : null;
  } catch {
    return null;
  }
}

/** From the page's own tag: <meta itemprop="duration" content="PT2M58S">. */
function lengthIn(html: string | null): number | null {
  const parts = html?.match(/itemprop="duration" content="PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?"/);
  if (!parts) return null;
  const [hours, minutes, seconds] = parts.slice(1).map((part) => Number(part ?? 0));
  return hours * 3600 + minutes * 60 + seconds || null;
}

export async function GET(request: NextRequest, { params }: RouteContext) {
  if (!request.cookies.has(ADMIN_ACCESS_COOKIE) && !request.cookies.has(ADMIN_REFRESH_COOKIE)) {
    return NextResponse.json({ title: null, seconds: null }, { status: 401 });
  }
  const { id } = await params;
  if (!/^[\w-]{11}$/.test(id)) return NextResponse.json({ title: null, seconds: null }, { status: 400 });
  const [info, page] = await Promise.all([
    read(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`),
    read(`https://www.youtube.com/shorts/${id}`),
  ]);
  return NextResponse.json({ title: titleIn(info), seconds: lengthIn(page) });
}
