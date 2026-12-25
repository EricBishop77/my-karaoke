import type { Song } from "@/lib/types";
import { isVideoId } from "@/lib/youtube";

/** ชื่อคลิปจากลิงก์ ใช้ oEmbed ซึ่งไม่ต้องมี API key */
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id") ?? "";
  if (!isVideoId(id)) return Response.json({ error: "ลิงก์ YouTube ไม่ถูกต้อง" }, { status: 400 });

  const song: Song = { source: "youtube", ref: id, title: `YouTube ${id}`, channel: "YouTube" };
  try {
    const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${id}`);
    const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(8_000),
    });
    if (res.status === 400 || res.status === 404)
      return Response.json({ error: "ไม่พบคลิปนี้บน YouTube" }, { status: 404 });
    if (res.ok) {
      const data = await res.json();
      song.title = data.title;
      song.channel = data.author_name;
    }
  } catch (err) {
    console.error("oEmbed error", err);
  }
  return Response.json({ song });
}
