"use client";
import { ArrowUpToLine, Maximize, Pause, Play, RotateCcw, SkipForward, Volume2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { scoreSinging, type Score } from "@/lib/score";
import { songKey, type PlayerHandle, type QueueEntry, type Song } from "@/lib/types";
import { usePersisted } from "@/lib/usePersisted";
import { formatTime } from "@/lib/youtube";
import Finder from "./Finder";
import LocalPlayer from "./LocalPlayer";
import MicPanel from "./MicPanel";
import ScoreCard from "./ScoreCard";
import SongRow from "./SongRow";
import Tents from "./Tents";
import YouTubePlayer from "./YouTubePlayer";

type Show = { current: QueueEntry | null; queue: QueueEntry[] };

const advance = ({ queue }: Show): Show => ({ current: queue[0] ?? null, queue: queue.slice(1) });

export default function Karaoke() {
  const [show, setShow] = usePersisted<Show>("show", { current: null, queue: [] });
  const [library, setLibrary] = usePersisted<Song[]>("library", []);
  const [volume, setVolume] = usePersisted("volume", 0.8);
  const [vocalCut, setVocalCut] = usePersisted("vocalCut", false);
  const [bests, setBests] = usePersisted<Record<string, number>>("scores", {});
  const [result, setResult] = useState<{ score: Score; best: number | null } | null>(null);
  const notes = useRef<(number | null)[]>([]);
  const [semitones, setSemitones] = useState(0);
  // เปิดหน้าใหม่ให้หยุดรอ เพราะเบราว์เซอร์ไม่ให้เล่นเสียงก่อนมีการกด
  const [playing, setPlaying] = useState(false);
  const [failure, setFailure] = useState<{ entryId: string; message: string } | null>(null);
  const [clock, setClock] = useState({ time: 0, duration: 0 });
  const player = useRef<PlayerHandle>(null);
  const stage = useRef<HTMLDivElement>(null);

  const { current, queue } = show;
  const error = failure && failure.entryId === current?.entryId ? failure.message : "";

  const next = useCallback(() => {
    notes.current = [];
    setResult(null);
    setSemitones(0);
    setClock({ time: 0, duration: 0 });
    setPlaying(true);
    setShow(advance);
  }, [setShow]);

  /** จบเพลง: โชว์คะแนนถ้าร้องมากพอ ไม่งั้นไปเพลงถัดไป */
  function finish() {
    if (!current || result) return;
    const score = scoreSinging(notes.current);
    if (!score) return next();
    const key = songKey(current);
    const best = bests[key] ?? null;
    setResult({ score, best });
    setBests((all) => ({ ...all, [key]: Math.max(score.total, best ?? 0) }));
    setPlaying(false);
  }

  /** ข้ามช่วงท้ายเพลงยังได้คะแนน แต่ข้ามกลางคันถือว่าไม่ร้องเพลงนี้ */
  function skip() {
    const duration = player.current?.getDuration() ?? 0;
    if (!result && duration > 0 && player.current!.getTime() > duration * 0.6) finish();
    else next();
  }

  function restart() {
    notes.current = [];
    setResult(null);
    seek(0);
    setPlaying(true);
  }

  function add(song: Song) {
    const entry: QueueEntry = { ...song, entryId: crypto.randomUUID() };
    if (!current) setPlaying(true);
    setShow((s) => (s.current ? { ...s, queue: [...s.queue, entry] } : { ...s, current: entry }));
  }

  const drop = (id: string) => setShow((s) => ({ ...s, queue: s.queue.filter((q) => q.entryId !== id) }));
  const bump = (id: string) =>
    setShow((s) => ({
      ...s,
      queue: [...s.queue.filter((q) => q.entryId === id), ...s.queue.filter((q) => q.entryId !== id)],
    }));

  useEffect(() => {
    if (!current) return;
    const timer = setInterval(
      () => setClock({ time: player.current?.getTime() ?? 0, duration: player.current?.getDuration() ?? 0 }),
      500,
    );
    return () => clearInterval(timer);
  }, [current]);

  function seek(time: number) {
    player.current?.seek(time);
    setClock((c) => ({ ...c, time }));
  }

  function fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.current?.requestFullscreen?.();
  }

  const shared = current && {
    entry: current,
    playing,
    volume,
    onPlayingChange: setPlaying,
    onEnded: finish,
    onError: (message: string) => setFailure({ entryId: current.entryId, message }),
  };

  return (
    <main>
      <div className="room">
        <div ref={stage} className="stage" data-score={!!result}>
          {!shared && (
            <div className="player empty">
              <Tents />
              <h1>
                <span>คืนนี้ร้องเพลงอะไรดี</span>
              </h1>
              <p>หาเพลงแล้วกดจอง เพลงแรกจะเริ่มทันที</p>
            </div>
          )}
          {shared?.entry.source === "youtube" && <YouTubePlayer ref={player} {...shared} />}
          {shared?.entry.source === "local" && (
            <LocalPlayer ref={player} {...shared} semitones={semitones} vocalCut={vocalCut} />
          )}
          {result && (
            <ScoreCard {...result} hasNext={queue.length > 0} onAgain={restart} onNext={next} />
          )}
          <div className="strip">
            {error ? (
              <p role="alert">
                {error}{" "}
                {current?.source === "youtube" && (
                  <a href={`https://www.youtube.com/watch?v=${current.ref}`} target="_blank" rel="noreferrer">
                    เปิดบน YouTube
                  </a>
                )}
              </p>
            ) : (
              <p>{current ? current.title : "ยังไม่มีเพลงในคิว"}</p>
            )}
            {queue[0] && (
              <p className="upnext">
                ต่อไป <b>{queue[0].title}</b>
              </p>
            )}
          </div>
        </div>

        <div className="deck">
          <div className="seek">
            <span>{formatTime(clock.time)}</span>
            <input
              type="range"
              aria-label="ตำแหน่งเพลง"
              min={0}
              max={clock.duration || 1}
              step={0.5}
              value={Math.min(clock.time, clock.duration || 1)}
              disabled={!clock.duration}
              onChange={(e) => seek(+e.target.value)}
            />
            <span>{formatTime(clock.duration)}</span>
          </div>
          <div className="transport">
            <button className="play" disabled={!current || !!result} onClick={() => setPlaying(!playing)}>
              {playing && current ? <Pause /> : <Play />}
              {playing && current ? "หยุด" : "เล่น"}
            </button>
            <button disabled={!current} onClick={restart}>
              <RotateCcw />
              ร้องใหม่
            </button>
            <button disabled={!current} onClick={skip}>
              <SkipForward />
              ข้าม
            </button>
            <label className="volume">
              <Volume2 aria-hidden="true" />
              <input
                type="range"
                aria-label="เสียงเพลง"
                min={0}
                max={1}
                step={0.02}
                value={volume}
                onChange={(e) => setVolume(+e.target.value)}
              />
            </label>
            <button onClick={fullscreen}>
              <Maximize />
              เต็มจอ
            </button>
          </div>
          {current?.source === "local" && (
            <div className="tuning">
              <div className="key" role="group" aria-label="คีย์เพลง">
                คีย์
                <button aria-label="ลดคีย์" disabled={semitones <= -6} onClick={() => setSemitones(semitones - 1)}>
                  ♭
                </button>
                <output>{semitones > 0 ? `+${semitones}` : semitones}</output>
                <button aria-label="เพิ่มคีย์" disabled={semitones >= 6} onClick={() => setSemitones(semitones + 1)}>
                  ♯
                </button>
              </div>
              <label className="check">
                <input type="checkbox" checked={vocalCut} onChange={(e) => setVocalCut(e.target.checked)} />
                ลดเสียงร้องต้นฉบับ
              </label>
            </div>
          )}
          <MicPanel
            onNote={(note) => {
              if (playing && current && !result) notes.current.push(note);
            }}
          />
        </div>
      </div>

      <aside>
        <Finder library={library} onAdd={add} onLibrary={setLibrary} />
        <section className="queue" aria-label="คิวเพลง">
          <h2>คิวถัดไป {queue.length > 0 && <span>{queue.length} เพลง</span>}</h2>
          {queue.length ? (
            <ol className="list">
              {queue.map((q, i) => (
                <SongRow key={q.entryId} song={q} number={i + 1}>
                  {i > 0 && (
                    <button className="icon" title="ร้องเป็นเพลงถัดไป" aria-label={`เลื่อน ${q.title} ขึ้นเป็นเพลงถัดไป`} onClick={() => bump(q.entryId)}>
                      <ArrowUpToLine />
                    </button>
                  )}
                  <button className="icon" title="เอาออกจากคิว" aria-label={`เอา ${q.title} ออกจากคิว`} onClick={() => drop(q.entryId)}>
                    <X />
                  </button>
                </SongRow>
              ))}
            </ol>
          ) : (
            <p className="note">เพลงที่จองไว้จะเรียงอยู่ตรงนี้</p>
          )}
        </section>
      </aside>
    </main>
  );
}
