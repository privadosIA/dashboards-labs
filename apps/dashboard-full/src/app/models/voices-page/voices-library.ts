/** What the library of reference voices asks of a voice, in one place (the server checks it again). */

/** The biggest clip the server takes: 32 MB. */
export const MAX_CLIP_BYTES = 32 * 1024 * 1024;

/** The id the server accepts: lowercase letters, digits and "-", from a letter or digit, at most 64. */
export const ID_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;

/** An id made from a name: `Marta López` is `marta-lopez`. Empty when nothing of the name can be an id. */
export function idFrom(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
}

/** The values of the form. */
export type VoiceForm = {
  id: string;
  name: string;
  language: string;
  engine: string;
  transcript: string;
  consent: boolean;
};

export const emptyForm = (): VoiceForm => ({ id: '', name: '', language: '', engine: 'chatterbox', transcript: '', consent: false });

/** Whether a voice can be sent: a clip, an id the server accepts, a name, a language and the consent. */
export function canSend(form: VoiceForm, clip: File | null): boolean {
  return clip !== null && ID_RE.test(form.id.trim()) && form.name.trim().length > 0 && form.name.trim().length <= 100 && form.language.trim().length > 0 && form.consent === true;
}

/** A size as words: `3.2 MB`. */
export function sizeOf(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The multipart body of a voice: the clip and the fields as text; the transcript only when written, the consent only as `true`. */
export function bodyOf(form: VoiceForm, clip: File): FormData {
  const body = new FormData();
  body.append('clip', clip, clip.name);
  body.append('name', form.name.trim());
  body.append('language', form.language.trim());
  body.append('engine', form.engine);
  if (form.transcript.trim()) body.append('transcript', form.transcript.trim());
  body.append('consent', form.consent ? 'true' : 'false');
  return body;
}
