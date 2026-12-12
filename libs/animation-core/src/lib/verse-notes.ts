import { FEATURE_VERSE_LEGIBILITY, isPieceNote, type Catalog, type ItemVerseNote, type Part, type PieceVerseNote, type Script, type VerseBand, type VerseLayout, type VerseNote } from './model';
import { setPieceDesign } from './script-edit';
import { trackOf } from './video-track';

/** Whether the server's catalog says it advises about where the verse is read. */
export const hasVerseLegibilityFeature = (catalog: Pick<Catalog, 'features'> | null | undefined): boolean => !!catalog?.features?.includes(FEATURE_VERSE_LEGIBILITY);

/** The notes about a piece that the document still has: one about a piece or an item that was removed since the server read the script is not shown. */
export function notesAbout(notes: readonly VerseNote[] | undefined, script: Script): { readonly pieces: readonly PieceVerseNote[]; readonly items: readonly ItemVerseNote[] } {
  const pieces = new Set(script.pieces.map((p) => p.id));
  const items = new Set(trackOf(script).map((it) => it.id));
  const list = notes ?? [];
  return {
    pieces: list.filter(isPieceNote).filter((n) => pieces.has(n.piece)),
    items: list.filter((n): n is ItemVerseNote => !isPieceNote(n)).filter((n) => items.has(n.item)),
  };
}

/** The notes about a piece, in order. */
export const pieceNotes = (notes: readonly VerseNote[] | undefined, script: Script, id: string): readonly PieceVerseNote[] => notesAbout(notes, script).pieces.filter((n) => n.piece === id);

/** The notes about the items of the track that play under piece `i`, by item id. */
export function itemNotesUnder(notes: readonly VerseNote[] | undefined, script: Script, i: number): readonly ItemVerseNote[] {
  const piece = script.pieces[i];
  if (!piece) return [];
  const under = new Set(trackOf(script).filter((it) => it.start < piece.end && it.end > piece.start).map((it) => it.id));
  return notesAbout(notes, script).items.filter((n) => under.has(n.item));
}

/** Puts the verse of piece `i` on `band`: `verse_layout.position` of the piece's own design, keeping the rest of the design and of the layout (its size and alignment). */
export function moveVerseTo(script: Script, i: number, band: VerseBand): Script {
  const piece = script.pieces[i];
  if (!piece) return script;
  const own = piece.design ?? {};
  if (own.verse_layout?.position === band) return script;
  return setPieceDesign(script, i, { ...own, verse_layout: { ...(own.verse_layout ?? {}), position: band } });
}

/** A share (0 to 1) as the whole percentage the words say. */
export const percent = (share: number): number => Math.round(share * 100);

/** A contrast ratio to one decimal, as the words say it. */
export const contrastText = (contrast: number): string => (Math.round(contrast * 10) / 10).toString();

/** A band whose share of a part is this or more is a band the part occupies. */
export const OCCUPIED = 0.2;
/** A band below this share is clear. */
export const CLEAR = 0.1;

/**
 * The advice the server gives about the pieces of a saved script, by its stated rule, for the adapter that plays a server in memory: the verse of a piece that has lines is drawn on a band (the piece's own
 * `verse_layout`, else the design's, else the bottom); when the main part paints that band by `OCCUPIED` or more and another band is below `CLEAR`, the note says so and names the clearest band. A part
 * nobody measured (no `bands`) and a 3D piece give none.
 */
export function pieceVerseNotes(script: Script, design: VerseLayout | undefined, parts: readonly Pick<Part, 'name' | 'bands'>[]): readonly PieceVerseNote[] {
  const out: PieceVerseNote[] = [];
  for (const piece of script.pieces) {
    if (!piece.part || piece.blender || (piece.lines?.length ?? 0) === 0) continue;
    const bands = parts.find((p) => p.name === piece.part)?.bands;
    if (!bands) continue;
    const band: VerseBand = piece.design?.verse_layout?.position ?? design?.position ?? 'bottom';
    const share = bands[band];
    if (share < OCCUPIED) continue;
    const order: readonly VerseBand[] = ['top', 'center', 'bottom'];
    const free = order.filter((b) => b !== band).sort((a, b) => bands[a] - bands[b] || order.indexOf(a) - order.indexOf(b))[0];
    if (bands[free] >= CLEAR) continue;
    out.push({ piece: piece.id, part: piece.part, band, share, free });
  }
  return out;
}
