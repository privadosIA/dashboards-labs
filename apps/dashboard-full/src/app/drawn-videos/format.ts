/** The frame of a video: its format, the shape of its pictures and how long one takes to draw. */
export type Format = 'horizontal' | 'vertical';

export interface Frame {
  width?: number;
  height?: number;
}

/** A new vertical video. A horizontal one is made in the server's own size. */
export const VERTICAL = { width: 1080, height: 1920 };

const WIDE = { width: 1280, height: 720 };

export const isVertical = (frame: Frame | null | undefined): boolean => (frame?.height ?? 0) > (frame?.width ?? 0);

/** Width by height, for the pictures: 16:9 where the server does not say. */
export const shapeOf = (frame: Frame | null | undefined): number => (frame?.width && frame.height ? frame.width / frame.height : WIDE.width / WIDE.height);

/** What a look of the catalog says of its speed: seconds for each second of video, wide (1280x720) and vertical (1080x1920). */
export interface LookSpeed {
  seconds_per_second: number;
  total_seconds_per_second?: number;
  vertical_seconds_per_second?: number;
  vertical_total_seconds_per_second?: number;
}

const pixels = (frame: Frame): number => (frame.width ?? 0) * (frame.height ?? 0);

/**
 * The seconds a second of video of this frame takes to draw, when nothing has to be heard nor thought; 0 when the server does not say it. A
 * vertical one is measured apart: it is not a wide one times its area. Of another size of the same format the server says nothing: its drawing
 * goes by the area.
 *
 * The figure of the drawing alone is as it was measured, while the one of the whole film is corrected with what this machine has taken, and can
 * be the smaller of the two: drawing never takes longer than the whole film, so it is the most that is said.
 */
export function drawingPerSecond(look: LookSpeed | undefined, frame: Frame): number {
  if (!look) return 0;
  const tall = isVertical(frame);
  const drawing = (tall ? look.vertical_seconds_per_second : look.seconds_per_second) ?? 0;
  const whole = tall ? look.vertical_total_seconds_per_second : look.total_seconds_per_second;
  const area = pixels(frame) / pixels(tall ? VERTICAL : WIDE);
  return Math.min(drawing, whole || drawing) * (tall ? area : Math.max(1, area));
}

/** The size of another version of a video: its own in the same format, else the large one of the other. */
export function versionSize(from: Frame, format: Format): { width: number; height: number } {
  if (isVertical(from) === (format === 'vertical')) return { width: from.width ?? WIDE.width, height: from.height ?? WIDE.height };
  if (format === 'vertical') return VERTICAL;
  return (from.height ?? 0) >= VERTICAL.height ? { width: 1920, height: 1080 } : WIDE;
}
