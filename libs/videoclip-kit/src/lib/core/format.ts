/** A length in seconds as the person reads it: `6.2 s` under a minute, `1:05` from one. */
export function formatSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '–';
  if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`;
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** A size on disk as the person reads it: `480 MB`, `1.4 GB`. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '–';
  const units = ['B', 'kB', 'MB', 'GB', 'TB'];
  let n = bytes;
  let i = 0;
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return `${i === 0 ? n : Math.round(n * 10) / 10} ${units[i]}`;
}

/** A time the run will take, as a rough figure: `40 s`, `3 min`, `1 h 05 min`. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '–';
  if (seconds < 90) return `${Math.round(seconds)} s`;
  const minutes = Math.round(seconds / 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min`;
}

/** The minutes hearing the words of a song again may take: about a third of the song on the mix, a little more than the song with the voice separated (at least one each). */
export const minutesOf = (seconds: number): { readonly mix: number; readonly voice: number } => ({
  mix: Math.max(1, Math.ceil(seconds / 3 / 60)),
  voice: Math.max(1, Math.ceil((seconds * 1.1) / 60)),
});
