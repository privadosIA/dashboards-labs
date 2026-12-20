// The transcription of a source (`POST /api/projects/{id}/transcribe`) with the confidence of the detected language, as the server answers it. The mock cannot hear: the
// language and how sure it is come from the name of the source.
//   voz.mp3        Spanish, detected with confidence 0.999
//   unsure…        Spanish, detected with confidence 0.42 (under 0.6 it is not sure)
//   mixed…         English with 0.55 and `language_candidates` en 0.55 / es 0.45 (the windows disagree)
//   with `language` in the body the language is not detected: `language_detected: false` and neither extra field
const err = (status, code, message) => [status, { error: { code, message } }];
const ISO = /^[a-z]{2,3}$/;

const SEGMENTS = [
  { start: 12.4, end: 16.9, text: 'Esta es la primera línea que se oye' },
  { start: 17.2, end: 21.8, text: 'Y esta es la segunda, un poco más larga' },
];

/** The body of a 200, or the refusal. Pure: a test can pin the four answers without a server. */
export function transcription(source, language) {
  if (typeof source !== 'string' || !source) return err(400, 'invalid_request', 'source: the name of an audio or video of the sources');
  if (language !== undefined && (typeof language !== 'string' || !ISO.test(language))) return err(400, 'invalid_request', `language: "${language}" is not an ISO 639-1 code (es, en…)`);
  const base = { text: SEGMENTS.map((s) => s.text).join('\n'), segments: SEGMENTS, dropped: 0, model: 'ggml-small' };
  if (language) return [200, { language, language_detected: false, ...base }];
  if (/^unsure/i.test(source)) return [200, { language: 'es', language_detected: true, language_confidence: 0.42, ...base }];
  if (/^mixed/i.test(source)) {
    return [200, { language: 'en', language_detected: true, language_confidence: 0.55, language_candidates: [{ language: 'en', share: 0.55 }, { language: 'es', share: 0.45 }], ...base }];
  }
  return [200, { language: 'es', language_detected: true, language_confidence: 0.999, ...base }];
}

export function transcribeHandlers({ db }) {
  return {
    'POST /api/projects/{id}/transcribe': ({ params, body }) => {
      if (db.projects[params.id] === undefined) return err(404, 'not_found', `project "${params.id}" not found`);
      if (!body || typeof body !== 'object' || Array.isArray(body)) return err(400, 'invalid_request', 'the body is not valid JSON');
      return transcription(body.source, body.language);
    },
  };
}
