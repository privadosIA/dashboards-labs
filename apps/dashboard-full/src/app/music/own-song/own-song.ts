/** Whether a song is one the person brought (copied as it came: no engine, no model, no seed, no caption). The server says it with `origin: "own"`. */
export function isOwnSong(song: { origin?: string } | null | undefined): boolean {
  return song?.origin === 'own';
}
