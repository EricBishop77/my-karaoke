"use client";
import { ListPlus, Search, Star, Trash2, Upload } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { deleteFile, saveFile } from "@/lib/files";
import { decodeLyrics } from "@/lib/lrc";
import { songKey, type Song } from "@/lib/types";
import { usePersisted } from "@/lib/usePersisted";
import { parseVideoId } from "@/lib/youtube";
import SongRow from "./SongRow";

type Props = {
  library: Song[];
  onAdd(song: Song): void;
  onLibrary(update: (songs: Song[]) => Song[]): void;
};

const stem = (name: string) => name.replace(/\.[^.]+$/, "");

export default function Finder({ library, onAdd, onLibrary }: Props) {
  const [tab, setTab] = useState<"search" | "library">("search");
  const [query, setQuery] = useState("");
  const [karaokeOnly, setKaraokeOnly] = usePersisted("search.karaoke", true);
  const [results, setResults] = useState<Song[] | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "no_key">("idle");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const request = useRef(0);
  const fileInput = useRef<HTMLInputElement>(null);

  const saved = new Set(library.map(songKey));
  const term = karaokeOnly && !/คาราโอเกะ|karaoke/i.test(query) ? `${query.trim()} คาราโอเกะ` : query.trim();

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    const turn = ++request.current;
    const id = parseVideoId(query);
    setStatus("loading");
    setError("");
    try {
      const res = await fetch(id ? `/api/video?id=${id}` : `/api/search?${new URLSearchParams({ q: term })}`);
      const data = await res.json();
      if (turn !== request.current) return;
      setResults(null);
      if (data.error === "no_key") return setStatus("no_key");
      setStatus("idle");
      if (data.error) setError(data.error);
      else setResults(data.songs ?? [data.song]);
    } catch {
      if (turn !== request.current) return;
      setStatus("idle");
      setError("ค้นหาไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองอีกครั้ง");
    }
  }

  async function addFiles(list: FileList) {
    setNotice("");
    const files = [...list];
    const lyrics = new Map<string, File>();
    for (const f of files) if (/\.lrc$/i.test(f.name)) lyrics.set(stem(f.name).normalize("NFC"), f);
    const mediaFiles = files.filter((f) => !/\.lrc$/i.test(f.name));
    if (!mediaFiles.length) return setNotice("เลือกไฟล์เพลงมาพร้อมไฟล์ .lrc ที่ชื่อเดียวกัน");
    try {
      // ขอไม่ให้เบราว์เซอร์ลบไฟล์เองเมื่อพื้นที่เหลือน้อย
      void navigator.storage?.persist?.();
      for (const media of mediaFiles) {
        const name = stem(media.name).normalize("NFC");
        const lrc = lyrics.get(name);
        const id = crypto.randomUUID();
        await saveFile({ id, name, media, lrc: lrc ? decodeLyrics(await lrc.arrayBuffer()) : null });
        const song: Song = { source: "local", ref: id, title: name, channel: lrc ? "ไฟล์ในเครื่อง มีเนื้อเพลง" : "ไฟล์ในเครื่อง" };
        onLibrary((all) => [song, ...all]);
      }
    } catch {
      setNotice("บันทึกไฟล์ไม่สำเร็จ พื้นที่ของเบราว์เซอร์อาจเต็ม");
    }
  }

  function toggleSaved(song: Song) {
    onLibrary((all) =>
      all.some((s) => songKey(s) === songKey(song)) ? all.filter((s) => songKey(s) !== songKey(song)) : [song, ...all],
    );
  }

  async function removeLocal(song: Song) {
    if (!confirm(`ลบ "${song.title}" ออกจากเบราว์เซอร์นี้?`)) return;
    try {
      await deleteFile(song.ref);
      onLibrary((all) => all.filter((s) => songKey(s) !== songKey(song)));
    } catch {
      setNotice("ลบไฟล์ไม่สำเร็จ ลองอีกครั้ง");
    }
  }

  const row = (song: Song) => (
    <SongRow key={songKey(song)} song={song}>
      {song.source === "local" ? (
        <button className="icon" aria-label={`ลบ ${song.title}`} title="ลบไฟล์" onClick={() => removeLocal(song)}>
          <Trash2 />
        </button>
      ) : (
        <button
          className="icon"
          aria-label={`เก็บ ${song.title} เข้าคลัง`}
          aria-pressed={saved.has(songKey(song))}
          title="เก็บเข้าคลัง"
          onClick={() => toggleSaved(song)}
        >
          <Star />
        </button>
      )}
      <button className="add" aria-label={`เพิ่ม ${song.title} เข้าคิว`} onClick={() => onAdd(song)}>
        <ListPlus />
        จอง
      </button>
    </SongRow>
  );

  return (
    <section className="finder" aria-label="หาเพลง">
      <div className="tabs">
        <button aria-pressed={tab === "search"} onClick={() => setTab("search")}>
          หาเพลง
        </button>
        <button aria-pressed={tab === "library"} onClick={() => setTab("library")}>
          คลังของฉัน {library.length > 0 && library.length}
        </button>
      </div>

      {tab === "search" ? (
        <>
          <form onSubmit={search} role="search">
            <div className="field">
              <input
                type="search"
                aria-label="ชื่อเพลง ศิลปิน หรือลิงก์ YouTube"
                placeholder="ชื่อเพลง ศิลปิน หรือวางลิงก์ YouTube"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <button aria-label="ค้นหา" disabled={status === "loading"}>
                <Search />
              </button>
            </div>
            <label className="check">
              <input type="checkbox" checked={karaokeOnly} onChange={(e) => setKaraokeOnly(e.target.checked)} />
              หาเฉพาะเวอร์ชันคาราโอเกะ
            </label>
          </form>
          <div className="list" aria-live="polite" aria-busy={status === "loading"}>
            {status === "loading" && <p className="note">กำลังค้นหา…</p>}
            {error && <p className="note">{error}</p>}
            {status === "no_key" && (
              <div className="note">
                <p>ยังไม่ได้ใส่ YouTube API key จึงค้นหาในหน้านี้ไม่ได้ แต่วางลิงก์ YouTube ในช่องด้านบนได้เลย</p>
                <a
                  href={`https://www.youtube.com/results?${new URLSearchParams({ search_query: term })}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  หา “{term}” บน YouTube
                </a>
              </div>
            )}
            {status === "idle" && results?.length === 0 && <p className="note">ไม่พบเพลงนี้ ลองใส่ชื่อศิลปินด้วย</p>}
            {status === "idle" && results && <ul>{results.map(row)}</ul>}
          </div>
        </>
      ) : (
        <>
          <button className="upload" onClick={() => fileInput.current?.click()}>
            <Upload />
            เพิ่มไฟล์เพลงหรือวิดีโอ พร้อมไฟล์ .lrc
          </button>
          <input
            ref={fileInput}
            type="file"
            multiple
            hidden
            accept="audio/*,video/*,.lrc"
            onChange={(e) => {
              if (e.target.files?.length) void addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <div className="list">
            {notice && (
              <p className="note" role="alert">
                {notice}
              </p>
            )}
            {library.length ? (
              <ul>{library.map(row)}</ul>
            ) : (
              <p className="note">กดดาวที่ผลค้นหาเพื่อเก็บเพลงประจำ หรือเพิ่มไฟล์จากเครื่อง ไฟล์จะอยู่ในเบราว์เซอร์นี้เท่านั้น</p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
