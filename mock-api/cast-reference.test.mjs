// The picture of a cast member drawn with the text and the model the person chose: `prompt` replaces the description and is kept, an absent one starts
// from the kept one and `""` forgets it; `model` is an image model that can draw from a text, an absent one is the best installed (the kept one is not reused),
// a model that cannot is refused without changing the member; a `PUT` of the person's own picture has no model and keeps the text.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startMock } from './testkit.mjs';

const S = '/api/projects/demo-musica/songs/track-1/0';
const TREATMENT = { logline: 'Two friends in the rain', look: { palette: 'blue, pink' }, arc: 'apart, then together', cast: [{ name: 'Ana', description: 'a girl in a blue dress', singer: true }, { name: 'Luis', description: 'a man in a dark shirt' }], approved: true };
const KONTEXT = 'image-edit-flux-kontext-q4';
const QWEN = 'image-edit-qwen-image-edit-q4';

let m;
const draw = (name, body) => m.json('POST', `${S}/chop/cast/${name}/reference`, body);
const member = async (name) => (await m.json('GET', `${S}/chop/direction`)).body.direction.treatment.cast.find((x) => x.name === name);
const prepare = async (mock) => {
  await mock.json('POST', `${S}/chop`, {});
  await mock.json('POST', `${S}/chop/treatment`, {});
  await mock.json('PUT', `${S}/chop/treatment`, TREATMENT);
};

before(async () => {
  m = await startMock({ args: ['--speed', '100'] });
  await prepare(m);
});
after(() => m.stop());

test('the options say which models can draw from a text, and the one that cannot is the one the mock invents', async () => {
  const models = (await m.json('GET', '/api/generation/options')).body.image_models;
  assert.equal(models.every((x) => typeof x.text_to_image === 'boolean'), true);
  assert.deepEqual(models.filter((x) => !x.text_to_image).map((x) => x.id), ['sd-1-5']);
});

test('a draw with a model and a text keeps both in the member', async () => {
  const r = await draw('Ana', { prompt: '  an octopus in a sailor hat ', model: KONTEXT });
  assert.equal(r.status, 200);
  assert.deepEqual(await member('Ana'), { name: 'Ana', description: 'a girl in a blue dress', singer: true, reference: 'cast-ana.png', reference_source: 'generated', reference_model: KONTEXT, reference_prompt: 'an octopus in a sailor hat' });
});

test('a draw that sends no text starts from the kept one, and an empty text forgets it', async () => {
  await draw('Ana', {});
  assert.equal((await member('Ana')).reference_prompt, 'an octopus in a sailor hat');
  await draw('Ana', { prompt: '' });
  assert.equal('reference_prompt' in (await member('Ana')), false);
});

test('without a model it is the best one installed, and it does not reuse the kept one', async () => {
  await draw('Luis', { model: KONTEXT });
  const r = await draw('Luis', {});
  assert.equal(r.status, 200);
  assert.equal((await member('Luis')).reference_model, KONTEXT);
  const options = (await m.json('GET', '/api/generation/options')).body.image_models;
  assert.equal((await member('Luis')).reference_model, options.find((x) => x.default && x.available).id);
});

test('a model that is unknown, not ready or cannot draw from a text is refused and the member keeps its picture, model and text', async () => {
  await draw('Ana', { prompt: 'a red fox', model: KONTEXT });
  const before = await member('Ana');
  for (const [model, words] of [['nope', 'is not an image model'], [QWEN, 'cannot draw now'], ['sd-1-5', 'cannot draw a picture from a text alone']]) {
    const r = await draw('Ana', { prompt: 'something else', model });
    assert.equal(r.status, 422);
    assert.equal(r.body.error.code, 'validation_failed');
    assert.match(r.body.error.message, new RegExp(words));
    assert.deepEqual(await member('Ana'), before);
  }
});

test('the body of before still draws, and an own picture has no model and keeps the text', async () => {
  assert.equal((await draw('Luis', {})).status, 200);
  await draw('Ana', { prompt: 'a red fox', model: KONTEXT });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  const r = await fetch(`${m.base}${S}/chop/cast/Ana/reference`, { method: 'PUT', headers: { 'content-type': 'image/png' }, body: png });
  assert.equal(r.status, 200);
  const own = await member('Ana');
  assert.equal(own.reference_source, 'own');
  assert.equal('reference_model' in own, false);
  assert.equal(own.reference_prompt, 'a red fox');
});

test('with MOCK_CAST_MODELS=none no model says it can draw from a text', async () => {
  const none = await startMock({ args: ['--speed', '100'], env: { MOCK_CAST_MODELS: 'none' } });
  try {
    const models = (await none.json('GET', '/api/generation/options')).body.image_models;
    assert.equal(models.some((x) => x.text_to_image), false);
  } finally {
    none.stop();
  }
});
