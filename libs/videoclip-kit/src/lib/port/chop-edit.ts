import type { Chop, ChopEdit, ChopLine, ChopPiece } from './model';
import { VideoclipFailed } from './port';

const round = (n: number): number => Math.round(n * 100) / 100;
/** How far a cut goes to meet the start of a line, as the server does with a word start or a beat. */
const SNAP_SECONDS = 0.5;

const refuse = (message: string): never => {
  throw new VideoclipFailed('refused', 422, message);
};

/**
 * A change of the cuts of a chop, with the rules of the contract (`POST …/chop/edit`): the first cut cannot be moved or deleted, the last piece cannot be joined with a next one,
 * a cut stays between the pieces around it and no piece is left shorter than a frame. The pieces keep covering the song with no gap, are numbered again from 1 and the piece
 * that starts at a changed cut is `cut: 'hand'`. Used by the in-memory adapter; the server does it for the real one. Throws a `422` refusal and changes nothing.
 */
export function applyChopEdit(chop: Chop, edit: ChopEdit): Chop {
  const old = chop.pieces;
  const i = edit.piece - 1;
  const piece = old[i];
  if (!piece) return refuse(`the chop has no piece ${edit.piece}`);
  if (piece.outro) return refuse('the outro piece has no cuts to change');
  const frame = 1 / chop.fps;
  const bounds = [...old.map((p) => p.start), old[old.length - 1].end];
  const lines = old.flatMap((p) => p.lines);
  const onFrame = (t: number): number => Math.round(t * chop.fps) / chop.fps;
  const snap = (at: number, noSnap?: boolean): { at: number; snapped: boolean } => {
    const near = noSnap ? undefined : lines.map((l) => l.start).filter((s) => Math.abs(s - at) <= SNAP_SECONDS).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    return near === undefined ? { at: onFrame(at), snapped: false } : { at: onFrame(near), snapped: true };
  };

  let handAt: number | undefined;
  let snapped = false;
  if (edit.op === 'move') {
    if (i === 0) return refuse('the first cut cannot be moved');
    const to = snap(edit.at, edit.noSnap);
    if (to.at < bounds[i - 1] + frame - 1e-9 || to.at > bounds[i + 1] - frame + 1e-9) return refuse(`a cut at ${round(edit.at)} s must stay between ${round(bounds[i - 1])} s and ${round(bounds[i + 1])} s, a frame from each`);
    bounds[i] = to.at;
    handAt = to.at;
    snapped = to.snapped;
  } else if (edit.op === 'split') {
    const to = snap(edit.at, edit.noSnap);
    if (to.at < bounds[i] + frame - 1e-9 || to.at > bounds[i + 1] - frame + 1e-9) return refuse(`piece ${edit.piece} cannot be cut at ${round(edit.at)} s: it must be inside it, a frame from each end`);
    bounds.splice(i + 1, 0, to.at);
    handAt = to.at;
    snapped = to.snapped;
  } else if (edit.op === 'join') {
    if (i >= old.length - 1) return refuse('the last piece cannot be joined with a next one');
    if (old[i + 1].outro) return refuse('a piece cannot be joined with the outro');
    bounds.splice(i + 1, 1);
  } else {
    if (i === 0) return refuse('the first cut cannot be deleted');
    bounds.splice(i, 1);
  }

  const pieces: ChopPiece[] = bounds.slice(0, -1).map((start, k) => {
    const end = bounds[k + 1];
    const same = old.find((p) => Math.abs(p.start - start) < 1e-6);
    const holder = same ?? old.find((p) => p.start <= start + 1e-6 && p.end > start + 1e-6) ?? piece;
    const frames = Math.max(1, Math.round((end - start) * chop.fps));
    const mine: ChopLine[] = lines.filter((l) => l.start >= start - 1e-6 && l.start < end - 1e-6);
    const byHand = handAt !== undefined && Math.abs(start - handAt) < 1e-6;
    const { cut: _cut, snapped: _snapped, ...rest } = holder;
    return {
      ...rest,
      n: k + 1,
      start: round(start),
      end: round(end),
      frames,
      seconds: round(frames / chop.fps),
      outro: same?.outro ?? false,
      doubtful: mine.some((l) => l.heard !== undefined && l.heard !== 'yes'),
      lines: mine,
      ...(byHand ? { cut: 'hand', snapped } : same?.cut ? { cut: same.cut } : {}),
    };
  });
  return { ...chop, pieces, edited: true };
}
