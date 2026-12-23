// `POST /api/import/shot-prompt`, simulated: a timed shot prompt turned into a video dataset (one entry for each clip, the clips for a timeline), as the server answers it. It creates nothing.
// The answer is the real server's for the owner's casting prompt (8 clips in 4 blocks, 30 s) whatever the text says, with the subject's picture named as asked: with none, or with `continuity: chain`,
// the clips are chained (`After:` and `Refresh:`) and say so. A text with the word BLOCKING in it answers a line that does not fit a clip; a text with no heading (no SECUENCIA or SEQUENCE) says the
// assistant put it in form (`used_model`). A text with TOOFAST speaks faster than the video model says: without `fit` the lines overlap and `blocking` says how long the take would last; with
// `fit: "stretch"` the take is lengthened, with the same words.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { libraryOf, parseCloned, readForm } from './chatbox.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const sample = JSON.parse(readFileSync(resolve(here, 'assets/shot-prompt-casting.json'), 'utf8'));
const err = (status, code, message) => [status, { error: { code, message } }];
const PICTURE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.(?:png|jpe?g|webp)$/i;
const FREE_TEXT_MOST = 8000;

/** The answer for a request that passed the checks. */
export function convert({ text, subject, continuity, fit }) {
  const tooFast = /TOOFAST/.test(text);
  const stretched = tooFast && fit === 'stretch';
  const chained = !subject || continuity === 'chain';
  const entries = sample.entries.map(([id, title, lora, full], i) => {
    const lines = full.split('\n').filter((l) => !(chained && /^(Edit from|Ends on):/.test(l))).map((l) => l.replace(/^Edit from: .*/, `Edit from: ${subject}`));
    if (chained) lines.push(...(i ? [`After: ${sample.entries[i - 1][0]}`] : []), ...(subject ? [`Refresh: ${subject}`] : []));
    return [id, title, lora, lines.join('\n')];
  });
  return {
    entries,
    mode: 'video',
    clips: sample.clips,
    seconds: stretched ? STRETCHED : sample.seconds,
    duration: stretched ? STRETCHED : sample.duration,
    blocks: sample.blocks,
    used_model: !/(SECUENCIA|SEQUENCE)/i.test(text),
    warnings: [
      ...(stretched ? [`the take was stretched from ${sample.duration} s to ${STRETCHED} s so that no line steps on the next; the words are the same`] : []),
      ...(subject ? [] : ['the subject is empty: describe it or give a picture of the person']),
      ...(subject && continuity === 'chain' ? [] : !subject ? ['without a picture of the subject the clips are chained, not joined by keyframes'] : []),
      ...sample.warnings.slice(1),
    ],
    blocking: [
      ...(/BLOCKING/.test(text) ? ['block 2, 7.5–12.5 s: the line "Culpa. Fuiste tú, y lo sabes desde el primer día" needs about 6 s and the clip has 5'] : []),
      ...(tooFast && !stretched
        ? [`the lines overlap: more is said than the video model says in that time (about 3.6 words a second); with fit "stretch" the take lasts about ${STRETCHED} s instead of ${sample.duration} s, with the same words`]
        : []),
    ],
  };
}

/** How long the casting take lasts lengthened, for a text that speaks too fast. */
const STRETCHED = 38;

const MAX_IDEA = 2000;
const MAX_EXAMPLE = 6000;
const MAX_EXAMPLES = 3;

/**
 * `POST /api/assist/shot-prompt`, simulated: a take of 5-second blocks made of the idea (a cue, an action and a return to a neutral face in each), in the language and the length asked. Not a good take: the
 * shape of the real one. An idea with `[fail]` in it is a text the reader refused twice (`422 validation_failed` with the reader's words). It creates nothing.
 */
export function writeShot({ idea, language, seconds }) {
  const es = language !== 'en';
  const length = Math.min(120, Math.max(5, Math.round(seconds ?? 30)));
  const blocks = Math.ceil(length / 5);
  const said = idea.trim().replace(/\s+/g, ' ').slice(0, 120);
  const clock = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  const sequence = [];
  for (let b = 0; b < blocks; b++) {
    const from = b * 5;
    const to = Math.min(length, from + 5);
    sequence.push(`[${from}–${to} s]`, `${clock(from + 1)} — ${es ? `Paso ${b + 1} de la idea: ${said}.` : `Step ${b + 1} of the idea: ${said}.`}`, `${clock(Math.min(to - 1, from + 4))} — ${es ? 'Vuelve a una cara quieta y neutra.' : 'Goes back to a still, neutral face.'}`);
  }
  const text = es
    ? [`DURACIÓN: ${length} segundos`, `SUJETO: ${said}`, 'ENCUADRE Y CÁMARA: Plano medio, cámara fija a la altura de los ojos, sin movimiento.', 'ILUMINACIÓN Y ASPECTO: Luz natural suave, color natural.', 'AUDIO: Sonido ambiente suave; sin música.', 'SECUENCIA', ...sequence, 'RESTRICCIONES: NO mover la cámara; NO hacer cortes; NO incluir música; NO incluir texto en pantalla.'].join('\n')
    : [`DURATION: ${length} s`, `SUBJECT: ${said}`, 'FRAMING AND CAMERA: Medium shot, fixed camera at eye level, no movement.', 'LIGHTING AND LOOK: Soft natural light, natural colour.', 'AUDIO: Soft ambient sound; no music.', 'SEQUENCE', ...sequence, 'RESTRICTIONS: NO camera movement; NO cuts; NO music; NO text on screen.'].join('\n');
  return { text, blocks, seconds: length };
}

const MIN_VIDEO = 5;
const MAX_VIDEO = 120;
const clock = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

/**
 * What the mock reads of an uploaded video: `LEN=<seconds>` in its first bytes is its length (30 s without it), `MINOR` there is a video the age check stops, `UNKNOWN` one with a person whose age
 * could not be judged (described without them, the subject blank) and `NOAGE` one for which no model that passed the age test can run (`503`).
 */
export const videoMarks = (video) => {
  const head = video.subarray(0, 96).toString('latin1');
  const m = /LEN=(\d+(?:\.\d+)?)/.exec(head);
  return { seconds: m ? Number(m[1]) : 30, minor: /MINOR/.test(head), unknown: /UNKNOWN/.test(head), noAge: /NOAGE/.test(head) };
};

/**
 * `POST /api/assist/shot-prompt/from-video`, simulated: the casting take whatever the video shows (4 blocks, 30 s), with four lines heard at their seconds and, for the two whose speaker is a
 * guess, the data (`guessed`) and the warning of the real server. It keeps nothing.
 */
export function describeVideo({ language, unknown = false }) {
  const es = language !== 'en';
  const heard = es
    ? [
        { start: 0.8, end: 2.6, text: 'Primera emoción: orgullo.' },
        { start: 4.7, end: 5.9, text: 'Fuiste tú.' },
        { start: 9, end: 10.4, text: 'Segunda emoción: culpa.' },
        { start: 16, end: 17.5, text: 'Tercera emoción: alivio.' },
      ]
    : [
        { start: 0.8, end: 2.6, text: 'First emotion: pride.' },
        { start: 4.7, end: 5.9, text: 'It was you.' },
        { start: 9, end: 10.4, text: 'Second emotion: guilt.' },
        { start: 16, end: 17.5, text: 'Third emotion: relief.' },
      ];
  const said = es ? 'Ella dice' : 'She says';
  const sequence = [
    '[0–7.5 s]',
    `00:00 — ${said}: «${heard[0].text}»`,
    `00:04 — ${said}: «${heard[1].text}»`,
    '[7.5–15 s]',
    `00:09 — ${said}: «${heard[2].text}»`,
    `00:12 — ${es ? 'Baja la mirada y vuelve a una cara neutra.' : 'She looks down and goes back to a neutral face.'}`,
    '[15–22.5 s]',
    `00:16 — ${said}: «${heard[3].text}»`,
    `00:19 — ${es ? 'Suelta el aire y sonríe apenas.' : 'She breathes out and barely smiles.'}`,
    '[22.5–30 s]',
    `00:24 — ${es ? 'Mira a un lado, desconfiada, y vuelve a la cámara.' : 'She looks aside, wary, and back at the camera.'}`,
  ];
  const text = es
    ? ['DURACIÓN: 30 segundos, una sola toma continua.', `SUJETO: ${unknown ? '[rellénalo tú]' : 'Una mujer de unos 30 años, pelo castaño recogido, camiseta naranja.'}`, 'ENCUADRE Y CÁMARA: Primer plano medio, cámara fija a la altura de los ojos.', 'ILUMINACIÓN Y ASPECTO: Luz suave de estudio, fondo gris liso.', 'AUDIO: Solo las voces; sin música.', 'SECUENCIA:', ...sequence, 'RESTRICCIONES: NO hacer cortes; NO incluir música.'].join('\n')
    : ['DURATION: 30 s, one continuous take.', `SUBJECT: ${unknown ? '[fill this in]' : 'A woman of about 30, brown hair tied back, orange top.'}`, 'FRAMING AND CAMERA: Medium close-up, fixed camera at eye level.', 'LIGHTING AND LOOK: Soft studio light, plain grey background.', 'AUDIO: The voices only; no music.', 'SEQUENCE:', ...sequence, 'RESTRICTIONS: NO cuts; NO music.'].join('\n');
  const guess = (h) => `the line «${h.text}» at ${clock(h.start)} was given to the person on screen (a face is on screen): that is a guess, correct it in the text if it is wrong`;
  const guessed = [heard[0], heard[2]].map((h) => ({ line: h.text, at: h.start, speaker: 'subject' }));
  const unjudged = 'the age of a person could not be judged between 7.5 and 15 s (a face turned away), so they are not described: fill in the subject, or give a picture of them, before importing the text';
  return { text, blocks: 4, seconds: 30, warnings: [...(unknown ? [unjudged] : []), guess(heard[0]), guess(heard[2])], heard, guessed, frames_used: 12, subject_unknown: unknown };
}

export function shotPromptHandlers({ db }) {
  return {
    'POST /api/assist/shot-prompt/from-video': ({ body }) => {
      const form = readForm(body);
      const video = form?.files.video;
      if (!video?.length) return err(400, 'invalid_request', 'the body is multipart/form-data with the video part');
      const { language, model, vision_model: vision, provider } = form.fields;
      if (language !== undefined && !['es', 'en'].includes(language)) return err(400, 'invalid_request', 'language: es or en');
      if (provider !== undefined && provider !== 'ollama' && !(db.providers ?? []).some((p) => p.id === provider)) return err(404, 'not_found', `provider "${provider}" not found`);
      const marks = videoMarks(video);
      if (marks.seconds < MIN_VIDEO || marks.seconds > MAX_VIDEO) return err(400, 'invalid_request', `the video lasts ${marks.seconds} s: it must last ${MIN_VIDEO} to ${MAX_VIDEO} s`);
      if (marks.minor) return err(422, 'describe_minor', 'a person in block 2 (7.5–15 s) looks under 18, so nothing was described: cut that part out of the video or send another part');
      if (marks.noAge) return err(503, 'unavailable', 'the age of the people cannot be checked, so nothing was described: only a model that passed the age test may check it: gemma4:26b does not fit this machine now (needs 20 GB, 6 GB free). Verified models that would fit: none that would fit');
      return [200, { ...describeVideo({ language, unknown: marks.unknown }), model: model || 'gemma4:26b', vision_model: vision || 'gemma4:26b' }];
    },
    'POST /api/assist/shot-prompt': ({ body }) => {
      const idea = body?.idea;
      if (typeof idea !== 'string' || !idea.trim()) return err(400, 'invalid_request', 'idea: say what the take is');
      if (idea.length > MAX_IDEA) return err(400, 'invalid_request', `idea: at most ${MAX_IDEA} characters`);
      if (body.language !== undefined && !['es', 'en'].includes(body.language)) return err(400, 'invalid_request', 'language: es or en');
      if (body.seconds !== undefined && !(typeof body.seconds === 'number' && body.seconds >= 5 && body.seconds <= 120)) return err(400, 'invalid_request', 'seconds: 5 to 120');
      if (body.examples !== undefined) {
        if (!Array.isArray(body.examples) || body.examples.length > MAX_EXAMPLES) return err(400, 'invalid_request', `examples: at most ${MAX_EXAMPLES}`);
        if (body.examples.some((e) => typeof e?.prompt !== 'string' || !e.prompt.trim() || e.prompt.length > MAX_EXAMPLE)) return err(400, 'invalid_request', `examples: each one needs a prompt of up to ${MAX_EXAMPLE} characters`);
      }
      if (body.model !== undefined && typeof body.model !== 'string') return err(400, 'invalid_request', 'model: a name');
      if (body.provider !== undefined && body.provider !== 'ollama' && !(db.providers ?? []).some((p) => p.id === body.provider)) return err(404, 'not_found', `provider "${body.provider}" not found`);
      if (/\[fail\]/.test(idea)) return err(422, 'validation_failed', 'the sequence has no timed line: write the lines as 00:01 — what happens');
      const wrote = writeShot({ idea, language: body.language ?? (/[ñáéíóú¿¡]/i.test(idea) ? 'es' : 'en'), seconds: body.seconds });
      return [200, { ...wrote, model: body.model || 'gemma4:26b', warnings: [] }];
    },
    'POST /api/import/shot-prompt': ({ body }) => {
      const text = body?.text;
      if (typeof text !== 'string' || !text.trim()) return err(400, 'invalid_request', 'text is required');
      if (text.length > FREE_TEXT_MOST && !/(SECUENCIA|SEQUENCE)/i.test(text)) return err(400, 'invalid_request', `the text is free text of more than ${FREE_TEXT_MOST} characters`);
      if (body.subject_image !== undefined && body.subject_image !== '' && !PICTURE.test(String(body.subject_image))) return err(400, 'invalid_request', 'subject_image must be a plain file name ending in .png, .jpg, .jpeg or .webp');
      if (body.offscreen !== undefined && !['model', 'separate'].includes(body.offscreen)) return err(400, 'invalid_request', 'offscreen: model or separate');
      if (body.continuity !== undefined && !['keyframes', 'chain'].includes(body.continuity)) return err(400, 'invalid_request', 'continuity: keyframes or chain');
      if (body.language !== undefined && !['es', 'en'].includes(body.language)) return err(400, 'invalid_request', 'language: es or en');
      if (body.fit !== undefined && body.fit !== 'stretch') return err(400, 'invalid_request', 'fit must be "stretch"');
      if (body.offscreen === 'separate') {
        const voice = parseCloned(body.offscreen_voice ?? '');
        if (!voice) return err(400, 'invalid_request', 'offscreen_voice: a Chatbox voice (chatbox:<id>) is needed with separate');
        if (!libraryOf(db).some((v) => v.id === voice.id)) return err(422, 'validation_failed', `the voice ${body.offscreen_voice} is not in the library`);
      }
      return [200, convert({ text, subject: body.subject_image ?? '', continuity: body.continuity, fit: body.fit })];
    },
  };
}
