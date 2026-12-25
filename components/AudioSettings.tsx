"use client";
import { Volume2, X } from "lucide-react";
import type { Ref } from "react";

type Props = {
  ref: Ref<HTMLDialogElement>;
  micOn: boolean;
  devices: MediaDeviceInfo[];
  device: string;
  onDevice(id: string): void;
  monitor: boolean;
  onMonitor(on: boolean): void;
  antiHowl: boolean;
  onAntiHowl(on: boolean): void;
  /** ความหน่วงขาออกเป็นมิลลิวินาที หรือ null ถ้ายังไม่เปิดไมค์ */
  latency: number | null;
};

/** เสียงสามโน้ตสั้นๆ ออกทางเดียวกับเพลง */
function testSpeaker() {
  const ctx = new AudioContext();
  void ctx.resume();
  [523.25, 659.25, 783.99].forEach((hz, i) => {
    const at = ctx.currentTime + 0.05 + i * 0.22;
    const tone = new OscillatorNode(ctx, { type: "triangle", frequency: hz });
    const gain = new GainNode(ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.3, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.5);
    tone.connect(gain).connect(ctx.destination);
    tone.start(at);
    tone.stop(at + 0.5);
    if (i === 2) tone.onended = () => void ctx.close();
  });
}

export default function AudioSettings(props: Props) {
  const { ref, micOn, devices, device, onDevice, monitor, onMonitor, antiHowl, onAntiHowl, latency } = props;
  return (
    <dialog ref={ref} className="settings" aria-labelledby="settings-title">
      <header>
        <h2 id="settings-title">ตั้งค่าเสียง</h2>
        <form method="dialog">
          <button className="icon" aria-label="ปิดหน้าตั้งค่า">
            <X />
          </button>
        </form>
      </header>

      <fieldset>
        <legend>ไมค์ต่อเข้ากับอะไร</legend>
        <label className="option">
          <input type="radio" name="monitor" checked={monitor} onChange={() => onMonitor(true)} />
          <span>
            <b>ต่อเข้าคอมหรือมือถือ</b>
            เว็บผสมเสียงร้องกับเพลง แล้วส่งออกลำโพงให้
          </span>
        </label>
        <label className="option">
          <input type="radio" name="monitor" checked={!monitor} onChange={() => onMonitor(false)} />
          <span>
            <b>ต่อเข้าลำโพงหรือมิกเซอร์โดยตรง</b>
            เว็บไม่ส่งเสียงร้องซ้ำ ใช้ไมค์ที่เครื่องนี้ได้ยินเพื่อให้คะแนนเท่านั้น
          </span>
        </label>
      </fieldset>

      <section>
        <h3>ไมค์</h3>
        <select aria-label="เลือกไมค์" value={device} disabled={!micOn} onChange={(e) => onDevice(e.target.value)}>
          <option value="">ไมค์เริ่มต้นของเครื่อง</option>
          {devices
            .filter((d) => d.deviceId && d.deviceId !== "default")
            .map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || "ไมค์"}
              </option>
            ))}
        </select>
        {!micOn && <p>เปิดไมค์ก่อน จึงจะเห็นรายชื่อไมค์</p>}
        <label className="option">
          <input type="checkbox" checked={antiHowl} onChange={(e) => onAntiHowl(e.target.checked)} />
          <span>
            <b>ลดเสียงหอนและเสียงลำโพงเข้าไมค์</b>
            เหมาะเมื่อร้องผ่านลำโพง แต่เสียงร้องอาจบางลงหรือขาดเป็นช่วง
          </span>
        </label>
      </section>

      <section>
        <h3>ลำโพง</h3>
        <p>เสียงออกทางลำโพงที่เลือกไว้ในระบบเสียงของเครื่อง ถ้าออกผิดตัวให้เปลี่ยนที่นั่น</p>
        <button className="test" onClick={testSpeaker}>
          <Volume2 />
          ทดสอบลำโพง
        </button>
        {latency !== null && (
          <p>
            ความหน่วงขาออกราว {latency} มิลลิวินาที
            {latency > 60 && " สูงพอที่จะได้ยินเสียงตัวเองช้า ลองต่อลำโพงด้วยสายแทน Bluetooth"}
          </p>
        )}
      </section>
    </dialog>
  );
}
