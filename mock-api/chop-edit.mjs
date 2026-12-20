// The hand edit of a chop (`POST …/chop/edit`) with the contract's rules: move the cut that starts a piece, split a piece, join it with the next one, or delete the
// cut that starts it. A cut goes to the nearest start of a line within half a second unless `no_snap`, then onto a frame; the pieces keep covering the song with no gap,
// are numbered again from 1 and the piece that starts at a changed cut is `cut: "hand"`. Every refusal is a 422 with its words and writes nothing.
// The outro piece has no cuts to change here (the real server may differ: the walk of docs/VIDEOCLIP_REAL_SERVER.md tries it).
const round = (n) => Math.round(n * 100) / 100;
const SNAP_SECONDS = 0.5;
const refuse = (message) => [422, { error: { code: 'validation_failed', message } }];

/** `{ manifest, wrote }` for an edit of the manifest, or the `[422, …]` refusal. The manifest given is not changed. */
export function editManifest(manifest, body) {
  const { op, piece: number, at, no_snap: noSnap } = body ?? {};
  if (!['move', 'split', 'join', 'delete_cut'].includes(op)) return refuse(`op "${op}" is not move, split, join or delete_cut`);
  if (!Number.isInteger(number) || number < 1) return refuse('piece must be a number from 1');
  if ((op === 'move' || op === 'split') && typeof at !== 'number') return refuse(`at (seconds) is required with ${op}`);
  const old = manifest.pieces;
  const i = number - 1;
  const piece = old[i];
  if (!piece) return refuse(`the chop has no piece ${number}`);
  if (piece.outro) return refuse('the outro piece has no cuts to change');
  const fps = manifest.fps;
  const frame = 1 / fps;
  const rate = manifest.rate;
  const bounds = [...old.map((p) => p.start), old.at(-1).end];
  const lines = old.flatMap((p) => p.lines);
  const onFrame = (t) => Math.round(t * fps) / fps;
  const snap = () => {
    const near = noSnap ? undefined : lines.map((l) => l.start).filter((s) => Math.abs(s - at) <= SNAP_SECONDS).sort((a, b) => Math.abs(a - at) - Math.abs(b - at))[0];
    return near === undefined ? { at: onFrame(at), snapped: false } : { at: onFrame(near), snapped: true };
  };
  let handAt;
  let snapped = false;
  if (op === 'move') {
    if (i === 0) return refuse('the first cut cannot be moved');
    const to = snap();
    if (to.at < bounds[i - 1] + frame - 1e-9 || to.at > bounds[i + 1] - frame + 1e-9) return refuse(`a cut at ${round(at)} s must stay between ${round(bounds[i - 1])} s and ${round(bounds[i + 1])} s, a frame from each`);
    bounds[i] = to.at;
    handAt = to.at;
    snapped = to.snapped;
  } else if (op === 'split') {
    const to = snap();
    if (to.at < bounds[i] + frame - 1e-9 || to.at > bounds[i + 1] - frame + 1e-9) return refuse(`piece ${number} cannot be cut at ${round(at)} s: it must be inside it, a frame from each end`);
    bounds.splice(i + 1, 0, to.at);
    handAt = to.at;
    snapped = to.snapped;
  } else if (op === 'join') {
    if (i >= old.length - 1) return refuse('the last piece cannot be joined with a next one');
    if (old[i + 1].outro) return refuse('a piece cannot be joined with the outro');
    bounds.splice(i + 1, 1);
  } else {
    if (i === 0) return refuse('the first cut cannot be deleted');
    bounds.splice(i, 1);
  }
  const names = (n) => String(n).padStart(3, '0');
  const wrote = [];
  const pieces = bounds.slice(0, -1).map((start, k) => {
    const end = bounds[k + 1];
    const same = old.find((p) => Math.abs(p.start - start) < 1e-6 && Math.abs(p.end - end) < 1e-6);
    const holder = old.find((p) => Math.abs(p.start - start) < 1e-6) ?? old.find((p) => p.start <= start + 1e-6 && p.end > start + 1e-6) ?? piece;
    const frames = Math.max(1, Math.round((end - start) * fps));
    const mine = lines.filter((l) => l.start >= start - 1e-6 && l.start < end - 1e-6);
    const byHand = handAt !== undefined && Math.abs(start - handAt) < 1e-6;
    const { cut: _cut, snapped: _snapped, doubtful: _doubtful, ...rest } = holder;
    const made = {
      ...rest, n: k + 1, file: `${names(k + 1)}.mp4`, audio: `${names(k + 1)}.wav`, start: round(start), end: round(end), seconds: round(frames / fps), frames,
      from_sample: Math.round(start * rate), to_sample: Math.round(end * rate), lines: mine,
      ...(mine.some((l) => l.heard && l.heard !== 'yes') ? { doubtful: true } : {}),
      cut: byHand ? 'hand' : holder.cut,
      ...(byHand ? { snapped } : {}),
    };
    if (!same) wrote.push(made.file);
    return made;
  });
  return { manifest: { ...manifest, cut: { ...manifest.cut, edited: true }, pieces }, wrote };
}
