import type { TranscribeResult } from '../../core/api.models';

/** How sure the detection is, in words: high from 0.85, medium from 0.6, low under it; `unknown` when the server sent no confidence (an older one). */
export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'unknown';

/** Under this the server itself says it is not sure which language is sung. */
export const UNSURE_BELOW = 0.6;
const HIGH_FROM = 0.85;

export interface DetectedCandidate {
  language: string;
  name: string;
  /** Its share of the detection, 0 to 100; absent for the single best guess of a detection that listed no candidates. */
  percent?: number;
}

export interface DetectedLanguage {
  language: string;
  name: string;
  level: ConfidenceLevel;
  /** True when the language is not to be used before the person chooses: low confidence, or the windows disagreed. */
  unclear: boolean;
  /** The languages to choose from when it is unclear: the candidates the server listed, or the best guess alone. */
  candidates: DetectedCandidate[];
}

/** The name of a language in the list the dashboard offers; a code outside it keeps its code as its name. */
const nameOf = (code: string, languages: readonly { value: string; label: string }[]): string => languages.find((l) => l.value === code)?.label ?? code;

/**
 * What the dashboard says about the language the server detected, from the answer of `POST /api/projects/{id}/transcribe`. Null when nothing was detected: the person gave the language,
 * so the answer has neither `language_confidence` nor `language_candidates`, or the server named none.
 */
export function detectedLanguage(
  heard: Pick<TranscribeResult, 'language' | 'language_detected' | 'language_confidence' | 'language_candidates'>,
  languages: readonly { value: string; label: string }[],
): DetectedLanguage | null {
  if (!heard.language_detected || !heard.language) return null;
  const confidence = heard.language_confidence;
  const level: ConfidenceLevel = confidence === undefined ? 'unknown' : confidence >= HIGH_FROM ? 'high' : confidence >= UNSURE_BELOW ? 'medium' : 'low';
  const listed = (heard.language_candidates ?? []).map((c) => ({ language: c.language, name: nameOf(c.language, languages), percent: Math.round(c.share * 100) }));
  const unclear = (confidence !== undefined && confidence < UNSURE_BELOW) || listed.length > 0;
  const candidates = !unclear ? [] : listed.length > 0 ? listed : [{ language: heard.language, name: nameOf(heard.language, languages) }];
  return { language: heard.language, name: nameOf(heard.language, languages), level, unclear, candidates };
}
