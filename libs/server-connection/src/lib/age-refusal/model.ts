import { sentFile } from '../sent-file';

/** Why nothing was made from a photo or a video: its person could not be confirmed to be an adult, or there is no model here that checks it. */
export type AgeReason = 'unconfirmed' | 'no-model';

export interface AgeRefused {
  reason: AgeReason;
  /** The file it is about, by the name the person knows it. */
  file?: string;
  /** What was refused when it is not a photo: a video, or it cannot be told which of the two. */
  kind?: 'video' | 'either';
  /** The people detector did not look either: it has to be installed, and the model that checks the age too. */
  detector?: 'missing';
}

/** A job ends with `age_unconfirmed` or `age_model`; describing a picture answers `describe_minor` or `age_model_unavailable`. */
const REASONS: Record<string, AgeReason> = { age_unconfirmed: 'unconfirmed', describe_minor: 'unconfirmed', age_model: 'no-model', age_model_unavailable: 'no-model' };

/**
 * The refusal by age a code of the server stands for, or null when it is something else. `values` are the figures the server sends with it.
 * `own` is the name the screen itself has for the file, when it has one: it is the person's, and it goes before the server's.
 */
export function ageRefusedBy(code: string | undefined, values?: Readonly<Record<string, unknown>>, own?: string): AgeRefused | null {
  if (!code || !Object.hasOwn(REASONS, code)) return null;
  const sent = sentFile(own || values?.['file']);
  const name = own || sent.name;
  const reason = REASONS[code];
  const noDetector = reason === 'no-model' && values?.['detector'] === 'missing';
  return { reason, ...(name ? { file: name } : {}), ...(sent.video ? { kind: 'video' as const } : {}), ...(noDetector ? { detector: 'missing' as const } : {}) };
}
