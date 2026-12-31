import { isEditorAddress, usesFullWidth } from './editor-width';

describe('editor addresses', () => {
  it('knows the editor of a project', () => {
    expect(isEditorAddress('/projects/p1/editor')).toBe(true);
    expect(isEditorAddress('/projects/p1/editor?scene=2')).toBe(true);
  });


  it('does not take the lists and the other screens for editors', () => {
    for (const url of ['/projects', '/projects/p1/review', '/library']) {
      expect(isEditorAddress(url)).toBe(false);
      expect(usesFullWidth(url)).toBe(false);
    }
    expect(usesFullWidth('/projects/p1/editor')).toBe(true);
  });
});
