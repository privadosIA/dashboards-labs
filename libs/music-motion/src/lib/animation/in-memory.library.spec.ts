import { firstValueFrom, type Observable } from 'rxjs';

import { AnimationFailure, MAX_TITLE, type LibraryItemInput } from '@lab/animation-core';
import { InMemoryAnimation } from './in-memory.adapter';
import { defaultChoices } from './validate';

function setup(options: ConstructorParameters<typeof InMemoryAnimation>[0] = {}) {
  let now = 1_000_000;
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, analyseMs: 100, writeMs: 200, now: () => now, ...options });
  return { port, tick: (ms: number) => (now += ms) };
}

const first = <T>(o: Observable<T>) => firstValueFrom(o);
const failure = async (o: Observable<unknown>): Promise<AnimationFailure> => {
  try {
    await first(o);
  } catch (e) {
    expect(e).toBeInstanceOf(AnimationFailure);
    return e as AnimationFailure;
  }
  throw new Error('it did not fail');
};

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
const fox = (extra: Record<string, unknown> = {}, files: Record<string, string> = { 'idle.svg': SVG }): LibraryItemInput => ({
  manifest: { version: 1, name: 'fox', description: 'A fox', width: 400, height: 600, anchor: { x: 0.5, y: 1 }, default_pose: 'idle', default_expression: 'happy', expressions: ['happy'], poses: { idle: 'idle.svg' }, ...extra },
  files,
});
const dusk = (files: Record<string, string> = { 'dusk.svg': SVG }): LibraryItemInput => ({ manifest: { version: 1, name: 'dusk', description: 'A dusk', file: 'dusk.svg' }, files });

describe('InMemoryAnimation: the library of characters and backgrounds', () => {
  it('starts with what comes with the program, marked builtin, and nothing of the person\'s', async () => {
    const { port } = setup();
    const characters = await first(port.libraryItems('character'));
    expect(characters.length).toBeGreaterThan(0);
    expect(characters.every((c) => c.source === 'builtin')).toBe(true);
    expect((await first(port.libraryItems('background'))).every((b) => b.source === 'builtin')).toBe(true);
  });

  it('adds an item, lists it as the person\'s and reads it back with its drawings', async () => {
    const { port } = setup();
    const added = await first(port.addLibraryItem('character', fox()));
    expect(added).toMatchObject({ name: 'fox', source: 'user', width: 400, height: 600, anchor: { x: 0.5, y: 1 }, defaultPose: 'idle', drawings: { idle: SVG } });
    const listed = await first(port.libraryItems('character'));
    expect(listed.find((c) => c.name === 'fox')).toMatchObject({ source: 'user', poses: ['idle'], expressions: ['happy'], description: 'A fox' });
    expect((await first(port.libraryItem('character', 'fox'))).drawings).toEqual({ idle: SVG });
    expect((await first(port.addLibraryItem('background', dusk()))).drawings).toEqual({ background: SVG });
  });

  it('reads one that comes with the program, with a drawing for each pose', async () => {
    const { port } = setup();
    const first_ = (await first(port.libraryItems('character')))[0];
    const detail = await first(port.libraryItem('character', first_.name));
    expect(detail.source).toBe('builtin');
    expect(Object.keys(detail.drawings)).toEqual([...first_.poses]);
  });

  it('puts the item in the catalog the Stage editor reads, and takes it out again', async () => {
    const { port } = setup();
    await first(port.addLibraryItem('character', fox()));
    await first(port.addLibraryItem('background', dusk()));
    let catalog = await first(port.catalog());
    expect(catalog.characters.map((c) => c.name)).toContain('fox');
    expect(catalog.backgrounds.map((b) => b.name)).toContain('dusk');
    await first(port.removeLibraryItem('character', 'fox'));
    catalog = await first(port.catalog());
    expect(catalog.characters.map((c) => c.name)).not.toContain('fox');
  });

  it('replaces an item of the person\'s and keeps the name', async () => {
    const { port } = setup();
    await first(port.addLibraryItem('character', fox()));
    const changed = await first(port.replaceLibraryItem('character', 'fox', fox({ description: 'A red fox' })));
    expect(changed.description).toBe('A red fox');
    expect((await first(port.libraryItems('character'))).filter((c) => c.name === 'fox')).toHaveLength(1);
  });

  it('keeps what the person added when it is made again over the same storage', async () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    await first(setup({ storage }).port.addLibraryItem('character', fox()));
    const again = setup({ storage }).port;
    expect((await first(again.libraryItems('character'))).map((c) => c.name)).toContain('fox');
    expect((await first(again.catalog())).characters.map((c) => c.name)).toContain('fox');
  });

  describe('refuses, with the problems one to a line and nothing changed', () => {
    it.each([
      ['a script in a drawing', { 'idle.svg': '<svg><script>alert(1)</script></svg>' }, 'idle.svg: it has a script'],
      ['a foreignObject', { 'idle.svg': '<svg><foreignObject/></svg>' }, 'idle.svg: it has a foreignObject'],
      ['an event handler', { 'idle.svg': '<svg onload="x()"></svg>' }, 'idle.svg: it has an event handler'],
      ['something loaded from outside', { 'idle.svg': '<svg><image href="https://x.test/a.png"/></svg>' }, 'idle.svg: it loads something from outside'],
      ['a text that is not an SVG', { 'idle.svg': 'hello' }, 'idle.svg: not an SVG drawing'],
      ['a file the manifest does not name', { 'idle.svg': SVG, 'other.svg': SVG }, 'other.svg: sent but not named by the manifest'],
      ['a file the manifest names and is not sent', {}, 'idle.svg: named by the manifest but not sent'],
    ])('%s', async (_name, files, line) => {
      const { port } = setup();
      const failed = await failure(port.addLibraryItem('character', fox({}, files)));
      expect(failed.kind).toBe('refused');
      expect(failed.reason.split('\n')).toContain(line);
      expect((await first(port.libraryItems('character'))).some((c) => c.name === 'fox')).toBe(false);
    });

    it('a name that is not valid, and all the manifest problems together', async () => {
      const { port } = setup();
      const failed = await failure(port.addLibraryItem('character', { manifest: { name: 'Bad Name', poses: {} }, files: {} }));
      expect(failed.kind).toBe('refused');
      expect(failed.reason.split('\n').length).toBeGreaterThan(2);
      expect(failed.reason).toContain('lowercase letters, digits and hyphens');
    });

    it('a replace that renames the item', async () => {
      const { port } = setup();
      await first(port.addLibraryItem('character', fox()));
      const failed = await failure(port.replaceLibraryItem('character', 'fox', fox({ name: 'wolf' })));
      expect(failed).toMatchObject({ kind: 'refused', reason: 'manifest: the name must be "fox"' });
    });
  });

  it('says a name the library already has is busy, the program\'s and the person\'s alike', async () => {
    const { port } = setup();
    await first(port.addLibraryItem('character', fox()));
    expect((await failure(port.addLibraryItem('character', fox()))).kind).toBe('busy');
    const builtin = (await first(port.libraryItems('character')))[0].name;
    expect((await failure(port.addLibraryItem('character', fox({ name: builtin })))).kind).toBe('busy');
  });

  it('refuses to change or delete what comes with the program (a 403 of the server, here a refusal), and says a missing one is missing', async () => {
    const { port } = setup();
    const builtin = (await first(port.libraryItems('character')))[0].name;
    expect(await failure(port.replaceLibraryItem('character', builtin, fox({ name: builtin })))).toMatchObject({ kind: 'refused', reason: expect.stringContaining('comes with the program') });
    expect(await failure(port.removeLibraryItem('character', builtin))).toMatchObject({ kind: 'refused', reason: expect.stringContaining('comes with the program') });
    expect((await failure(port.libraryItem('character', 'ghost'))).kind).toBe('missing');
    expect((await failure(port.replaceLibraryItem('character', 'ghost', fox({ name: 'ghost' })))).kind).toBe('missing');
    expect((await failure(port.removeLibraryItem('background', 'ghost'))).kind).toBe('missing');
  });
});

describe('InMemoryAnimation: a part kept at once', () => {
  const text = (name = 'bars', extra: Record<string, unknown> = {}) => ({ manifest: JSON.stringify({ name, description: 'Bars', params: [], ...extra }), fragment: '<div class="bars"></div>' });

  it('is in the catalog as a part of the user\'s with no draft, and its text can be read', async () => {
    const { port } = setup();
    const part = await first(port.createPart(text()));
    expect(part).toMatchObject({ name: 'bars', source: 'user' });
    expect((await first(port.catalog())).parts.filter((p) => p.name === 'bars')).toHaveLength(1);
    expect(await first(port.drafts())).toEqual([]);
    expect(await first(port.partText('bars'))).toMatchObject({ name: 'bars', fragment: '<div class="bars"></div>' });
  });

  it('is busy for a name the catalog has, and refused with the problems of a text that does not pass', async () => {
    const { port } = setup();
    await first(port.createPart(text()));
    expect((await failure(port.createPart(text()))).kind).toBe('busy');
    const bad = await failure(port.createPart({ manifest: '{"name":"x"}', fragment: '<div style="transition: all 1s"></div>' }));
    expect(bad.kind).toBe('refused');
    expect(bad.reason).toContain('CSS transitions');
    expect((await first(port.catalog())).parts.some((p) => p.name === 'x')).toBe(false);
  });

  it('says it draws example text of its own when a text parameter has a default, or the manifest says so', async () => {
    const { port } = setup();
    const withText = await first(port.createPart(text('titled', { params: [{ name: 'title', type: 'string', default: 'Hello' }] })));
    expect(withText.fixedCopy).toBe(true);
    expect((await first(port.createPart(text('plain')))).fixedCopy).toBeUndefined();
    expect((await first(port.createPart(text('silent', { fixed_copy: false, params: [{ name: 'title', type: 'string', default: 'Hello' }] })))).fixedCopy).toBeUndefined();
    expect((await first(port.createPart(text('declared', { fixed_copy: true })))).fixedCopy).toBe(true);
  });
});

describe('InMemoryAnimation: a learning deleted', () => {
  const readyRef = async () => {
    const env = setup();
    const added = await first(env.port.addReference({ url: 'https://www.youtube.com/watch?v=abc' }));
    env.tick(150);
    return { ...env, added };
  };

  it('is refused while it runs, and goes away once it is ready, leaving the style and the drafts it made', async () => {
    const { port, tick, added } = await readyRef();
    const started = await first(port.learn(added.id));
    expect((await failure(port.removeLearning(started.id))).kind).toBe('busy');
    tick(250);
    const done = await first(port.learning(started.id));
    expect(done.state).toBe('ready');
    const drafts = (await first(port.drafts())).length;
    const styles = (await first(port.presets())).length;
    expect(drafts + styles).toBeGreaterThan(0);
    await first(port.removeLearning(started.id));
    expect((await failure(port.learning(started.id))).kind).toBe('missing');
    expect(await first(port.learnings(added.id))).toEqual([]);
    expect((await first(port.drafts())).length).toBe(drafts);
    expect((await first(port.presets())).length).toBe(styles);
  });

  it('says a learning that does not exist is missing', async () => {
    expect((await failure(setup().port.removeLearning('nope'))).kind).toBe('missing');
  });
});

describe('InMemoryAnimation: the details of a piece', () => {
  const made = async () => {
    const env = setup();
    const song = (await first(env.port.songs()))[0];
    return { ...env, piece: await first(env.port.create(song, defaultChoices())) };
  };

  it('changes only the fields given, and the list shows the new title', async () => {
    const { port, piece } = await made();
    const edited = await first(port.editPiece(piece.id, { title: '  A better title ', world: 'a city at dusk' }));
    expect(edited).toMatchObject({ title: 'A better title', world: 'a city at dusk', style: piece.style });
    expect((await first(port.pieces())).find((p) => p.id === piece.id)?.title).toBe('A better title');
    expect(await first(port.piece(piece.id))).toMatchObject({ title: 'A better title', world: 'a city at dusk' });
    const next = await first(port.editPiece(piece.id, { hook: 'a clock' }));
    expect(next).toMatchObject({ title: 'A better title', world: 'a city at dusk', hook: 'a clock' });
  });

  it('clears a field with null or an empty text', async () => {
    const { port, piece } = await made();
    await first(port.editPiece(piece.id, { prompt: 'warm', world: 'a city', hook: 'a clock', device: 'a number lands' }));
    const cleared = await first(port.editPiece(piece.id, { prompt: null, world: '', hook: null, device: '' }));
    for (const key of ['prompt', 'world', 'hook', 'device']) expect(cleared).not.toHaveProperty(key);
  });

  it.each([
    ['an empty title', { title: '  ' }, 'title'],
    ['a title that is too long', { title: 'x'.repeat(MAX_TITLE + 1) }, 'title'],
    ['a client that is not a name', { client: 'My Client' }, 'client'],
    ['a prompt that is too long', { prompt: 'x'.repeat(2001) }, 'prompt'],
    ['a world of two lines', { world: 'a\nb' }, 'world'],
    ['a hook that is too long', { hook: 'x'.repeat(301) }, 'hook'],
    ['a device that is not one of the seven', { device: 'a dragon' }, 'device'],
  ])('refuses %s, naming the field, and changes nothing', async (_name, patch, field) => {
    const { port, piece } = await made();
    const failed = await failure(port.editPiece(piece.id, patch));
    expect(failed.kind).toBe('refused');
    expect(failed.reason).toContain(field);
    expect(await first(port.piece(piece.id))).toMatchObject({ title: piece.title });
  });

  it('refuses an empty patch, a piece that is gone, and a piece whose proposal is being written', async () => {
    const { port, piece } = await made();
    expect((await failure(port.editPiece(piece.id, {}))).kind).toBe('refused');
    expect((await failure(port.editPiece('nope', { title: 'x' }))).kind).toBe('missing');
    await first(port.proposeAll(piece.id, {}));
    expect((await failure(port.editPiece(piece.id, { title: 'x' }))).kind).toBe('busy');
  });
});

describe('InMemoryAnimation: the new notes', () => {
  it('lists the pieces of a fallback script that use a part of the fixed rule, and none once they have a scene of their own', async () => {
    const { port } = setup();
    const song = (await first(port.songs()))[0];
    const piece = await first(port.create(song, defaultChoices()));
    expect(piece.fallbackPieces).toEqual(piece.script.pieces.map((p) => p.id));
    const edited = await first(port.saveScript(piece.id, { ...piece.script }));
    expect(edited.scriptSource).toBe('user');
    expect(edited).not.toHaveProperty('fallbackPieces');
  });

  it('gives a scene draft the repairs the program made, on the odd script pieces only', async () => {
    const { port, tick } = setup();
    const song = (await first(port.songs()))[0];
    const piece = await first(port.create(song, defaultChoices()));
    const ids = piece.script.pieces.map((p) => p.id);
    const odd = ids.find((id) => Number(/\d+$/.exec(id)?.[0] ?? 0) % 2 === 1);
    const even = ids.find((id) => Number(/\d+$/.exec(id)?.[0] ?? 0) % 2 === 0);
    if (!odd || !even) throw new Error('the fixture script needs an odd and an even piece');
    const a = await first(port.askDraft({ request: '', scene: { piece: piece.id, scriptPiece: odd } }));
    const b = await first(port.askDraft({ request: '', scene: { piece: piece.id, scriptPiece: even } }));
    tick(300);
    expect((await first(port.draft(a.id))).repairs).toEqual(expect.arrayContaining([{ kind: 'colour', count: 2 }]));
    expect(await first(port.draft(b.id))).not.toHaveProperty('repairs');
  });
});
