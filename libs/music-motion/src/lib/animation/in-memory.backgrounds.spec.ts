import { AnimationFailure, addTrackItemUnderPiece, setTrackItemFields, type MakeClipStep, type PieceDetail, type Script } from '@lab/animation-core';
import { type Observable, firstValueFrom, lastValueFrom, toArray } from 'rxjs';

import { InMemoryAnimation, type InMemoryOptions } from './in-memory.adapter';
import { defaultChoices } from './validate';

const read = <T>(o: Observable<T>) => firstValueFrom(o);
const failure = async (o: Observable<unknown>) => (await firstValueFrom(o).catch((e) => e)) as AnimationFailure;

describe('InMemoryAnimation: the video backgrounds of a piece', () => {
  async function open(options: InMemoryOptions = {}) {
    const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, clipMs: 40, ...options });
    const song = (await read(port.songs()))[0];
    const made = await read(port.create(song, defaultChoices()));
    return { port, id: made.id, piece: made };
  }
  /** Keeps the clip `a.mp4` and returns the script of the piece with an item (`v1`) of that clip under its first piece. */
  const withClip = async (port: InMemoryAnimation, piece: PieceDetail, name = 'a.mp4'): Promise<Script> => {
    await read(port.uploadPieceBackground!(piece.id, name, new Blob(['video'])));
    const song = piece.script.pieces.at(-1)!.end;
    return addTrackItemUnderPiece(piece.script, 0, name, song)!.script;
  };

  it('keeps, lists and removes videos, and says no to a name that is taken or not accepted', async () => {
    const { port, id } = await open();
    expect(await read(port.pieceBackgrounds!(id))).toEqual([]);
    expect(await read(port.uploadPieceBackground!(id, 'a.mp4', new Blob(['video'])))).toMatchObject({ name: 'a.mp4', seconds: 4 });
    expect((await read(port.pieceBackgrounds!(id))).map((c) => [c.name, c.source, c.usedBy])).toEqual([['a.mp4', 'upload', []]]);
    expect((await failure(port.uploadPieceBackground!(id, 'a.mp4', new Blob(['x'])))).kind).toBe('busy');
    expect((await failure(port.uploadPieceBackground!(id, 'a.gif', new Blob(['x'])))).kind).toBe('refused');
    await read(port.deletePieceBackground!(id, 'a.mp4'));
    expect((await failure(port.deletePieceBackground!(id, 'a.mp4'))).kind).toBe('missing');
  });

  it('keeps nothing where the server does not list video-track, and for a piece that is not there', async () => {
    const { port, id } = await open({ features: ['animate'] });
    expect((await failure(port.pieceBackgrounds!(id))).kind).toBe('unavailable');
    const full = await open();
    expect((await failure(full.port.pieceBackgrounds!('nope'))).kind).toBe('missing');
  });

  it('says which pieces of the saved script play a video, and will not delete one they play, naming the piece', async () => {
    const { port, id, piece } = await open();
    const script = await withClip(port, piece);
    await read(port.saveScript(id, script));
    expect((await read(port.pieceBackgrounds!(id)))[0].usedBy).toEqual([script.pieces[0].id]);
    const refused = await failure(port.deletePieceBackground!(id, 'a.mp4'));
    expect(refused.kind).toBe('busy');
    expect(refused.reason).toContain(script.pieces[0].id);
    const { video: _gone, ...bare } = script;
    await read(port.saveScript(id, bare));
    await read(port.deletePieceBackground!(id, 'a.mp4'));
    expect(await read(port.pieceBackgrounds!(id))).toEqual([]);
  });

  it('refuses a track whose clip the piece does not keep, whose part would hide it or whose values are out of range', async () => {
    const { port, id, piece } = await open();
    const catalog = await read(port.catalog());
    expect(catalog.features).toContain('video-track');
    const script = await withClip(port, piece);
    expect((await failure(port.saveScript(id, setTrackItemFields(script, 'v1', { clip: 'missing.mp4' })))).reason).toContain('does not keep the clip "missing.mp4"');
    expect((await failure(port.saveScript(id, setTrackItemFields(script, 'v1', { clip_speed: 9 })))).reason).toContain('clip_speed');
    expect((await failure(port.saveScript(id, setTrackItemFields(script, 'v1', { clip_start: 6 })))).reason).toContain('past the end');
    const outside = setTrackItemFields(script, 'v1', { end: 9999 });
    expect((await failure(port.saveScript(id, outside))).reason).toContain('it ends after the song does');
    const hiding = { ...script, pieces: script.pieces.map((p, n) => (n === 0 ? { ...p, part: 'wire-sphere', params: {} } : p)) };
    const why = await failure(port.saveScript(id, hiding));
    expect(why.kind).toBe('refused');
    expect(why.reason).toContain(`${script.pieces[0].id}: the part "wire-sphere" (the main part) is not marked over_video`);
    const saved = await read(port.saveScript(id, setTrackItemFields(script, 'v1', { clip_start: 1, clip_speed: 2, scrim: 0.5 })));
    expect(saved.script.video?.[0]).toMatchObject({ id: 'v1', clip: 'a.mp4', clip_start: 1, clip_speed: 2, scrim: 0.5 });
  });

  it('turns the `background` of a piece into the item bg-<piece id> when the script is saved, and never returns it', async () => {
    const { port, id, piece } = await open();
    await read(port.uploadPieceBackground!(id, 'a.mp4', new Blob(['video'])));
    const first = piece.script.pieces[0];
    const shorthand = { ...piece.script, pieces: piece.script.pieces.map((p, n) => (n === 0 ? { ...p, background: { clip: 'a.mp4', scrim: 0.5 } } : p)) } as unknown as Script;
    const saved = await read(port.saveScript(id, shorthand));
    expect(saved.script.video).toEqual([{ id: `bg-${first.id}`, clip: 'a.mp4', start: first.start, end: first.end, scrim: 0.5 }]);
    expect(JSON.stringify(saved.script.pieces)).not.toContain('"background"');
  });

  it('refuses a track on a server without the feature', async () => {
    const { port, id, piece } = await open({ features: ['animate'] });
    const why = await failure(port.saveScript(id, { ...piece.script, video: [{ id: 'v1', clip: 'a.mp4', start: 0, end: 1 }] }));
    expect(why.kind).toBe('refused');
    expect(why.reason).toContain('"video" is not something the scripts of this server have');
  });

  it('says over_video in the catalog only where the server has the feature', async () => {
    const full = (await read((await open()).port.catalog())).parts;
    expect(full.filter((p) => p.overVideo).map((p) => p.name)).toEqual(expect.arrayContaining(['blank', 'toggle']));
    expect(full.find((p) => p.name === 'wire-sphere')?.overVideo).toBe(false);
    const older = (await read((await open({ features: ['animate'] })).port.catalog())).parts;
    expect(older.every((p) => p.overVideo === undefined)).toBe(true);
  });

  describe('cut and join', () => {
    const saved = async () => {
      const o = await open();
      const script = setTrackItemFields(await withClip(o.port, o.piece), 'v1', { start: 0, end: 4 });
      await read(o.port.saveScript(o.id, script));
      return o;
    };

    it('cuts an item in two where the song is, the second taking up the clip where the first stops', async () => {
      const { port, id } = await saved();
      const script = await read(port.splitVideoItem!(id, 'v1', 1));
      expect(script.video).toEqual([
        { id: 'v1-a', clip: 'a.mp4', start: 0, end: 1, clip_end: 1 },
        { id: 'v1-b', clip: 'a.mp4', start: 1, end: 4, clip_start: 1 },
      ]);
      expect((await read(port.piece(id))).script.video?.map((i) => i.id)).toEqual(['v1-a', 'v1-b']);
    });

    it('takes the ids it is given and refuses a cut outside the item, an unknown item and ids that are taken', async () => {
      const { port, id } = await saved();
      expect((await failure(port.splitVideoItem!(id, 'v1', 4))).kind).toBe('refused');
      expect((await failure(port.splitVideoItem!(id, 'nope', 1))).kind).toBe('missing');
      expect((await failure(port.splitVideoItem!(id, 'v1', 1, ['x', 'x']))).kind).toBe('refused');
      expect((await read(port.splitVideoItem!(id, 'v1', 1, ['left', 'right']))).video?.map((i) => i.id)).toEqual(['left', 'right']);
    });

    it('joins what was cut, and refuses two items that do not touch or do not continue the clip', async () => {
      const { port, id } = await saved();
      await read(port.splitVideoItem!(id, 'v1', 1));
      const joined = await read(port.joinVideoItems!(id, 'v1-a', 'v1-b'));
      expect(joined.video).toEqual([{ id: 'v1-a', clip: 'a.mp4', start: 0, end: 4 }]);
      const again = await saved();
      await read(again.port.splitVideoItem!(again.id, 'v1', 1));
      expect((await failure(again.port.joinVideoItems!(again.id, 'v1-b', 'v1-a'))).kind).toBe('refused');
      expect((await failure(again.port.joinVideoItems!(again.id, 'v1-a', 'nope'))).kind).toBe('missing');
    });

    it('says unavailable where the server has no track', async () => {
      const { port, id } = await open({ features: ['animate'] });
      expect((await failure(port.splitVideoItem!(id, 'v1', 1))).kind).toBe('unavailable');
      expect((await failure(port.joinVideoItems!(id, 'a', 'b'))).kind).toBe('unavailable');
    });
  });

  it('makes a clip: progress, the copy into the piece and its name; the piece then keeps it', async () => {
    const { port, id } = await open();
    const steps = await lastValueFrom(port.makePieceClip!(id, { piece: 'p1', prompt: 'a quiet town', option: 'wan-low', seconds: 6.5, aspectRatio: '16:9' }).pipe(toArray()));
    expect(steps[0]).toMatchObject({ state: 'queued', progress: 0 });
    expect(steps.some((s) => s.state === 'running')).toBe(true);
    const last = steps.at(-1) as Extract<MakeClipStep, { state: 'done' }>;
    expect(steps.at(-2)?.state).toBe('copying');
    expect(last.state).toBe('done');
    expect(last.clip).toMatchObject({ seconds: 6.5, width: 1280, height: 720 });
    expect((await read(port.pieceBackgrounds!(id))).map((c) => [c.name, c.source])).toEqual([[last.clip.name, `generation:${last.generation}`]]);
  });

  it('refuses what the generation API refuses: an unknown option, one that cannot run, a duration out of range, an empty prompt', async () => {
    const { port, id } = await open();
    const ask = (extra: Record<string, unknown>) => failure(port.makePieceClip!(id, { piece: 'p1', prompt: 'x', option: 'wan-low', seconds: 5, aspectRatio: '16:9', ...extra }));
    expect((await ask({ option: 'nope' })).kind).toBe('refused');
    expect((await ask({ option: 'ltx' })).kind).toBe('unavailable');
    expect((await ask({ seconds: 40 })).reason).toContain('between 2 and 10');
    expect((await ask({ prompt: '  ' })).kind).toBe('refused');
    expect((await read(port.clipOptions!())).filter((o) => o.available).map((o) => o.id)).toEqual(['wan-low']);
  });

  it('a generation that fails says why and keeps nothing', async () => {
    const { port, id } = await open();
    const failed = await failure(port.makePieceClip!(id, { piece: 'p1', prompt: 'a town [fail]', option: 'wan-low', seconds: 5, aspectRatio: '16:9' }).pipe(toArray()));
    expect([failed.kind, failed.reason]).toEqual(['other', 'the model ran out of memory']);
    expect(await read(port.pieceBackgrounds!(id))).toEqual([]);
  });

  it('copies only a generation that is done, that has a video and is there', async () => {
    const { port, id } = await open();
    expect((await failure(port.addPieceBackground!(id, 'nonsense'))).kind).toBe('refused');
    expect((await failure(port.addPieceBackground!(id, 'generation:nope'))).kind).toBe('missing');
  });

  it('a video for adults makes the piece one, and is refused where adult content is not kept', async () => {
    const { port, id } = await open();
    const refused = await failure(port.uploadPieceBackground!(id, 'a.mp4', new Blob(['v']), { adult: true }));
    expect([refused.kind, refused.code]).toEqual(['refused', 'content_not_allowed']);
    expect((await failure(port.makePieceClip!(id, { piece: 'p1', prompt: 'x', option: 'wan-low', seconds: 5, aspectRatio: '16:9', adult: true }))).code).toBe('content_not_allowed');
    expect(await read(port.pieceBackgrounds!(id))).toEqual([]);
    const open2 = await open({ adult: 'kept' });
    await read(open2.port.uploadPieceBackground!(open2.id, 'a.mp4', new Blob(['v']), { adult: true }));
    expect((await read(open2.port.piece(open2.id))).adult).toBe(true);
    expect((await read(open2.port.pieces())).find((p) => p.id === open2.id)?.adult).toBe(true);
  });
});
