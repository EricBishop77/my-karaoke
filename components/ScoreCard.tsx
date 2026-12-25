"use client";
import { RotateCcw, SkipForward } from "lucide-react";
import { useEffect, useRef, type CSSProperties } from "react";
import { praise, type Score } from "@/lib/score";

const AUTO_NEXT = 12;

type Props = {
  score: Score;
  /** คะแนนดีที่สุดก่อนรอบนี้ */
  best: number | null;
  hasNext: boolean;
  onAgain(): void;
  onNext(): void;
};

export default function ScoreCard({ score, best, hasNext, onAgain, onNext }: Props) {
  const next = useRef(onNext);
  useEffect(() => {
    next.current = onNext;
  });
  useEffect(() => {
    if (!hasNext) return;
    const timer = setTimeout(() => next.current(), AUTO_NEXT * 1000);
    return () => clearTimeout(timer);
  }, [hasNext]);

  const parts = [
    ["ตรงโน้ต", score.pitch],
    ["เสียงนิ่ง", score.steady],
    ["ร้องต่อเนื่อง", score.coverage],
  ] as const;

  return (
    <section className="score" aria-label="คะแนน" aria-live="polite">
      <p className="total">
        <strong>{score.total}</strong> คะแนน
      </p>
      <h2>{praise(score.total)}</h2>
      <p className="best">
        {best === null ? "บันทึกเป็นสถิติแรกของเพลงนี้" : score.total > best ? `สถิติใหม่ จากเดิม ${best}` : `สถิติของเพลงนี้ ${best}`}
      </p>
      <dl>
        {parts.map(([label, value]) => (
          <div key={label} style={{ "--value": `${value}%` } as CSSProperties}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="score-actions">
        <button onClick={onAgain}>
          <RotateCcw />
          ร้องอีกครั้ง
        </button>
        <button className="primary" onClick={onNext}>
          <SkipForward />
          {hasNext ? "เพลงถัดไป" : "ปิด"}
        </button>
      </div>
      {hasNext && <p className="best">เพลงถัดไปจะเริ่มเองใน {AUTO_NEXT} วินาที</p>}
    </section>
  );
}
