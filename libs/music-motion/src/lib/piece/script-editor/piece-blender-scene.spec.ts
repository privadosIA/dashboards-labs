import { AnimationFailure, type AnimationPort } from '@lab/animation-core';
import { SceneFailed } from '@lab/blender-scene-kit';
import { type Observable, firstValueFrom, of, throwError } from 'rxjs';

import { PieceBlenderScene } from './piece-blender-scene';

const DESCRIPTION = { version: 1 };
const context = { scope: 'p2', seconds: 10, aspectRatio: '16:9' };
const t = { sceneNotSaved: 'Save the script first.' };

function setup(over: Partial<Pick<AnimationPort, 'writeScenePiece' | 'sceneFrame'>> = {}) {
  const writes: unknown[] = [];
  const frames: unknown[] = [];
  const animation: Pick<AnimationPort, 'writeScenePiece' | 'sceneFrame'> = {
    writeScenePiece: (id, piece, input) => (writes.push([id, piece, input]), of({ description: DESCRIPTION, provider: 'ollama', model: 'gemma', attempts: 1 })),
    sceneFrame: (id, piece, input) => (frames.push([id, piece, input]), of(new Blob(['png'], { type: 'image/png' }))),
    ...over,
  };
  return { port: new PieceBlenderScene(animation, () => 'pc1', t), writes, frames };
}

describe('PieceBlenderScene', () => {
  it('reads nothing: the description is in the script the editor holds', async () => {
    expect(await firstValueFrom(setup().port.load())).toBeNull();
  });

  it('writes through the piece of the script, with the description to change when there is one', async () => {
    const { port, writes } = setup();
    await firstValueFrom(port.write(context, 'a title', null));
    await firstValueFrom(port.write(context, 'further away', DESCRIPTION));
    expect(writes).toEqual([['pc1', 'p2', { idea: 'a title' }], ['pc1', 'p2', { idea: 'further away', description: DESCRIPTION }]]);
  });

  it('keeping a description only accepts it: the script is what is saved', async () => {
    expect(await firstValueFrom(setup().port.save(context, DESCRIPTION))).toEqual({ description: DESCRIPTION });
  });

  it('draws the description it is given at a second of the piece', async () => {
    const { port, frames } = setup();
    expect((await firstValueFrom(port.preview(context, DESCRIPTION, 2))).type).toBe('image/png');
    expect(frames).toEqual([['pc1', 'p2', { description: DESCRIPTION, t: 2 }]]);
  });

  it('tells each failure as the block reads it: a refused write is a 422 and a refused frame a 400, the rest by kind', async () => {
    const fail = (kind: 'refused' | 'busy' | 'unavailable' | 'missing' | 'other') => setup({ writeScenePiece: () => throwError(() => new AnimationFailure(kind, `said ${kind}`)), sceneFrame: () => throwError(() => new AnimationFailure(kind, `said ${kind}`)) }).port;
    const status = async (port: PieceBlenderScene, call: 'write' | 'preview') => {
      const run: Observable<unknown> = call === 'write' ? port.write(context, 'x', null) : port.preview(context, DESCRIPTION, 1);
      const e = (await firstValueFrom(run).catch((x) => x)) as SceneFailed;
      return [e.status, e.said];
    };
    expect(await status(fail('refused'), 'write')).toEqual([422, 'said refused']);
    expect(await status(fail('refused'), 'preview')).toEqual([400, 'said refused']);
    expect(await status(fail('busy'), 'write')).toEqual([409, 'said busy']);
    expect(await status(fail('unavailable'), 'preview')).toEqual([503, 'said unavailable']);
    expect(await status(fail('missing'), 'write')).toEqual([400, 'Save the script first.']);
    expect(await status(fail('other'), 'write')).toEqual([0, 'said other']);
  });

  it('is unavailable for a server that has no such operations', async () => {
    const port = new PieceBlenderScene({}, () => 'pc1', t);
    const e = (await firstValueFrom(port.write(context, 'x', null)).catch((x) => x)) as SceneFailed;
    expect(e.status).toBe(503);
  });
});
