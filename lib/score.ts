/** ช่วงเวลาระหว่างการวัดเสียงแต่ละครั้ง (วินาที) */
export const FRAME = 0.05;
/** ต้องมีเสียงร้องอย่างน้อยเท่านี้จึงจะให้คะแนน (วินาที) */
const MIN_SINGING = 8;

const MIN_HZ = 75;
const MAX_HZ = 1000;
const MIN_RMS = 0.008;
const MIN_CLARITY = 0.8;

export type Score = { total: number; pitch: number; steady: number; coverage: number };

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** หาระดับเสียงร้องด้วยวิธี McLeod คืนเป็นเลขโน้ต MIDI แบบทศนิยม หรือ null ถ้าไม่ใช่เสียงร้อง */
export function detectNote(samples: Float32Array, sampleRate: number): number | null {
  let energy = 0;
  for (const s of samples) energy += s * s;
  if (Math.sqrt(energy / samples.length) < MIN_RMS) return null;

  const minLag = Math.floor(sampleRate / MAX_HZ);
  const maxLag = Math.min(Math.ceil(sampleRate / MIN_HZ), samples.length >> 1);
  const width = samples.length - maxLag;
  const clarity = new Float32Array(maxLag + 1);
  for (let lag = 1; lag <= maxLag; lag++) {
    let product = 0;
    let norm = 0;
    for (let i = 0; i < width; i++) {
      const a = samples[i];
      const b = samples[i + lag];
      product += a * b;
      norm += a * a + b * b;
    }
    clarity[lag] = norm ? (2 * product) / norm : 0;
  }

  // ข้ามยอดแรกที่ lag 0 แล้วเลือกยอดแรกที่สูงใกล้เคียงยอดสูงสุด เพื่อไม่ให้เพี้ยนไปหนึ่งอ็อกเทฟ
  let start = 1;
  while (start < maxLag && clarity[start] > 0) start++;
  start = Math.max(start, minLag);
  let max = 0;
  for (let lag = start; lag < maxLag; lag++) max = Math.max(max, clarity[lag]);
  if (max < MIN_CLARITY) return null;
  for (let lag = start; lag < maxLag; lag++) {
    const [a, b, c] = [clarity[lag - 1], clarity[lag], clarity[lag + 1]];
    if (b < max * 0.93 || b < a || b < c) continue;
    const curve = a - 2 * b + c;
    const exact = lag + (curve ? (a - c) / (2 * curve) : 0);
    return 69 + 12 * Math.log2(sampleRate / exact / 440);
  }
  return null;
}

/** notes คือผลวัดทุก FRAME วินาทีระหว่างเพลงเล่น คืน null ถ้าร้องน้อยเกินไป */
export function scoreSinging(notes: (number | null)[]): Score | null {
  const sung = notes.filter((n) => n !== null);
  if (sung.length * FRAME < MIN_SINGING) return null;

  // เพลงแต่ละเพลงจูนไม่ตรง A440 เสมอ จึงหาค่าจูนรวมของคนร้องก่อน แล้ววัดว่าห่างจากโน้ตเท่าไร
  let x = 0;
  let y = 0;
  for (const n of sung) {
    x += Math.cos(2 * Math.PI * n);
    y += Math.sin(2 * Math.PI * n);
  }
  const tuning = Math.atan2(y, x) / (2 * Math.PI);
  const error = sung.reduce((sum, n) => sum + Math.abs(n - tuning - Math.round(n - tuning)), 0) / sung.length;

  let pairs = 0;
  let held = 0;
  for (let i = 1; i < notes.length; i++) {
    const [a, b] = [notes[i - 1], notes[i]];
    if (a === null || b === null) continue;
    pairs++;
    if (Math.abs(a - b) < 0.4) held++;
  }

  // ร้องมั่วห่างจากโน้ตเฉลี่ย 0.25 ครึ่งเสียง ส่วนท่อนร้องมักกินเวลาราว 40% ของเพลง
  const pitch = clamp((0.25 - error) / 0.17);
  const steady = clamp(((pairs ? held / pairs : 0) - 0.3) / 0.55);
  const coverage = clamp(sung.length / notes.length / 0.4);
  const percent = (n: number) => Math.round(n * 100);
  return {
    total: Math.round(40 + 60 * (0.5 * pitch + 0.25 * steady + 0.25 * coverage)),
    pitch: percent(pitch),
    steady: percent(steady),
    coverage: percent(coverage),
  };
}

export function praise(total: number): string {
  if (total >= 90) return "ระดับนักร้องตัวจริง";
  if (total >= 80) return "เพราะมาก ขออีกเพลง";
  if (total >= 70) return "ร้องดี อีกนิดเดียว";
  if (total >= 60) return "กำลังเข้าที่";
  return "ใจมาเต็ม ลองอีกรอบ";
}
