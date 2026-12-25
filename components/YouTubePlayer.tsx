"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { PlayerHandle, PlayerProps } from "@/lib/types";

type YTPlayer = {
  loadVideoById(id: string): void;
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  setVolume(v: number): void;
  getCurrentTime(): number;
  getDuration(): number;
  destroy(): void;
};
type YTApi = { Player: new (el: HTMLElement, options: object) => YTPlayer };
declare global {
  interface Window {
    YT?: YTApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let api: Promise<YTApi> | null = null;
function loadApi(): Promise<YTApi> {
  api ??= new Promise<YTApi>((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT!);
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      api = null;
      script.remove();
      reject(new Error("iframe_api"));
    };
    document.head.append(script);
  });
  return api;
}

const ENDED = 0;
const PLAYING = 1;
const PAUSED = 2;

function errorText(code: number) {
  if (code === 101 || code === 150) return "เจ้าของคลิปไม่อนุญาตให้เล่นนอก YouTube";
  if (code === 100) return "คลิปนี้ถูกลบหรือตั้งเป็นส่วนตัว";
  return `YouTube เล่นคลิปนี้ไม่ได้ (รหัส ${code})`;
}

export default function YouTubePlayer({ ref, ...props }: PlayerProps & { ref: Ref<PlayerHandle> }) {
  const { entry, playing, volume } = props;
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  /** สถานะล่าสุดที่ YouTube แจ้ง ใช้กันการสั่งซ้ำตอนตัวเล่นหยุดชั่วครู่ระหว่างเลื่อนเวลา */
  const reported = useRef(false);
  const [player, setPlayer] = useState<YTPlayer | null>(null);

  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    let cancelled = false;
    let created: YTPlayer | null = null;
    // YouTube แทนที่ element ที่ส่งให้ด้วย iframe จึงสร้างแยกจากที่ React ดูแล
    const mount = document.createElement("div");
    host.current!.append(mount);
    loadApi()
      .then((YT) => {
        if (cancelled) return;
        created = new YT.Player(mount, {
          width: "100%",
          height: "100%",
          playerVars: { playsinline: 1, rel: 0, origin: location.origin },
          events: {
            onReady: () => !cancelled && setPlayer(created),
            onStateChange: ({ data }: { data: number }) => {
              if (data === ENDED) latest.current.onEnded();
              else if (data === PLAYING || data === PAUSED) {
                reported.current = data === PLAYING;
                latest.current.onPlayingChange(reported.current);
              }
            },
            onError: ({ data }: { data: number }) => latest.current.onError(errorText(data)),
          },
        });
      })
      .catch(() => !cancelled && latest.current.onError("โหลดตัวเล่น YouTube ไม่ได้ ตรวจอินเทอร์เน็ตหรือตัวบล็อกโฆษณา"));
    return () => {
      cancelled = true;
      setPlayer(null);
      created?.destroy();
      mount.remove();
    };
  }, []);

  useEffect(() => {
    if (!player) return;
    player.loadVideoById(entry.ref);
    reported.current = true;
  }, [player, entry.entryId, entry.ref]);

  useEffect(() => {
    if (!player || reported.current === playing) return;
    reported.current = playing;
    if (playing) player.playVideo();
    else player.pauseVideo();
  }, [player, playing]);

  useEffect(() => {
    player?.setVolume(Math.round(volume * 100));
  }, [player, volume]);

  useImperativeHandle(
    ref,
    () => ({
      getTime: () => player?.getCurrentTime() ?? 0,
      getDuration: () => player?.getDuration() ?? 0,
      seek: (s) => player?.seekTo(s, true),
    }),
    [player],
  );

  return <div ref={host} className="player" />;
}
