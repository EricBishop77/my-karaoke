"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { loadFile } from "@/lib/files";
import { parseLrc, type LyricLine } from "@/lib/lrc";
import type { PlayerHandle, PlayerProps } from "@/lib/types";
import Lyrics from "./Lyrics";

type Props = PlayerProps & { semitones: number; vocalCut: boolean; ref: Ref<PlayerHandle> };
type Graph = { ctx: AudioContext; gain: GainNode; fx: AudioWorkletNode | null };

export default function LocalPlayer({ ref, ...props }: Props) {
  const { entry, playing, volume, semitones, vocalCut } = props;
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const media = useRef<HTMLVideoElement | null>(null);
  const [graph, setGraph] = useState<Graph | null>(null);
  const [lines, setLines] = useState<LyricLine[]>([]);
  const [hasVideo, setHasVideo] = useState(false);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let cancelled = false;
    // MediaElementSource ผูกกับ element ได้ครั้งเดียว จึงสร้าง element ใหม่คู่กับ AudioContext เสมอ
    const el = document.createElement("video");
    el.playsInline = true;
    el.onended = () => latest.current.onEnded();
    el.onplay = () => latest.current.onPlayingChange(true);
    // ตอนเพลงจบเบราว์เซอร์ยิง pause ก่อน ended
    el.onpause = () => !el.ended && latest.current.onPlayingChange(false);
    el.onerror = () => el.src && latest.current.onError("เบราว์เซอร์นี้เปิดไฟล์ชนิดนี้ไม่ได้ ลองแปลงเป็น MP3 หรือ MP4 (H.264)");
    el.onloadedmetadata = () => setHasVideo(el.videoWidth > 0);
    host.current!.append(el);
    media.current = el;

    const ctx = new AudioContext();
    const source = ctx.createMediaElementSource(el);
    const gain = ctx.createGain();
    gain.connect(ctx.destination);
    (async () => {
      let fx: AudioWorkletNode | null = null;
      try {
        await ctx.audioWorklet.addModule("/song-processor.js");
        if (cancelled) return;
        fx = new AudioWorkletNode(ctx, "song-processor", { outputChannelCount: [2] });
        source.connect(fx).connect(gain);
      } catch {
        if (cancelled) return;
        source.connect(gain);
      }
      setGraph({ ctx, gain, fx });
    })();

    return () => {
      cancelled = true;
      setGraph(null);
      el.onerror = el.onpause = null;
      el.pause();
      el.removeAttribute("src");
      el.remove();
      media.current = null;
      void ctx.close();
    };
  }, []);

  useEffect(() => {
    if (!graph) return;
    let cancelled = false;
    let url = "";
    setLines([]);
    loadFile(entry.ref)
      .then((file) => {
        const el = media.current;
        if (cancelled || !el) return;
        if (!file) return latest.current.onError("ไม่พบไฟล์นี้ในเบราว์เซอร์แล้ว เพิ่มไฟล์ใหม่อีกครั้ง");
        url = URL.createObjectURL(file.media);
        el.src = url;
        setLines(file.lrc ? parseLrc(file.lrc) : []);
        if (latest.current.playing) start(graph, el);
      })
      .catch(() => !cancelled && latest.current.onError("อ่านไฟล์จากเบราว์เซอร์ไม่ได้"));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [graph, entry.entryId, entry.ref]);

  function start(g: Graph, el: HTMLVideoElement) {
    void g.ctx.resume();
    el.play().catch((err: DOMException) => {
      // เปิดหน้าใหม่แล้วเบราว์เซอร์ยังไม่ให้เล่นเอง: รอผู้ใช้กดเล่น
      if (err.name === "NotAllowedError") latest.current.onPlayingChange(false);
    });
  }

  useEffect(() => {
    const el = media.current;
    if (!graph || !el?.src) return;
    if (playing) start(graph, el);
    else el.pause();
  }, [graph, playing]);

  useEffect(() => {
    graph?.gain.gain.setTargetAtTime(volume, graph.ctx.currentTime, 0.02);
  }, [graph, volume]);

  useEffect(() => {
    graph?.fx?.parameters.get("semitones")!.setValueAtTime(semitones, graph.ctx.currentTime);
  }, [graph, semitones]);

  useEffect(() => {
    graph?.fx?.parameters.get("vocalCut")!.setTargetAtTime(vocalCut ? 1 : 0, graph.ctx.currentTime, 0.03);
  }, [graph, vocalCut]);

  useImperativeHandle(ref, () => ({
    getTime: () => media.current?.currentTime ?? 0,
    getDuration: () => media.current?.duration || 0,
    seek: (s) => {
      if (media.current) media.current.currentTime = s;
    },
  }));

  return (
    <div className="player local" data-video={hasVideo}>
      <div ref={host} className="media" />
      {!hasVideo && !lines.length && (
        <div className="title-card">
          <strong>{entry.title}</strong>
          <span>ไม่มีไฟล์เนื้อเพลง (.lrc)</span>
        </div>
      )}
      {lines.length > 0 && <Lyrics lines={lines} getTime={() => media.current?.currentTime ?? 0} />}
    </div>
  );
}
