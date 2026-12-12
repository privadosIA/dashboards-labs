import { CLIP_SPEED_MAX, CLIP_SPEED_MIN, FEATURE_VIDEO_TRACK, MAX_VIDEO_ITEMS, SCRIM_MAX, isScenePiece, type Catalog, type Script, type ScriptPiece, type VideoItem } from './model';

/** The tolerance of a comparison of seconds. */
const EPS = 1e-6;
/** The shortest item the editor makes or leaves: below it a drag stops. */
export const MIN_ITEM_SECONDS = 0.1;

/** Whether the server's catalog says its scripts take a video track. */
export const hasVideoTrackFeature = (catalog: Pick<Catalog, 'features'> | null | undefined): boolean => !!catalog?.features?.includes(FEATURE_VIDEO_TRACK);

/** The track of a script, in order; empty for one without it. */
export const trackOf = (script: Script): readonly VideoItem[] => script.video ?? [];

/** Whether the server locked the item (the video of a lyric video made over the person's own video). */
export const isLocked = (item: Pick<VideoItem, 'locked'> | null | undefined): boolean => item?.locked === true;

/** The locked item of a script's track, if it has one. */
export const lockedItem = (script: Script): VideoItem | undefined => trackOf(script).find((it) => isLocked(it));

/** The parts a piece over a video may use: the ones the catalog marks `over_video`. */
export const partsOverVideo = (catalog: Pick<Catalog, 'parts'>): Catalog['parts'] => catalog.parts.filter((p) => p.overVideo === true);

/** The seconds of a clip to ask the generation API for a piece: its own length, within what the option accepts. */
export const clipSecondsFor = (pieceSeconds: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(pieceSeconds * 100) / 100));

// --- what touches a piece ------------------------------------------------------------------------------------------------------------------------

/** The items of the track that play under piece `i` (any overlap with its seconds). */
export function itemsTouching(script: Script, i: number): readonly VideoItem[] {
  const piece = script.pieces[i];
  if (!piece) return [];
  return trackOf(script).filter((it) => it.start < piece.end - EPS && it.end > piece.start + EPS);
}

/** The part names of the catalog that are not marked `over_video`: what would hide the video. */
const hiding = (catalog: Pick<Catalog, 'parts'>): ReadonlySet<string> => new Set(catalog.parts.filter((p) => p.overVideo !== true).map((p) => p.name));

/**
 * Why piece `i` cannot have a video under it, in the server's words (the piece and the part named), or `''` when it can: a part of the piece (the main one, an extra, an item of a layer that shows
 * in it) that is not marked `over_video` would hide the video. A part the catalog does not know is not judged: the server does. Only a piece that an item touches is judged.
 */
export function trackPartProblem(script: Script, i: number, catalog: Pick<Catalog, 'parts'>): string {
  const piece = script.pieces[i];
  if (!piece || itemsTouching(script, i).length === 0) return '';
  if (isScenePiece(piece)) return `${piece.id}: a 3D piece cannot have a video behind it`;
  const known = new Set(catalog.parts.map((p) => p.name));
  const hides = hiding(catalog);
  const refuse = (part: string, what: string): string => `${piece.id}: the part "${part}" (${what}) is not marked over_video: it can hide the video behind the piece`;
  if (piece.part && known.has(piece.part) && hides.has(piece.part)) return refuse(piece.part, 'the main part');
  for (const w of piece.with ?? []) if (known.has(w.part) && hides.has(w.part)) return refuse(w.part, 'an extra part');
  for (const layer of script.layers ?? []) {
    for (const item of layer.items) {
      if (item.start < piece.end && item.end > piece.start && known.has(item.part) && hides.has(item.part)) return refuse(item.part, 'a layer item');
    }
  }
  return '';
}

/** The first part problem of any piece of the script that an item touches, or `''`. */
export function trackPartProblems(script: Script, catalog: Pick<Catalog, 'parts'>): string {
  for (let i = 0; i < script.pieces.length; i++) {
    const why = trackPartProblem(script, i, catalog);
    if (why) return why;
  }
  return '';
}

/** The names of the parts that piece `i` uses that would hide a video (empty when none), for the editor to say which to change. */
export function hidingParts(script: Script, i: number, catalog: Pick<Catalog, 'parts'>): readonly string[] {
  const piece = script.pieces[i];
  if (!piece) return [];
  const hides = hiding(catalog);
  const known = new Set(catalog.parts.map((p) => p.name));
  const names = [piece.part, ...(piece.with ?? []).map((w) => w.part)].filter((n): n is string => !!n && known.has(n) && hides.has(n));
  const layered = (script.layers ?? []).flatMap((l) => l.items).filter((it) => it.start < piece.end && it.end > piece.start && known.has(it.part) && hides.has(it.part)).map((it) => it.part);
  return [...new Set([...names, ...layered])];
}

// --- the edits -----------------------------------------------------------------------------------------------------------------------------------

const withTrack = (script: Script, video: readonly VideoItem[]): Script => {
  const { video: _old, ...rest } = script;
  return video.length > 0 ? { ...rest, video } : rest;
};

const byStart = (a: VideoItem, b: VideoItem): number => a.start - b.start;

const round = (n: number): number => Math.round(n * 1e6) / 1e6;

/** An id of the form `v1`, `v2`… that no item of the track has. */
export function freeId(track: readonly VideoItem[], base = 'v'): string {
  const used = new Set(track.map((it) => it.id));
  for (let n = 1; ; n++) if (!used.has(`${base}${n}`)) return `${base}${n}`;
}

/** The empty stretches of the song `[0, songSeconds]` the track leaves (items next to each other leave none). */
export function gaps(track: readonly VideoItem[], songSeconds: number): readonly { readonly start: number; readonly end: number }[] {
  const out: { start: number; end: number }[] = [];
  let at = 0;
  for (const it of [...track].sort(byStart)) {
    if (it.start - at > EPS) out.push({ start: at, end: it.start });
    at = Math.max(at, it.end);
  }
  if (songSeconds - at > EPS) out.push({ start: at, end: songSeconds });
  return out;
}

/**
 * Puts `clip` in the track from `start` to `end`, taking the free part of the gap that holds most of that stretch. The item has the whole clip as its part and no speed, so the server slows it to
 * fill the item. `null` when no gap has room (`MIN_ITEM_SECONDS`).
 */
export function addTrackItem(script: Script, clip: string, start: number, end: number, songSeconds: number): { readonly script: Script; readonly id: string } | null {
  const track = trackOf(script);
  let best: { start: number; end: number } | null = null;
  for (const gap of gaps(track, songSeconds)) {
    const s = Math.max(gap.start, start);
    const e = Math.min(gap.end, end);
    if (e - s >= MIN_ITEM_SECONDS - EPS && (!best || e - s > best.end - best.start)) best = { start: s, end: e };
  }
  if (!best) return null;
  const id = freeId(track);
  const item: VideoItem = { id, clip, start: round(best.start), end: round(best.end) };
  return { script: withTrack(script, [...track, item].sort(byStart)), id };
}

const replaceItem = (script: Script, id: string, change: (it: VideoItem) => VideoItem): Script => {
  const track = trackOf(script);
  const found = track.find((it) => it.id === id);
  if (!found) return script;
  const changed = change(found);
  return changed === found ? script : withTrack(script, track.map((it) => (it.id === id ? changed : it)));
};

/** The free room around an item: from the end of the item before (or 0) to the start of the item after (or the end of the song). */
function room(track: readonly VideoItem[], id: string, songSeconds: number): { readonly lo: number; readonly hi: number } {
  const sorted = [...track].sort(byStart);
  const i = sorted.findIndex((it) => it.id === id);
  return { lo: i > 0 ? sorted[i - 1].end : 0, hi: i >= 0 && i < sorted.length - 1 ? sorted[i + 1].start : songSeconds };
}

/** Moves an item by `delta` seconds keeping its length; it stops at its neighbours and at the ends of the song. */
export function moveTrackItem(script: Script, id: string, delta: number, songSeconds: number): Script {
  const track = trackOf(script);
  const item = track.find((it) => it.id === id);
  if (!item || delta === 0 || isLocked(item)) return script;
  const { lo, hi } = room(track, id, songSeconds);
  const length = item.end - item.start;
  const start = Math.min(Math.max(item.start + delta, lo), Math.max(lo, hi - length));
  if (Math.abs(start - item.start) < EPS) return script;
  return replaceItem(script, id, (it) => ({ ...it, start: round(start), end: round(start + length) }));
}

/** Drags one edge of an item to `to` (seconds of the song); it stops at its neighbour, at the ends of the song and at the shortest item. */
export function trimTrackItem(script: Script, id: string, edge: 'start' | 'end', to: number, songSeconds: number): Script {
  const track = trackOf(script);
  const item = track.find((it) => it.id === id);
  if (!item) return script;
  // a locked item starts where it does and its end only comes in
  if (isLocked(item) && edge === 'start') return script;
  const { lo, hi } = room(track, id, songSeconds);
  const value = isLocked(item) ? Math.min(Math.max(to, item.start + MIN_ITEM_SECONDS), item.end) : edge === 'start' ? Math.min(Math.max(to, lo), item.end - MIN_ITEM_SECONDS) : Math.max(Math.min(to, hi), item.start + MIN_ITEM_SECONDS);
  if (Math.abs(value - item[edge]) < EPS) return script;
  return replaceItem(script, id, (it) => ({ ...it, [edge]: round(value) }));
}

/** Drags one edge of the part of the file an item plays (`clip_start` or `clip_end`) to `to`; it stays inside the file and leaves the shortest part. */
export function trimTrackClip(script: Script, id: string, edge: 'clip_start' | 'clip_end', to: number, fileSeconds: number): Script {
  const item = trackOf(script).find((it) => it.id === id);
  if (!item || !(fileSeconds > 0) || isLocked(item)) return script;
  const start = item.clip_start ?? 0;
  const end = item.clip_end !== undefined && item.clip_end < fileSeconds ? item.clip_end : fileSeconds;
  const value = edge === 'clip_start' ? Math.min(Math.max(to, 0), end - MIN_ITEM_SECONDS) : Math.max(Math.min(to, fileSeconds), start + MIN_ITEM_SECONDS);
  return setTrackItemFields(script, id, { [edge]: round(value) });
}

/** The fields of an item the person can change one by one; a value of `undefined` takes the field out of the item. */
export type ItemPatch = Partial<Pick<VideoItem, 'clip' | 'start' | 'end' | 'clip_start' | 'clip_end' | 'clip_speed' | 'scrim' | 'transition_seconds'>>;

/** Writes only the fields that were given, so a script keeps what the person did not touch; `undefined` removes a field. */
export function setTrackItemFields(script: Script, id: string, patch: ItemPatch): Script {
  return replaceItem(script, id, (it) => {
    const next: Record<string, unknown> = { ...it };
    for (const [key, value] of Object.entries(patch)) {
      // a locked item takes only its veil and a shorter end
      if (isLocked(it) && !(key === 'scrim' || (key === 'end' && typeof value === 'number' && value > it.start && value <= it.end))) continue;
      if (value === undefined) delete next[key];
      else next[key] = value;
    }
    return JSON.stringify(next) === JSON.stringify(it) ? it : (next as unknown as VideoItem);
  });
}

/** Takes an item out of the track (the clip stays in the piece's list); a track left empty leaves the script without `video`. */
export function removeTrackItem(script: Script, id: string): Script {
  const track = trackOf(script);
  if (!track.some((it) => it.id === id && !isLocked(it))) return script;
  return withTrack(script, track.filter((it) => it.id !== id));
}

/** Puts `clip` under piece `i`, from its start to its end, in the free part of that stretch. */
export function addTrackItemUnderPiece(script: Script, i: number, clip: string, songSeconds: number): { readonly script: Script; readonly id: string } | null {
  const piece: ScriptPiece | undefined = script.pieces[i];
  return piece ? addTrackItem(script, clip, piece.start, piece.end, songSeconds) : null;
}

// --- what the editor can know before the server decides -------------------------------------------------------------------------------------

/** A problem of the track that can be told before saving: `item` is the id it is about, or `''` for the track as a whole. */
export interface TrackProblem {
  readonly item: string;
  readonly text: string;
}

/** What the editor knows of the clips a piece keeps: their length by name. */
export type ClipLengths = ReadonlyMap<string, number>;

const ID = /^[a-z0-9-]+$/;

/** The reason a field of an item is not accepted by the server, or `''` (the file's length is optional: without it the part is not compared with the file). */
export function itemFieldProblem(it: VideoItem, fileSeconds?: number): string {
  if (it.clip_start !== undefined && !(it.clip_start >= 0)) return 'clip_start is below 0';
  if (it.clip_end !== undefined && it.clip_start !== undefined && !(it.clip_end > it.clip_start)) return 'clip_end is not after clip_start';
  if (it.clip_end !== undefined && !(it.clip_end > 0)) return 'clip_end is not above 0';
  if (fileSeconds !== undefined && fileSeconds > 0 && it.clip_start !== undefined && it.clip_start >= fileSeconds) return `clip_start is past the end of the clip (${fileSeconds} s)`;
  if (it.clip_speed !== undefined && !(it.clip_speed >= CLIP_SPEED_MIN && it.clip_speed <= CLIP_SPEED_MAX)) return `clip_speed is not between ${CLIP_SPEED_MIN} and ${CLIP_SPEED_MAX}`;
  if (it.scrim !== undefined && !(it.scrim >= 0 && it.scrim <= SCRIM_MAX)) return `scrim is not between 0 and ${SCRIM_MAX}`;
  if (it.transition_seconds !== undefined && !(it.transition_seconds >= 0)) return 'transition_seconds is below 0';
  return '';
}

/**
 * The problems of the track the server would refuse with `422`, in its order of care: too many items, a malformed or repeated id, a clip the piece does not keep, a field out of range, an item
 * outside the song, items out of order or overlapping. `clips` is the length of each clip the piece keeps (a clip not in it is not kept); leave it out to skip those two checks.
 */
export function trackProblems(script: Script, songSeconds: number, clips?: ClipLengths): readonly TrackProblem[] {
  const track = trackOf(script);
  const out: TrackProblem[] = [];
  if (track.length > MAX_VIDEO_ITEMS) out.push({ item: '', text: `the track has more than ${MAX_VIDEO_ITEMS} items` });
  const seen = new Set<string>();
  track.forEach((it, n) => {
    if (!ID.test(it.id)) out.push({ item: it.id, text: `item "${it.id}": the id may have only lower case letters, digits and dashes` });
    else if (seen.has(it.id)) out.push({ item: it.id, text: `item "${it.id}": the id is repeated` });
    seen.add(it.id);
    if (clips && !clips.has(it.clip)) out.push({ item: it.id, text: `item "${it.id}": the piece does not keep the clip "${it.clip}"` });
    const field = itemFieldProblem(it, clips?.get(it.clip));
    if (field) out.push({ item: it.id, text: `item "${it.id}": ${field}` });
    if (!(it.start >= 0) || !(it.end > it.start)) out.push({ item: it.id, text: `item "${it.id}": it must start at 0 or later and end after it starts` });
    else if (it.end > songSeconds + EPS) out.push({ item: it.id, text: `item "${it.id}": it ends after the song does (${round(songSeconds)} s)` });
    const before = track[n - 1];
    if (before && it.start < before.start - EPS) out.push({ item: it.id, text: `item "${it.id}": the items are out of order` });
    else if (before && it.start < before.end - EPS) out.push({ item: it.id, text: `item "${it.id}": it overlaps "${before.id}"` });
  });
  return out;
}

/** The items that fall outside the song (after a change of its words): they are marked and the script cannot be saved or rendered until they are moved or removed. */
export const itemsOutsideSong = (script: Script, songSeconds: number): readonly string[] => trackOf(script).filter((it) => it.end > songSeconds + EPS).map((it) => it.id);
