export type LyricLine = { time: number; end: number; text: string };

const STAMP = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;
/** ถ้าช่วงดนตรียาว อย่าลากสีเนื้อเพลงช้าเกินไป */
const MAX_LINE = 8;

export function parseLrc(source: string): LyricLine[] {
  const offsetMatch = /\[offset:\s*([+-]?\d+)\s*\]/i.exec(source);
  const offset = offsetMatch ? Number(offsetMatch[1]) / 1000 : 0;
  const raw: { time: number; text: string }[] = [];
  for (const line of source.split(/\r?\n/)) {
    const stamps = [...line.matchAll(STAMP)];
    if (!stamps.length) continue;
    const text = line.replace(STAMP, "").replace(/<\d+:\d+(?:[.:]\d+)?>/g, "").trim();
    for (const [, m, s] of stamps) {
      raw.push({ time: Math.max(0, Number(m) * 60 + Number(s.replace(":", ".")) - offset), text });
    }
  }
  raw.sort((a, b) => a.time - b.time);
  // บรรทัดว่างใช้บอกจุดจบของบรรทัดก่อนหน้า จึงคำนวณเวลาจบก่อนแล้วค่อยตัดออก
  return raw
    .map((l, i) => ({ ...l, end: Math.min(raw[i + 1]?.time ?? Infinity, l.time + MAX_LINE) }))
    .filter((l) => l.text);
}

/** ดัชนีบรรทัดล่าสุดที่เริ่มแล้ว หรือ -1 ถ้ายังไม่ถึงบรรทัดแรก */
export function lineAt(lines: LyricLine[], time: number): number {
  let lo = 0;
  let hi = lines.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= time) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

/** ไฟล์เนื้อเพลงไทยเก่ามักเป็น windows-874 (TIS-620) */
export function decodeLyrics(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-874").decode(bytes);
  }
}
