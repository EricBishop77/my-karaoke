import { Music } from "lucide-react";
import type { ReactNode } from "react";
import type { Song } from "@/lib/types";
import { formatTime } from "@/lib/youtube";

export default function SongRow({ song, number, children }: { song: Song; number?: number; children: ReactNode }) {
  return (
    <li className="song">
      {number !== undefined && <span className="number">{number}</span>}
      {song.source === "youtube" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`https://i.ytimg.com/vi/${song.ref}/mqdefault.jpg`} alt="" loading="lazy" width={80} height={45} />
      ) : (
        <span className="thumb">
          <Music />
        </span>
      )}
      <span className="meta">
        <span className="name" title={song.title}>
          {song.title}
        </span>
        <span className="sub">
          {song.duration ? `${formatTime(song.duration)}, ` : ""}
          {song.channel}
        </span>
      </span>
      <span className="actions">{children}</span>
    </li>
  );
}
