import { continuityOf, modelName, summarise } from './summarise';

describe('summarise', () => {
  it('counts the scenes by how they are made', () => {
    const scenes = [{}, {}, { dependsOn: 'a' }, { retouch: 'cast-luna.png' }, { retouch: 'cast-luna.png', dependsOn: 'b' }];
    expect(summarise(scenes, 4)).toEqual({ total: 5, own: 2, continuing: 2, redrawn: 1, animated: 4 });
  });

  it('says nothing of a project with no scenes', () => {
    expect(summarise([])).toEqual({ total: 0, own: 0, continuing: 0, redrawn: 0, animated: 0 });
  });
});

describe('continuityOf', () => {
  it('is exact when the Project step made this very project in this session', () => {
    expect(continuityOf([{ retouch: 'x' }], { id: 'clip', choices: { continuity: 'continuous' } }, 'clip')).toEqual({ exact: true, continuity: 'continuous' });
  });

  it('is read from the scenes when the project was not made in this session, or made another one', () => {
    expect(continuityOf([{ endFrom: 'b' }, { retouch: 'x' }], { id: 'other', choices: { continuity: 'look' } }, 'clip')).toEqual({ exact: false, read: 'keyframes' });
    expect(continuityOf([{ retouch: 'x' }], null, 'clip')).toEqual({ exact: false, read: 'cast-pictures' });
    expect(continuityOf([{}, {}], null, 'clip')).toEqual({ exact: false, read: 'look' });
  });

  it('is read from the scenes when the made project kept no continuity', () => {
    expect(continuityOf([{}], { id: 'clip', choices: {} }, 'clip')).toEqual({ exact: false, read: 'look' });
  });
});

describe('modelName', () => {
  it('drops the folder and the extension', () => {
    expect(modelName('models/intorealismKrea2_v40.safetensors')).toBe('intorealismKrea2_v40');
    expect(modelName('models/ideogram_4.6-Q4_K_M.gguf')).toBe('ideogram_4.6-Q4_K_M');
    expect(modelName('ltx-2.3')).toBe('ltx-2.3');
  });
});
