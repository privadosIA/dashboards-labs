/**
 * A song as the chop endpoints take it: the project it is in, the `track_id` of the track and the 0-based index of the version. It is not an id
 * of its own: the library lists it as `{project, track_id, variant}` and a music-motion piece carries it as `source`. The track is never taken
 * by its position in the project.
 */
export interface SongRef {
  readonly project: string;
  readonly track: string;
  readonly variant: number;
}

/** What names a song in the server's words (`track_id`, the library) or in the animation model's (`trackId`, a piece's `source`). */
export interface SongSource {
  readonly project: string;
  readonly track_id?: string;
  readonly trackId?: string;
  readonly variant: number;
}

/** The song a library entry or a piece's `source` names, or `null` when it names none (no project, no track or no usable version). */
export function songRefOf(source: SongSource | null | undefined): SongRef | null {
  if (!source) return null;
  const track = source.track_id ?? source.trackId;
  if (!source.project || !track || !Number.isInteger(source.variant) || source.variant < 0) return null;
  return { project: source.project, track, variant: source.variant };
}

/** The router commands of the page of a song, under where the host mounted the routes (`base`). Each part is encoded by the router. */
export const videoclipCommands = (base: string, ref: SongRef): string[] => [base || '/', 'song', ref.project, ref.track, String(ref.variant)];
