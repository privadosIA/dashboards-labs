// The pictures of a dataset import, simulated: `pictures` in `import/preview` and `import/confirm` (the pictures a scene of a take starts from),
// with the contract's refusals (400 for a bad name or base64, 422 for a scene whose picture is not there) and nothing created by a refused confirm.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { namedPictures, picturesOf, picturesProblem, pictureWarnings } from './import-pictures.mjs';
import { startMock } from './testkit.mjs';

const PNG = Buffer.from('a picture').toString('base64');
const take = JSON.stringify([
  ['s01', 'one', '', 'Close-up.\nEdit from: subject.png\nDuration: 4.04\nSeed: 4242\nSpeech: model in English\nEnds on: s02\nMotion: fixed\nAction at 0.5: she looks up\nDialogue (Marta) at 1.5: "It was you."'],
  ['s02', 'two', '', 'Close-up.\nEdit from: subject.png\nDuration: 4\nAfter: s01'],
]);

test('the names and the base64 of the pictures are checked', () => {
  assert.equal(picturesProblem(undefined), null);
  assert.equal(picturesProblem({ 'a.png': PNG, 'b.JPG': PNG, 'c.webp': PNG }), null);
  assert.match(picturesProblem([]), /an object/);
  assert.match(picturesProblem({ 'a/b.png': PNG }), /plain file name/);
  assert.match(picturesProblem({ 'a.gif': PNG }), /plain file name/);
  assert.match(picturesProblem({ 'a.png': 'not base64!' }), /not base64/);
  assert.match(picturesProblem(Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`p${i}.png`, PNG]))), /the most is 20/);
});

test('what the scenes name and what is given make the warnings', () => {
  const scenes = [{ id: 's01', retouch: 'subject.png' }, { id: 's02', image: 'other.png', refresh: 'subject.png' }];
  assert.deepEqual([...namedPictures(scenes)], [['subject.png', 's01'], ['other.png', 's02']]);
  assert.deepEqual(pictureWarnings(scenes, { 'subject.png': PNG, 'extra.png': PNG }), [
    'a scene starts from the picture other.png, which is not in pictures: the confirmation refuses it',
    'the picture extra.png is not named by any scene (Image, Edit from or Refresh line): it is kept in the sources',
  ]);
  assert.deepEqual(pictureWarnings(scenes, { 'subject.png': PNG, 'other.png': PNG }), []);
});

test('the preview of a take reads its lines, asks for the editing model and reports the pictures', async () => {
  const m = await startMock();
  try {
    const none = await m.json('POST', '/api/import/preview', { content: take });
    assert.equal(none.status, 200);
    assert.ok(none.body.warnings.includes('a scene starts from the picture subject.png, which is not in pictures: the confirmation refuses it'));
    assert.ok(none.body.warnings.some((w) => w.startsWith('defaults.retouch was not set')));
    const given = (await m.json('POST', '/api/import/preview', { content: take, pictures: { 'subject.png': PNG, 'extra.png': PNG } })).body;
    assert.deepEqual(given.warnings.filter((w) => /picture/.test(w)), ['the picture extra.png is not named by any scene (Image, Edit from or Refresh line): it is kept in the sources']);
    assert.match(given.yaml, /retouch: subject\.png/);
    assert.match(given.yaml, /end_from: s02/);
    assert.match(given.yaml, /depends_on: s01/);
    assert.match(given.yaml, /frames: 97/);
    assert.match(given.yaml, /motion_prompt: fixed\. Then she looks up\. Then "It was you\."/);
    assert.equal((await m.json('POST', '/api/import/preview', { content: take, pictures: { 'a.gif': PNG } })).status, 400);
    assert.equal((await m.json('POST', '/api/import/preview', { content: take, pictures: { 'a.png': '***' } })).status, 400);
  } finally {
    m.stop();
  }
});

test('the confirmation writes the pictures to the sources, and a scene whose picture is missing is a 422 that creates nothing', async () => {
  const m = await startMock();
  try {
    const yaml = (await m.json('POST', '/api/import/preview', { content: take, pictures: { 'subject.png': PNG } })).body.yaml;
    const refused = await m.json('POST', '/api/import/confirm', { id: 'toma', yaml });
    assert.equal(refused.status, 422);
    assert.match(refused.body.error.message, /scene "s01": "subject\.png" is not in the project's sources/);
    assert.equal((await m.json('GET', '/api/projects/toma')).status, 404);
    assert.equal((await m.json('POST', '/api/import/confirm', { id: 'toma', yaml, pictures: { 'subject.png': '***' } })).status, 400);
    assert.equal((await m.json('POST', '/api/import/confirm', { id: 'toma', yaml, pictures: { 'subject.png': PNG } })).status, 201);
    assert.equal((await m.json('GET', '/api/projects/toma')).status, 200);
  } finally {
    m.stop();
  }
});

test('a dataset with no picture lines is imported as before, and the module keeps what it is given', () => {
  assert.deepEqual(pictureWarnings([{ id: 's01' }], {}), []);
  assert.deepEqual(picturesOf('never-written'), {});
});
