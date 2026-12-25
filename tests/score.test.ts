import assert from "node:assert/strict";
import { test } from "node:test";
import { detectNote, scoreSinging } from "../lib/score.ts";

const RATE = 48000;
const wave = (fn: (t: number) => number) => Float32Array.from({ length: 2048 }, (_, i) => fn(i / RATE));
const sin = (f: number, t: number) => Math.sin(2 * Math.PI * f * t);

test("detectNote ตรงโน้ตทั้งเสียงต่ำและสูง รวมเสียงที่มีฮาร์โมนิก", () => {
  for (const [hz, midi] of [[110, 45], [220, 57], [440, 69], [880, 81]]) {
    const voice = wave((t) => 0.1 * sin(hz, t) + 0.12 * sin(hz * 2, t) + 0.05 * sin(hz * 3, t));
    const note = detectNote(voice, RATE);
    assert.ok(note !== null && Math.abs(note - midi) < 0.1, `${hz} -> ${note}`);
  }
});

test("detectNote ไม่นับความเงียบและเสียงซ่า", () => {
  assert.equal(detectNote(wave(() => 0), RATE), null);
  let seed = 1;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.5;
  assert.equal(detectNote(wave(noise), RATE), null);
});

/** ร้อง 10 เฟรมต่อโน้ต เว้นเท่ากัน */
const sing = (wobble: (i: number) => number) =>
  Array.from({ length: 1200 }, (_, i) => (i % 20 < 10 ? 57 + (Math.floor(i / 20) % 5) * 2 + wobble(i) : null));

test("ร้องตรงได้มากกว่าร้องเพี้ยน และจูนรวมไม่มีผล", () => {
  const good = scoreSinging(sing(() => 0))!;
  const shifted = scoreSinging(sing(() => 0.4))!;
  const bad = scoreSinging(sing((i) => ((i * 0.618) % 1) * 3))!;
  assert.equal(good.total, 100);
  assert.equal(shifted.total, good.total);
  assert.ok(bad.total < 65, String(bad.total));
});

test("ร้องน้อยเกินไปไม่ให้คะแนน", () => {
  assert.equal(scoreSinging([]), null);
  assert.equal(scoreSinging(Array(2000).fill(null)), null);
  assert.equal(scoreSinging(Array(100).fill(60)), null);
});
