import { OPENABLE_ACCEPT, iconOfFile, isJsonFile, isPictureFile, isSongFile } from './openable';

const f = (name: string, type = '') => ({ name, type });

describe('the kinds of file that can be opened', () => {
  it('offers the pictures, videos, songs, 3D models and ComfyUI workflows Veritmo reads to the file chooser', () => {
    for (const e of ['.png', '.webp', '.mp4', '.mov', '.webm', '.mkv', '.mp3', '.wav', '.flac', '.ogg', '.opus', '.glb', '.json']) expect(OPENABLE_ACCEPT.split(',')).toContain(e);
  });

  it('tells a picture from a song by its type or its extension', () => {
    expect(isPictureFile(f('cat.PNG'))).toBe(true);
    expect(isPictureFile(f('x', 'image/webp'))).toBe(true);
    expect(isPictureFile(f('song.mp3'))).toBe(false);
    expect(isSongFile(f('a.FLAC'))).toBe(true);
    expect(isSongFile(f('a', 'audio/ogg'))).toBe(true);
    expect(isSongFile(f('clip.mp4', 'video/mp4'))).toBe(false);
  });

  it('tells a workflow .json by its extension or its type', () => {
    expect(isJsonFile(f('workflow.JSON'))).toBe(true);
    expect(isJsonFile(f('x', 'application/json'))).toBe(true);
    expect(isJsonFile(f('cat.png', 'image/png'))).toBe(false);
    expect(isPictureFile(f('workflow.json', 'application/json'))).toBe(false);
    expect(isSongFile(f('workflow.json', 'application/json'))).toBe(false);
  });

  it('gives an icon to what has nothing to show of itself', () => {
    expect(iconOfFile(f('a.mp3'))).toBe('music_note');
    expect(iconOfFile(f('a.webm'))).toBe('movie');
    expect(iconOfFile(f('jar.glb'))).toBe('view_in_ar');
    expect(iconOfFile(f('workflow.json'))).toBe('schema');
    expect(iconOfFile(f('other.bin'))).toBe('draft');
  });
});
