import { AnimationFailure, type PieceModelFile } from '@lab/animation-core';
import { type Observable, firstValueFrom } from 'rxjs';

import { InMemoryAnimation } from './in-memory.adapter';
import { defaultChoices } from './validate';

const read = <T>(o: Observable<T>) => firstValueFrom(o);
const failure = async (o: Observable<unknown>) => (await firstValueFrom(o).catch((e) => e)) as AnimationFailure;

describe('InMemoryAnimation: the models of a piece', () => {
  async function open(features?: string[]) {
    const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, ...(features ? { features } : {}) });
    const song = (await read(port.songs()))[0];
    const made = await read(port.create(song, defaultChoices()));
    return { port, id: made.id };
  }

  it('keeps, lists and removes files, and says no to a name that is taken or not accepted', async () => {
    const { port, id } = await open();
    expect(await read(port.pieceModels!(id))).toEqual([]);
    await read(port.uploadPieceModel!(id, 'hero.glb', new Blob(['glTF'])));
    await read(port.uploadPieceModel!(id, 'skin.png', new Blob(['png'])));
    const listed = (await read(port.pieceModels!(id))) as PieceModelFile[];
    expect(listed.map((f) => [f.name, f.kind])).toEqual([['hero.glb', 'model'], ['skin.png', 'picture']]);
    expect((await failure(port.uploadPieceModel!(id, 'hero.glb', new Blob(['x'])))).kind).toBe('busy');
    expect((await failure(port.uploadPieceModel!(id, 'model.fbx', new Blob(['x'])))).kind).toBe('refused');
    await read(port.deletePieceModel!(id, 'skin.png'));
    expect((await failure(port.deletePieceModel!(id, 'skin.png'))).kind).toBe('missing');
  });

  it('copies a model of the library with its picture, and a second copy of it wrote nothing new', async () => {
    const { port, id } = await open();
    expect(await read(port.addPieceModel!(id, 'kenney-food-kit/pizza'))).toEqual({ name: 'pizza.glb', pictures: ['kenney-food-kit--colormap.png'] });
    await read(port.addPieceModel!(id, 'kenney-food-kit/pizza'));
    expect((await read(port.pieceModels!(id))).length).toBe(2);
    expect((await failure(port.addPieceModel!(id, 'kenney-food-kit/burger', 'pizza.glb'))).kind).toBe('busy');
    expect((await failure(port.addPieceModel!(id, 'nonsense'))).kind).toBe('refused');
  });

  it('keeps nothing where the server does not list blender-models, and for a piece that is not there', async () => {
    const { port, id } = await open(['animate']);
    expect((await failure(port.pieceModels!(id))).kind).toBe('unavailable');
    const full = await open();
    expect((await failure(full.port.pieceModels!('nope'))).kind).toBe('missing');
  });
});
