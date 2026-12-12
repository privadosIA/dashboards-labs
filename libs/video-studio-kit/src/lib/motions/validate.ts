import type { MotionRequest } from './model';

const VIDEO_FILE = /\.(mp4|mov|webm|mkv)$/i;
const HTTP_ADDRESS = /^https?:\/\/\S+$/i;

/** The limits of a motion's text, the server's own: a title of up to 120 characters, up to 10 tags of up to 40. */
export const MOTION_TITLE_MAX = 120;
export const MOTION_TAGS_MAX = 10;
export const MOTION_TAG_MAX = 40;

/** The problems of a title and tags before they are sent (when adding a motion or changing one), empty when they fit. */
export function validateMotionText({ title, tags }: { title?: string; tags?: readonly string[] }): string[] {
  const problems: string[] = [];
  if (title !== undefined && title.length > MOTION_TITLE_MAX) problems.push(`the title can have up to ${MOTION_TITLE_MAX} characters`);
  if (tags !== undefined && tags.length > MOTION_TAGS_MAX) problems.push(`there can be up to ${MOTION_TAGS_MAX} tags`);
  if (tags?.some((t) => t.length > MOTION_TAG_MAX)) problems.push(`a tag can have up to ${MOTION_TAG_MAX} characters`);
  return problems;
}

/** The problems of a request before it is sent, empty when it is valid. */
export function validateMotion(request: Partial<MotionRequest>): string[] {
  const source = request.source?.trim();
  const text = validateMotionText(request);
  if (request.video && source) return ['choose a video or an address, not both', ...text];
  if (source) return HTTP_ADDRESS.test(source) ? text : ['the address must start with http:// or https://', ...text];
  if (!request.video) return ['a video or an address is needed', ...text];
  return VIDEO_FILE.test(request.video.name) ? text : ['the video must be an .mp4, .mov, .webm or .mkv file', ...text];
}

/** Thrown (through the Observable) when a motion is refused, here or by the server; nothing was added. */
export class MotionRefused extends Error {
  constructor(readonly problems: readonly string[]) {
    super(problems.join('; '));
    this.name = 'MotionRefused';
  }
}

/** Thrown when the library could not be read, so the studio can say so instead of showing it empty. */
export class MotionsUnreadable extends Error {
  constructor(readonly reason: string) {
    super(`the library of motions could not be read: ${reason}`);
    this.name = 'MotionsUnreadable';
  }
}
