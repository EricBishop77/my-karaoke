export type Song = {
  source: "youtube" | "local";
  /** videoId ของ YouTube หรือ id ของไฟล์ใน IndexedDB */
  ref: string;
  title: string;
  channel: string;
  duration?: number;
};

export type QueueEntry = Song & { entryId: string };

export type PlayerHandle = {
  getTime(): number;
  getDuration(): number;
  seek(seconds: number): void;
};

export type PlayerProps = {
  entry: QueueEntry;
  playing: boolean;
  volume: number;
  onPlayingChange(playing: boolean): void;
  onEnded(): void;
  onError(message: string): void;
};

export const songKey = (s: Pick<Song, "source" | "ref">) => `${s.source}:${s.ref}`;
