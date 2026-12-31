/** The names the server keeps an upload under when it did not keep the person's own: they mean nothing to them and are never shown. */
const KEPT_AS = /^(origen|referencia|inicio|final|picture|ref-(imagen|video|audio))(-\d+)?\.[a-z0-9]+$/i;
const VIDEO = /\.(mp4|mov|webm|mkv)$/i;

/** A file a refusal is about: its name when it is the person's own, and whether it is a video. */
export interface SentFile {
  name?: string;
  video: boolean;
}

export function sentFile(file: unknown): SentFile {
  if (typeof file !== 'string' || !file) return { video: false };
  return { ...(KEPT_AS.test(file) ? {} : { name: file }), video: VIDEO.test(file) };
}
