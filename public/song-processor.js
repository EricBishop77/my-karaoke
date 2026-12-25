// เปลี่ยนคีย์ (pitch shift ด้วย delay สองหัวสลับกัน) และลดเสียงร้องกลางสเตอริโอ
const WINDOW_SECONDS = 0.09;
const SIZE = 16384; // ต้องเป็นกำลังสอง และยาวกว่า WINDOW_SECONDS ที่ sample rate สูงสุดที่ใช้

class SongProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: "semitones", defaultValue: 0, minValue: -12, maxValue: 12, automationRate: "k-rate" },
      { name: "vocalCut", defaultValue: 0, minValue: 0, maxValue: 1, automationRate: "k-rate" },
    ];
  }

  constructor() {
    super();
    this.buffers = [new Float32Array(SIZE), new Float32Array(SIZE)];
    this.write = 0;
    this.phase = 0;
    this.bass = 0;
    this.window = Math.min(SIZE - 2, WINDOW_SECONDS * sampleRate);
    this.bassCoef = 1 - Math.exp((-2 * Math.PI * 130) / sampleRate);
  }

  tap(buffer, delay) {
    const pos = this.write - delay + SIZE;
    const i = Math.floor(pos);
    const f = pos - i;
    return buffer[i & (SIZE - 1)] * (1 - f) + buffer[(i + 1) & (SIZE - 1)] * f;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const [outL, outR] = outputs[0];
    if (!input.length) return true;
    const inL = input[0];
    const inR = input[1] ?? input[0];
    const semitones = parameters.semitones[0];
    // ไฟล์โมโนไม่มีข้อมูลซ้าย/ขวาให้หักล้าง จึงปล่อยผ่าน
    const cut = input.length > 1 ? parameters.vocalCut[0] : 0;
    const step = (1 - 2 ** (semitones / 12)) / this.window;
    const [bufL, bufR] = this.buffers;

    for (let n = 0; n < inL.length; n++) {
      let l = inL[n];
      let r = inR[n];
      const mid = (l + r) / 2;
      this.bass += this.bassCoef * (mid - this.bass);
      if (cut > 0) {
        const side = (l - r) * 0.8;
        l += cut * (side + this.bass - l);
        r += cut * (side + this.bass - r);
      }
      bufL[this.write] = l;
      bufR[this.write] = r;
      if (semitones !== 0) {
        const p1 = this.phase;
        const p2 = (p1 + 0.5) % 1;
        const d1 = 1 + p1 * (this.window - 1);
        const d2 = 1 + p2 * (this.window - 1);
        const g1 = Math.sin(Math.PI * p1) ** 2;
        const g2 = 1 - g1;
        l = this.tap(bufL, d1) * g1 + this.tap(bufL, d2) * g2;
        r = this.tap(bufR, d1) * g1 + this.tap(bufR, d2) * g2;
        this.phase = (p1 + step + 1) % 1;
      }
      outL[n] = l;
      outR[n] = r;
      this.write = (this.write + 1) & (SIZE - 1);
    }
    return true;
  }
}

registerProcessor("song-processor", SongProcessor);
