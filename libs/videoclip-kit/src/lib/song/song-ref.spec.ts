import { songRefOf, videoclipCommands } from './song-ref';

describe('songRefOf', () => {
  it('takes the triple of a library entry (track_id)', () => {
    expect(songRefOf({ project: 'lluvia', track_id: 'lluvia-1', variant: 0 })).toEqual({ project: 'lluvia', track: 'lluvia-1', variant: 0 });
  });

  it('takes the triple of a piece source (trackId)', () => {
    expect(songRefOf({ project: 'lluvia', trackId: 'lluvia-1', variant: 2 })).toEqual({ project: 'lluvia', track: 'lluvia-1', variant: 2 });
  });

  it('names no song when something is missing or the version is not an index', () => {
    expect(songRefOf(null)).toBeNull();
    expect(songRefOf({ project: '', track_id: 't', variant: 0 })).toBeNull();
    expect(songRefOf({ project: 'p', variant: 0 })).toBeNull();
    expect(songRefOf({ project: 'p', track_id: 't', variant: -1 })).toBeNull();
    expect(songRefOf({ project: 'p', track_id: 't', variant: 1.5 })).toBeNull();
  });
});

describe('videoclipCommands', () => {
  const ref = { project: 'lluvia', track: 'a b', variant: 1 };

  it('leads to the page of the song from the root', () => {
    expect(videoclipCommands('', ref)).toEqual(['/', 'song', 'lluvia', 'a b', '1']);
  });

  it('leads to it from where the host mounted the routes', () => {
    expect(videoclipCommands('/videoclip', ref)).toEqual(['/videoclip', 'song', 'lluvia', 'a b', '1']);
  });
});
