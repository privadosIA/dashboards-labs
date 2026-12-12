import { carriesRecipe, stripUrl } from './strip-url';

describe('stripUrl', () => {
  it('starts the query when there is none', () => {
    expect(stripUrl('/api/projects/p/artifacts/out/a.png')).toBe('/api/projects/p/artifacts/out/a.png?strip=true');
  });

  it('follows the ticket the address already carries', () => {
    expect(stripUrl('/api/projects/p/artifacts/out/a.mp4?ticket=abc')).toBe('/api/projects/p/artifacts/out/a.mp4?ticket=abc&strip=true');
  });

  it('keeps a fragment at the end', () => {
    expect(stripUrl('/a.png?ticket=1#top')).toBe('/a.png?ticket=1&strip=true#top');
  });
});

describe('carriesRecipe', () => {
  it('is true for the pictures and videos the server writes a recipe in, whatever the query', () => {
    expect(carriesRecipe('/api/projects/p/artifacts/out/a.png?ticket=t')).toBe(true);
    expect(carriesRecipe('/x/final.MP4')).toBe(true);
  });

  it('is false for a song, a model or a file with no extension', () => {
    expect(carriesRecipe('/x/song.mp3?name=a.png')).toBe(false);
    expect(carriesRecipe('/x/model.glb')).toBe(false);
    expect(carriesRecipe('/x/file')).toBe(false);
  });
});
