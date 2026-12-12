import { moveTrackItem, trackOf, trimTrackClip, trimTrackItem, type Script } from '@lab/animation-core';

/** What a press on a block of the video lane drags: the block, one of its edges, or (with the modifier) one edge of the part of the file it plays. */
export type VideoDragKind = 'move' | 'start' | 'end' | 'clip-start' | 'clip-end';

/** What a drag needs to know about the clip an item plays: how long the file lasts and how many seconds of it one second of the song shows. */
export interface DragClip {
  readonly fileSeconds: number;
  /** The seconds of the file one second of the song plays (the preview says it; 1 when it is not known). */
  readonly speed: number;
}

/**
 * Where a drag puts an item: always placed from `origin`, the script when the press began, so it can be moved back and forth. `delta` is how far the pointer went in seconds of the song and
 * `snap` pulls a song time to the beat or a cut. A block never goes over its neighbours or out of the song, and an edge stops at the shortest item.
 */
export function dragVideoItem(origin: Script, id: string, kind: VideoDragKind, delta: number, song: number, snap: (t: number) => number = (t) => t, clip?: DragClip): Script {
  const item = trackOf(origin).find((it) => it.id === id);
  if (!item) return origin;
  switch (kind) {
    case 'move': {
      const to = snap(item.start + delta);
      return moveTrackItem(origin, id, to - item.start, song);
    }
    case 'start':
      return trimTrackItem(origin, id, 'start', snap(item.start + delta), song);
    case 'end':
      return trimTrackItem(origin, id, 'end', snap(item.end + delta), song);
    case 'clip-start':
    case 'clip-end': {
      if (!clip || !(clip.fileSeconds > 0)) return origin;
      const speed = clip.speed > 0 ? clip.speed : 1;
      const edge = kind === 'clip-start' ? 'clip_start' : 'clip_end';
      const from = kind === 'clip-start' ? (item.clip_start ?? 0) : (item.clip_end !== undefined && item.clip_end < clip.fileSeconds ? item.clip_end : clip.fileSeconds);
      return trimTrackClip(origin, id, edge, from + delta * speed, clip.fileSeconds);
    }
  }
}

/** The item that holds song time `t` (an item ends where the next one starts, so the later one holds the point between them). */
export function itemAtTime(script: Script, t: number): string | null {
  const hit = [...trackOf(script)].reverse().find((it) => t >= it.start - 1e-9 && t < it.end - 1e-9);
  return hit ? hit.id : null;
}

/** The item that touches `id` on its right and can be joined with it (they touch and play the same clip), or null: the host asks the server, which has the last word. */
export function joinCandidate(script: Script, id: string): string | null {
  const track = trackOf(script);
  const i = track.findIndex((it) => it.id === id);
  const a = track[i];
  const b = track[i + 1];
  return i >= 0 && b && Math.abs(a.end - b.start) < 1e-6 && a.clip === b.clip ? b.id : null;
}
