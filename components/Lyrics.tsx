"use client";
import { useEffect, useRef, useState } from "react";
import { lineAt, type LyricLine } from "@/lib/lrc";

/** สองบรรทัดสลับบนล่างแบบแผ่นคาราโอเกะ บรรทัดที่กำลังร้องถูกปาดสีตามเวลา */
export default function Lyrics({ lines, getTime }: { lines: LyricLine[]; getTime(): number }) {
  const [index, setIndex] = useState(-1);
  const active = useRef<HTMLParagraphElement>(null);
  const clock = useRef(getTime);

  useEffect(() => {
    clock.current = getTime;
  });

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      const time = clock.current();
      const i = lineAt(lines, time);
      setIndex(i);
      const line = lines[i];
      if (line && active.current) {
        const p = Math.min(1, (time - line.time) / Math.max(0.1, line.end - line.time));
        active.current.style.setProperty("--sung-at", `${p * 100}%`);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [lines]);

  const current = Math.max(0, index);
  const pair = [current, current + 1].sort((a, b) => (a % 2) - (b % 2));
  return (
    <div className="lyrics">
      {pair.map((i) => (
        <p key={i} ref={i === index ? active : undefined} data-active={i === index}>
          {lines[i]?.text ?? "\u00a0"}
        </p>
      ))}
    </div>
  );
}
