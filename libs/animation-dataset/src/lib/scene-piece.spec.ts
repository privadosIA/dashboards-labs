import type { Script } from '@lab/animation-core';

import { partsUsed } from './dataset-export';

describe('a script with a 3D piece in the dataset', () => {
  const script: Script = { version: 1, pieces: [{ id: 'a', start: 0, end: 10, part: 'toggle', with: [{ part: 'glass-card' }] }, { id: 'b', start: 10, end: 20, blender: { description: { version: 1 } } }] };

  it('uses the parts of the other pieces and none for the 3D one', () => {
    expect(partsUsed(script)).toEqual(['toggle', 'glass-card']);
  });
});
