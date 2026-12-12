import { trackOf, type PreviewVideoItem, type Script, type VerseBand } from '@lab/animation-core';

const EPS = 1e-9;

/** The second of the clip's file that is on screen at song time `t` for an item: the part (`from` to `to`) plays at `speed` from the item's start and repeats from its start when it runs out. */
export function fileTime(item: PreviewVideoItem, t: number): number {
  const length = item.to - item.from;
  if (!(length > 0)) return item.from;
  const played = Math.max(0, t - item.start) * item.speed;
  if (item.repeats) return item.from + (played % length);
  return item.from + Math.min(played, Math.max(0, length - 1e-3));
}

/** The rows of the frame (percent of its height) where the verse is drawn on each band, as the server's profile says. */
const BAND_ROWS: Readonly<Record<VerseBand, readonly [number, number]>> = { top: [6, 22], center: [42, 58], bottom: [78, 94] };
/** The strip fades linearly to nothing over this much of the height above and below the rows of the band. */
const FADE = 6;

/**
 * A strip of the design's background colour over a band, as the server draws it: a full-width box from `top` for `height` (percent of the frame's height), transparent at its edges, `scrim` of the colour over the
 * rows of the verse (`from` to `to`, fractions of the box) and fading linearly between.
 */
export interface ScrimStrip {
  readonly band: VerseBand;
  readonly top: number;
  readonly height: number;
  readonly from: number;
  readonly to: number;
  readonly scrim: number;
}

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** The strips an item lists (`local_scrims`), as geometry: the rows of each band with the fades above and below, kept inside the frame. */
export function scrimStrips(item: Pick<PreviewVideoItem, 'localScrims'>): readonly ScrimStrip[] {
  return (item.localScrims ?? []).map((l): ScrimStrip => {
    const [start, end] = BAND_ROWS[l.band];
    const top = clamp(start - FADE, 0, 100);
    const bottom = clamp(end + FADE, 0, 100);
    const height = bottom - top;
    return { band: l.band, top, height, from: (start - top) / height, to: (end - top) / height, scrim: clamp(l.scrim, 0, 1) };
  });
}

/** What one video element should show: the item, the second of its file, how opaque it is and the strips laid over it. */
export interface VideoLayer {
  readonly item: PreviewVideoItem;
  readonly time: number;
  readonly opacity: number;
  readonly strips: readonly ScrimStrip[];
}

/** What the preview draws under the pages at song time `t`: the videos (two during a crossfade, the earlier one underneath) and the opacity of the design's background colour laid over them. */
export interface VideoPlan {
  readonly layers: readonly VideoLayer[];
  /** The opacity of the design's background colour over the video: the item's `scrim`, blended through a crossfade; 1 in a gap (nothing plays). */
  readonly scrim: number;
}

/** The item that holds `t`: the later one at an edge the two share. */
export function itemAt(video: readonly PreviewVideoItem[], t: number): number {
  for (let i = video.length - 1; i >= 0; i--) if (t >= video[i].start - EPS && t < video[i].end - EPS) return i;
  return -1;
}

/**
 * The video to show at song time `t`. In the first `transition_seconds` of an item that touches the one before, the earlier item is still drawn (it is built past its end for the crossfade, so
 * its file goes on) and the new one fades in over it. In a gap there is no video and the design's background colour shows alone.
 */
export function planVideo(video: readonly PreviewVideoItem[], t: number): VideoPlan {
  const i = itemAt(video, t);
  if (i < 0) return { layers: [], scrim: 1 };
  const item = video[i];
  const before = video[i - 1];
  const mix = item.transitionSeconds > 0 ? (t - item.start) / item.transitionSeconds : 1;
  if (before && item.transitionSeconds > 0 && mix < 1 && Math.abs(before.end - item.start) < 1e-6) {
    const m = Math.max(0, mix);
    return {
      layers: [
        { item: before, time: fileTime(before, t), opacity: 1, strips: scrimStrips(before) },
        { item, time: fileTime(item, t), opacity: m, strips: scrimStrips(item) },
      ],
      scrim: before.scrim * (1 - m) + item.scrim * m,
    };
  }
  return { layers: [{ item, time: fileTime(item, t), opacity: 1, strips: scrimStrips(item) }], scrim: item.scrim };
}

/**
 * The track of a script as the preview lists it, for a page source that is not the server (the pages are built in the browser): each item with the part and speed it says, no address to play
 * (the memory has no video) and no file length, so the time is mapped only as far as the script says.
 */
export const trackFromScript = (script: Script): readonly PreviewVideoItem[] =>
  trackOf(script).map((it) => ({
    id: it.id,
    clip: it.clip,
    fileSeconds: 0,
    start: it.start,
    end: it.end,
    buildSeconds: it.end - it.start,
    scrim: it.scrim ?? 0.3,
    transitionSeconds: it.transition_seconds ?? 0,
    from: it.clip_start ?? 0,
    to: it.clip_end ?? 0,
    speed: it.clip_speed ?? 1,
    repeats: false,
  }));

/** The ids of the pieces an item of the track plays under: their pages are drawn on a transparent background. */
export const layeredPieces = (script: Script): ReadonlySet<string> => {
  const track = trackOf(script);
  return new Set(script.pieces.filter((p) => track.some((it) => it.start < p.end - EPS && it.end > p.start + EPS)).map((p) => p.id));
};

/** A page over the video: the page's own background goes, so the video (and the scrim over it) shows through. */
export const transparentPage = (html: string): string => {
  const style = '<style data-layer>html,body{background:transparent !important}</style>';
  return html.includes('</head>') ? html.replace('</head>', `${style}</head>`) : `${style}${html}`;
};
