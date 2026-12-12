import type { FileRecipe } from '../../../core/api.models';
import { outputModeOf, suggestProject } from './project-suggestion';

const recipe = (over: Partial<FileRecipe> = {}): FileRecipe => ({ source: 'veritmo', kind: 'picture', models: [], differs: false, ...over });

describe('suggestProject', () => {
  it('uses the project the recipe came from', () => {
    expect(suggestProject(recipe({ recipe: { project: 'gato' } }), 'cat.png')).toBe('gato');
  });

  it('makes the name of the file plain when the recipe names no usable project', () => {
    expect(suggestProject(recipe(), 'Mi gato (1).png')).toBe('Mi-gato--1-');
    expect(suggestProject(recipe({ recipe: { project: '../x' } }), 'a b.mp4')).toBe('a-b');
  });

  it('never starts with a symbol and is never empty', () => {
    expect(suggestProject(recipe(), '__.png')).toBe('file');
    expect(suggestProject(recipe(), '---cat.png')).toBe('cat');
  });

  it('cuts a long name to the 64 characters the server takes', () => {
    expect(suggestProject(recipe(), `${'a'.repeat(100)}.png`).length).toBe(64);
  });
});

describe('outputModeOf', () => {
  it('is images for a picture and video for a clip or a video', () => {
    expect(outputModeOf(recipe())).toBe('images');
    expect(outputModeOf(recipe({ kind: 'clip' }))).toBe('video');
    expect(outputModeOf(recipe({ kind: 'video' }))).toBe('video');
  });
});
