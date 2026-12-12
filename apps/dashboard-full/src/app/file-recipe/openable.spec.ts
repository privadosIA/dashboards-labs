import { OPENABLE_ACCEPT, iconOfFile, isPictureFile, isSongFile } from './openable';

const f = (name: string, type = '') => ({ name, type });

describe('the kinds of file that can be opened', () => {
  it('offers the pictures, videos, songs and 3D models Veritmo reads to the file chooser', () => {
    for (const e of ['.png', '.webp', '.mp4', '.mov', '.webm', '.mkv', '.mp3', '.wav', '.flac', '.ogg', '.opus', '.glb']) expect(OPENABLE_ACCEPT.split(',')).toContain(e);
  });

  it('tells a picture from a song by its type or its extension', () => {
    expect(isPictureFile(f('cat.PNG'))).toBe(true);
    expect(isPictureFile(f('x', 'image/webp'))).toBe(true);
    expect(isPictureFile(f('song.mp3'))).toBe(false);
    expect(isSongFile(f('a.FLAC'))).toBe(true);
    expect(isSongFile(f('a', 'audio/ogg'))).toBe(true);
    expect(isSongFile(f('clip.mp4', 'video/mp4'))).toBe(false);
  });

  it('gives an icon to what has nothing to show of itself', () => {
    expect(iconOfFile(f('a.mp3'))).toBe('music_note');
    expect(iconOfFile(f('a.webm'))).toBe('movie');
    expect(iconOfFile(f('jar.glb'))).toBe('view_in_ar');
    expect(iconOfFile(f('other.bin'))).toBe('draft');
  });
});
