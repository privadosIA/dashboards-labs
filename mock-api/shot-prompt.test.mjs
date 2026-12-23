// `POST /api/import/shot-prompt` of the mock: the owner's casting prompt as the server converted it, the checks of the contract, and a dataset the import reads back.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { convert } from './shot-prompt.mjs';
import { startMock } from './testkit.mjs';

const PROMPT = 'DURACIÓN: 30 segundos\nSECUENCIA:\n[0–7.5s]\n00:00 — Voz de radio fuera de cámara: «Primera emoción: orgullo».';
const PNG = Buffer.from('a picture').toString('base64');

test('the casting prompt comes back as 8 clips of 4 blocks, joined by keyframes from the subject picture', async () => {
  const m = await startMock();
  try {
    const { status, body } = await m.json('POST', '/api/import/shot-prompt', { text: PROMPT, subject_image: 'subject.png' });
    assert.equal(status, 200);
    assert.equal(body.entries.length, 8);
    assert.equal(body.clips.length, 8);
    assert.equal(body.blocks, 4);
    assert.equal(body.duration, 30);
    assert.equal(body.used_model, false);
    assert.deepEqual(body.blocking, []);
    assert.ok(body.entries.every((e) => /^Edit from: subject\.png$/m.test(e[3])));
    assert.match(body.entries[0][3], /^Ends on: s02$/m);
    assert.match(body.entries[2][3], /^Offscreen at 0 \(radio, male\): "Culpa"$/m);
  } finally {
    m.stop();
  }
});

test('the dataset it answers is read back by the import with the subject picture, and the picture is asked for', async () => {
  const m = await startMock();
  try {
    const { body } = await m.json('POST', '/api/import/shot-prompt', { text: PROMPT, subject_image: 'subject.png' });
    const content = JSON.stringify(body.entries);
    const without = (await m.json('POST', '/api/import/preview', { content })).body;
    assert.ok(without.warnings.some((w) => /picture subject\.png, which is not in pictures/.test(w)));
    const given = (await m.json('POST', '/api/import/preview', { content, pictures: { 'subject.png': PNG } })).body;
    assert.equal(given.imported, 8);
    assert.ok(!given.warnings.some((w) => /picture/.test(w)));
    assert.equal((await m.json('POST', '/api/import/confirm', { id: 'casting', yaml: given.yaml, pictures: { 'subject.png': PNG } })).status, 201);
  } finally {
    m.stop();
  }
});

test('without the subject picture, or asked to, the clips are chained', () => {
  const none = convert({ text: PROMPT, subject: '', continuity: undefined });
  assert.ok(none.entries.every((e) => !/^(Edit from|Ends on):/m.test(e[3])));
  assert.match(none.entries[1][3], /^After: s01$/m);
  assert.ok(none.warnings.some((w) => /without a picture/.test(w)));
  const chain = convert({ text: PROMPT, subject: 'subject.png', continuity: 'chain' });
  assert.match(chain.entries[1][3], /^Refresh: subject\.png$/m);
  assert.ok(!chain.warnings.some((w) => /without a picture/.test(w)));
});

test('a text with no headings says the assistant put it in form, and BLOCKING answers a line that does not fit', () => {
  assert.equal(convert({ text: 'una persona dice una frase', subject: 'subject.png' }).used_model, true);
  assert.equal(convert({ text: `${PROMPT} BLOCKING`, subject: 'subject.png' }).blocking.length, 1);
});

test('a text that speaks too fast says how long it would last, and asked to stretch it answers the longer take with the same text', async () => {
  const fast = convert({ text: `${PROMPT} TOOFAST`, subject: 'subject.png' });
  assert.equal(fast.blocking.length, 1);
  assert.match(fast.blocking[0], /^the lines overlap: .*with fit "stretch" the take lasts about 38 s instead of 30 s, with the same words$/);
  assert.equal(fast.duration, 30);
  const stretched = convert({ text: `${PROMPT} TOOFAST`, subject: 'subject.png', fit: 'stretch' });
  assert.deepEqual(stretched.blocking, []);
  assert.equal(stretched.duration, 38);
  assert.match(stretched.warnings[0], /stretched from 30 s to 38 s/);
  const m = await startMock();
  try {
    const over = await m.json('POST', '/api/import/shot-prompt', { text: `${PROMPT} TOOFAST`, fit: 'stretch' });
    assert.equal(over.status, 200);
    assert.equal(over.body.duration, 38);
    assert.equal((await m.json('POST', '/api/import/shot-prompt', { text: PROMPT, fit: 'squeeze' })).status, 400);
  } finally {
    m.stop();
  }
});

test('the checks of the contract', async () => {
  const m = await startMock();
  try {
    const bad = (body) => m.json('POST', '/api/import/shot-prompt', body).then((r) => r.status);
    assert.equal(await bad({}), 400);
    assert.equal(await bad({ text: '  ' }), 400);
    assert.equal(await bad({ text: PROMPT, subject_image: 'a/b.png' }), 400);
    assert.equal(await bad({ text: PROMPT, subject_image: 'a.gif' }), 400);
    assert.equal(await bad({ text: PROMPT, offscreen: 'both' }), 400);
    assert.equal(await bad({ text: PROMPT, continuity: 'jump' }), 400);
    assert.equal(await bad({ text: PROMPT, offscreen: 'separate' }), 400);
    assert.equal(await bad({ text: PROMPT, offscreen: 'separate', offscreen_voice: 'chatbox:nobody' }), 422);
    assert.equal(await bad({ text: 'x'.repeat(8001) }), 400);
  } finally {
    m.stop();
  }
});

test('the assistant writes a take from an idea, in the language and the length asked, with the contract\'s checks', async () => {
  const m = await startMock();
  try {
    const es = await m.json('POST', '/api/assist/shot-prompt', { idea: 'Una mujer pasa por cuatro emociones y dice «Fuiste tú»', language: 'es', seconds: 20 });
    assert.equal(es.status, 200);
    assert.equal(es.body.blocks, 4);
    assert.equal(es.body.seconds, 20);
    assert.equal(es.body.model, 'gemma4:26b');
    assert.deepEqual(es.body.warnings, []);
    assert.match(es.body.text, /^DURACIÓN: 20 segundos$/m);
    assert.match(es.body.text, /^SECUENCIA$/m);
    assert.match(es.body.text, /^\[15–20 s\]$/m);

    const en = await m.json('POST', '/api/assist/shot-prompt', { idea: 'A man on a bench takes a call', language: 'en', model: 'qwen3:8b' });
    assert.equal(en.body.seconds, 30);
    assert.equal(en.body.model, 'qwen3:8b');
    assert.match(en.body.text, /^SEQUENCE$/m);

    // it is a take the reader of the mock's own conversion accepts as having headings
    const converted = await m.json('POST', '/api/import/shot-prompt', { text: es.body.text, subject_image: 'subject.png' });
    assert.equal(converted.status, 200);
    assert.equal(converted.body.used_model, false);
  } finally {
    m.stop();
  }
});

test('the writer refuses what the contract refuses, and an idea with [fail] is a text the reader did not accept', async () => {
  const m = await startMock();
  try {
    const ask = (body) => m.json('POST', '/api/assist/shot-prompt', body);
    assert.equal((await ask({})).status, 400);
    assert.equal((await ask({ idea: ' ' })).status, 400);
    assert.equal((await ask({ idea: 'x'.repeat(2001) })).status, 400);
    assert.equal((await ask({ idea: 'a', language: 'fr' })).status, 400);
    assert.equal((await ask({ idea: 'a', seconds: 4 })).status, 400);
    assert.equal((await ask({ idea: 'a', seconds: 121 })).status, 400);
    assert.equal((await ask({ idea: 'a', examples: [{ prompt: 'p' }, { prompt: 'p' }, { prompt: 'p' }, { prompt: 'p' }] })).status, 400);
    assert.equal((await ask({ idea: 'a', examples: [{ prompt: 'x'.repeat(6001) }] })).status, 400);
    assert.equal((await ask({ idea: 'a', examples: [{ prompt: 'x'.repeat(6000) }] })).status, 200);
    assert.equal((await ask({ idea: 'a', provider: 'nope' })).status, 404);
    const refused = await ask({ idea: 'something [fail]' });
    assert.equal(refused.status, 422);
    assert.equal(refused.body.error.code, 'validation_failed');
    assert.match(refused.body.error.message, /no timed line/);
    // the catalog says the server has it
    assert.ok((await m.json('GET', '/api/music-motion/catalog')).body.features.includes('shot_prompt_writer'));
  } finally {
    m.stop();
  }
});

/** A video as the mock reads it: `LEN=<seconds>` in its first bytes, padded to look like a file. */
const video = (marks = 'LEN=31', size = 4096) => Buffer.concat([Buffer.from(`....ftyp${marks}`), Buffer.alloc(size)]);
const describe = async (m, fields = {}, file = video()) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  if (file) form.set('video', new Blob([file], { type: 'video/mp4' }), 'casting.mp4');
  const res = await fetch(`${m.base}/api/assist/shot-prompt/from-video`, { method: 'POST', body: form });
  return { status: res.status, body: await res.json().catch(() => null) };
};

test('an uploaded video comes back as a shot prompt the reader converts, with the lines heard and the guessed speakers', async () => {
  const m = await startMock();
  try {
    const { status, body } = await describe(m, { language: 'es' });
    assert.equal(status, 200);
    assert.match(body.text, /^DURACIÓN: 30 segundos/);
    assert.match(body.text, /SECUENCIA:\n\[0–7\.5 s\]/);
    assert.equal(body.blocks, 4);
    assert.equal(body.seconds, 30);
    assert.equal(body.model, 'gemma4:26b');
    assert.equal(body.vision_model, 'gemma4:26b');
    assert.equal(body.frames_used, 12);
    assert.equal(body.heard.length, 4);
    assert.deepEqual(body.heard[1], { start: 4.7, end: 5.9, text: 'Fuiste tú.' });
    assert.equal(body.warnings.length, 2);
    assert.deepEqual(body.guessed, [{ line: 'Primera emoción: orgullo.', at: 0.8, speaker: 'subject' }, { line: 'Segunda emoción: culpa.', at: 9, speaker: 'subject' }]);
    assert.match(body.warnings[0], /^the line «Primera emoción: orgullo\.» at 00:00 was given to the person on screen/);
    // the text is what the import reads
    assert.equal((await m.json('POST', '/api/import/shot-prompt', { text: body.text })).status, 200);
    const english = await describe(m, { language: 'en', model: 'qwen3:8b', vision_model: 'muse-glimmer:30b' });
    assert.match(english.body.text, /^DURATION: 30 s/);
    assert.equal(english.body.model, 'qwen3:8b');
    assert.equal(english.body.vision_model, 'muse-glimmer:30b');
  } finally {
    m.stop();
  }
});

test('a video with a person whose age cannot be judged is described without them, the subject blank; with no model to check the age it is a 503 that says so', async () => {
  const m = await startMock();
  try {
    const { status, body } = await describe(m, { language: 'es' }, video('LEN=31 UNKNOWN'));
    assert.equal(status, 200);
    assert.equal(body.subject_unknown, true);
    assert.match(body.text, /^SUJETO: \[rellénalo tú\]$/m);
    assert.ok(!/mujer de unos 30/.test(body.text));
    assert.equal(body.warnings.length, 3);
    assert.match(body.warnings[0], /could not be judged/);
    assert.equal((await describe(m, { language: 'en' })).body.subject_unknown, false);
    const none = await describe(m, {}, video('LEN=31 NOAGE'));
    assert.equal(none.status, 503);
    assert.match(none.body.error.message, /^the age of the people cannot be checked, so nothing was described/);
  } finally {
    m.stop();
  }
});

test('a video out of range, a missing one, a language that is not one and a person whose age is not confirmed are refused as the contract says', async () => {
  const m = await startMock();
  try {
    assert.equal((await describe(m, {}, null)).status, 400);
    assert.equal((await describe(m, { language: 'fr' })).status, 400);
    assert.equal((await describe(m, { provider: 'nope' })).status, 404);
    const long = await describe(m, {}, video('LEN=180'));
    assert.equal(long.status, 400);
    assert.match(long.body.error.message, /180 s/);
    assert.equal((await describe(m, {}, video('LEN=3'))).status, 400);
    assert.equal((await describe(m, {}, video('LEN=120'))).status, 200);
    const minor = await describe(m, {}, video('LEN=31 MINOR'));
    assert.equal(minor.status, 422);
    assert.equal(minor.body.error.code, 'describe_minor');
    assert.match(minor.body.error.message, /looks under 18/);
    assert.ok((await m.json('GET', '/api/music-motion/catalog')).body.features.includes('shot_prompt_from_video'));
  } finally {
    m.stop();
  }
});
