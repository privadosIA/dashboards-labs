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
