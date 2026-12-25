import type { Song } from "@/lib/types";
import { decodeEntities, parseDuration } from "@/lib/youtube";

const API = "https://www.googleapis.com/youtube/v3";
const HOUR = 3600;

type SearchItem = { id: { videoId?: string }; snippet: { title: string; channelTitle: string } };
type VideoItem = { id: string; contentDetails: { duration: string } };

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 120);
  if (!q) return Response.json({ error: "พิมพ์ชื่อเพลงหรือศิลปินก่อนค้นหา" }, { status: 400 });

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ error: "no_key" }, { status: 503 });

  const call = (path: string, params: Record<string, string>) =>
    fetch(`${API}/${path}?${new URLSearchParams(params)}`, {
      headers: { "x-goog-api-key": key },
      next: { revalidate: 6 * HOUR },
      signal: AbortSignal.timeout(10_000),
    });

  try {
    const found = await call("search", {
      part: "snippet",
      type: "video",
      videoEmbeddable: "true",
      maxResults: "20",
      regionCode: "TH",
      relevanceLanguage: "th",
      q,
    });
    if (!found.ok) {
      const body = await found.json().catch(() => null);
      const reason: string = body?.error?.errors?.[0]?.reason ?? "";
      console.error("YouTube search failed", found.status, reason);
      const quota = found.status === 429 || /quota|rateLimit/i.test(reason);
      return Response.json(
        {
          error: quota
            ? "โควตาค้นหาของวันนี้หมดแล้ว ระหว่างนี้วางลิงก์ YouTube ได้ตามปกติ"
            : "YouTube ไม่รับคำขอนี้ ตรวจว่า API key ถูกต้องและเปิดใช้ YouTube Data API v3 แล้ว",
        },
        { status: quota ? 429 : 502 },
      );
    }
    const items = ((await found.json()).items as SearchItem[]).filter((i) => i.id.videoId);

    // ความยาวเพลงเป็นข้อมูลเสริม ถ้าดึงไม่ได้ก็ยังแสดงผลค้นหา
    const durations = new Map<string, number>();
    if (items.length) {
      const details = await call("videos", {
        part: "contentDetails",
        id: items.map((i) => i.id.videoId).join(","),
      }).catch(() => null);
      if (details?.ok) {
        for (const v of (await details.json()).items as VideoItem[])
          durations.set(v.id, parseDuration(v.contentDetails.duration));
      }
    }

    const songs: Song[] = items.map((i) => ({
      source: "youtube",
      ref: i.id.videoId!,
      title: decodeEntities(i.snippet.title),
      channel: decodeEntities(i.snippet.channelTitle),
      duration: durations.get(i.id.videoId!),
    }));
    return Response.json({ songs });
  } catch (err) {
    console.error("YouTube search error", err);
    return Response.json({ error: "ติดต่อ YouTube ไม่ได้ ลองค้นหาอีกครั้ง" }, { status: 502 });
  }
}
