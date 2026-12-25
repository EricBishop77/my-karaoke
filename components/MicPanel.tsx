"use client";
import { Mic, MicOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { detectNote, FRAME } from "@/lib/score";
import { usePersisted } from "@/lib/usePersisted";

type Chain = { ctx: AudioContext; stream: MediaStream; gain: GainNode; wet: GainNode; analyser: AnalyserNode; dry: AnalyserNode };

async function openMic(deviceId: string, volume: number, echo: number): Promise<Chain> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      ...(deviceId && { deviceId: { ideal: deviceId } }),
      // ตัวประมวลผลเสียงพูดทำให้เสียงร้องขาดและหน่วง
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  });
  const ctx = new AudioContext({ latencyHint: "interactive" });
  void ctx.resume();
  const lowCut = new BiquadFilterNode(ctx, { type: "highpass", frequency: 90 });
  const gain = new GainNode(ctx, { gain: volume });
  const wet = new GainNode(ctx, { gain: echo });
  const delay = new DelayNode(ctx, { delayTime: 0.21, maxDelayTime: 1 });
  const feedback = new GainNode(ctx, { gain: 0.38 });
  const soften = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 3200 });
  const limiter = new DynamicsCompressorNode(ctx, { threshold: -10, ratio: 12, attack: 0.003, release: 0.15 });
  const analyser = new AnalyserNode(ctx, { fftSize: 512 });

  // ใช้ให้คะแนน จึงต่อก่อนปุ่มปรับเสียงและเอคโค่
  const dry = new AnalyserNode(ctx, { fftSize: 2048 });

  ctx.createMediaStreamSource(stream).connect(lowCut).connect(gain);
  lowCut.connect(dry);
  gain.connect(limiter);
  gain.connect(analyser);
  gain.connect(delay).connect(soften).connect(wet).connect(limiter);
  soften.connect(feedback).connect(delay);
  limiter.connect(ctx.destination);
  return { ctx, stream, gain, wet, analyser, dry };
}

function closeMic(chain: Chain) {
  chain.stream.getTracks().forEach((t) => t.stop());
  void chain.ctx.close();
}

function micError(err: unknown) {
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError") return "เบราว์เซอร์ยังไม่อนุญาตให้ใช้ไมค์ เปิดสิทธิ์ที่ไอคอนข้างช่องที่อยู่เว็บ";
  if (name === "NotFoundError") return "ไม่พบไมค์ เสียบไมค์แล้วลองอีกครั้ง";
  return "เปิดไมค์ไม่ได้ อาจมีโปรแกรมอื่นใช้อยู่";
}

export default function MicPanel({ onNote }: { onNote(note: number | null): void }) {
  const [on, setOn] = useState(false);
  const [device, setDevice] = usePersisted("mic.device", "");
  const [volume, setVolume] = usePersisted("mic.volume", 0.8);
  const [echo, setEcho] = usePersisted("mic.echo", 0.35);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [error, setError] = useState("");
  const [chain, setChain] = useState<Chain | null>(null);
  const meter = useRef<HTMLDivElement>(null);
  const levels = useRef({ volume, echo });
  const listener = useRef(onNote);

  useEffect(() => {
    listener.current = onNote;
  });

  useEffect(() => {
    if (!chain) return;
    const samples = new Float32Array(chain.dry.fftSize);
    const timer = setInterval(() => {
      chain.dry.getFloatTimeDomainData(samples);
      listener.current(detectNote(samples, chain.ctx.sampleRate));
    }, FRAME * 1000);
    return () => clearInterval(timer);
  }, [chain]);

  useEffect(() => {
    levels.current = { volume, echo };
    chain?.gain.gain.setTargetAtTime(volume, chain.ctx.currentTime, 0.02);
    chain?.wet.gain.setTargetAtTime(echo, chain.ctx.currentTime, 0.02);
  }, [chain, volume, echo]);

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    let opened: Chain | null = null;
    let frame = 0;
    (async () => {
      try {
        if (!navigator.mediaDevices) throw new Error("insecure");
        const next = await openMic(device, levels.current.volume, levels.current.echo);
        if (cancelled) return closeMic(next);
        opened = next;
        setChain(next);
        next.stream.getAudioTracks()[0].onended = () => {
          setError("ไมค์ถูกถอดออก");
          setOn(false);
        };
        const samples = new Float32Array(next.analyser.fftSize);
        const draw = () => {
          next.analyser.getFloatTimeDomainData(samples);
          const peak = samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
          meter.current?.style.setProperty("--level", String(Math.min(1, peak)));
          frame = requestAnimationFrame(draw);
        };
        draw();
        const all = await navigator.mediaDevices.enumerateDevices();
        if (!cancelled) setDevices(all.filter((d) => d.kind === "audioinput"));
      } catch (err) {
        if (cancelled) return;
        setError(micError(err));
        setOn(false);
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      setChain(null);
      if (opened) closeMic(opened);
    };
  }, [on, device]);

  return (
    <section className="mic" aria-label="ไมโครโฟน">
      <button
        className="mic-toggle"
        aria-pressed={on}
        onClick={() => {
          setError("");
          setOn(!on);
        }}
      >
        {on ? <Mic /> : <MicOff />}
        {on ? "ปิดไมค์" : "เปิดไมค์"}
      </button>
      <label>
        เสียงไมค์
        <input type="range" min={0} max={2} step={0.05} value={volume} onChange={(e) => setVolume(+e.target.value)} />
      </label>
      <label>
        เอคโค่
        <input type="range" min={0} max={0.9} step={0.05} value={echo} onChange={(e) => setEcho(+e.target.value)} />
      </label>
      {on && <div ref={meter} className="meter" aria-hidden="true" />}
      {on && devices.length > 1 && (
        <select aria-label="เลือกไมค์" value={device} onChange={(e) => setDevice(e.target.value)}>
          <option value="">ไมค์เริ่มต้น</option>
          {devices
            .filter((d) => d.deviceId && d.deviceId !== "default")
            .map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || "ไมค์"}
              </option>
            ))}
        </select>
      )}
      <p className="hint" role={error ? "alert" : undefined} data-error={!!error}>
        {error || (on
            ? "กำลังเก็บคะแนน ใช้หูฟังหรือวางไมค์ให้ห่างลำโพง คะแนนจะแม่นขึ้นและไม่หอน"
            : "เปิดไมค์ร้อง แล้วรับคะแนนเมื่อจบเพลง")}
      </p>
    </section>
  );
}
