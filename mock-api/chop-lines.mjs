// The hand edit of the lines of a chop (`POST …/chop/lines`) with the contract's rules: correct the text of a line of a piece, delete a line or add one. `piece` and `line` count from 1; `after` is the line the new
// one goes after (0 puts it first). A corrected line keeps its start and end; an added line takes `start` and `end` (both or neither, inside the piece) or the gap between its neighbours (a 422 when it is under 0.3 s).
// The text is up to 300 letters, its whitespace made single spaces. A corrected or added line is `edited: true` and `heard: "yes"`; the piece is `doubtful` only if another of its lines still is; `cut.not_heard` (if the manifest
// has it) loses the lines that were put right or deleted; `cut.lines_edited` is true. A deleted line leaves a gap: the cuts and the piece's length do not change. The mock's pieces carry no words (`words: []`), so there are
// none to share by letters. Every refusal is a 422 with its words and writes nothing. The outro piece has no lines, so no line can be added to it (the real server may differ: the walk of docs/VIDEOCLIP_REAL_SERVER.md tries it).
const round = (n) => Math.round(n * 100) / 100;
const MAX_LETTERS = 300;
const MIN_GAP = 0.3;
const refuse = (message) => [422, { error: { code: 'validation_failed', message } }];

/** `{ manifest, wrote }` for an edit of the lines of the manifest, or the `[422, …]` refusal. The manifest given is not changed. */
export function editLines(manifest, body) {
  const { op, piece: number, line, after, text, start, end } = body ?? {};
  if (!['edit', 'delete', 'add'].includes(op)) return refuse(`op "${op}" is not edit, delete or add`);
  if (!Number.isInteger(number) || number < 1) return refuse('piece must be a number from 1');
  const i = number - 1;
  const piece = manifest.pieces[i];
  if (!piece) return refuse(`the chop has no piece ${number}`);
  const lines = [...piece.lines];
  let gone;
  let clean;
  if (op !== 'delete') {
    if (typeof text !== 'string') return refuse(`text is required with ${op}`);
    clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return refuse('the text of the line is empty');
    if ([...clean].length > MAX_LETTERS) return refuse(`the text of a line is up to ${MAX_LETTERS} letters`);
  }
  if (op === 'edit' || op === 'delete') {
    if (!Number.isInteger(line) || line < 1 || !lines[line - 1]) return refuse(`piece ${number} has no line ${line}`);
    gone = lines[line - 1];
    if (op === 'delete') lines.splice(line - 1, 1);
    else lines[line - 1] = { ...gone, text: clean, heard: 'yes', edited: true };
  } else {
    if (piece.outro) return refuse('the outro piece has no lines');
    if (!Number.isInteger(after) || after < 0 || after > lines.length) return refuse(`piece ${number} has ${lines.length} lines: a line cannot go after ${after}`);
    if ((start === undefined) !== (end === undefined)) return refuse('start and end come together');
    let from;
    let to;
    if (start !== undefined) {
      if (typeof start !== 'number' || typeof end !== 'number' || start < piece.start - 1e-9 || end > piece.end + 1e-9 || end <= start) return refuse(`the times of the line must be inside the piece (${round(piece.start)} s to ${round(piece.end)} s), the end after the start`);
      from = start;
      to = end;
    } else {
      from = after === 0 ? piece.start : lines[after - 1].end;
      to = after === lines.length ? piece.end : lines[after].start;
      if (to - from < MIN_GAP - 1e-9) return refuse(`there is no room for a line after line ${after}: give its start and its end`);
    }
    lines.splice(after, 0, { text: clean, start: round(from), end: round(to), heard: 'yes', edited: true });
  }
  const doubtful = lines.some((l) => l.heard && l.heard !== 'yes');
  const { doubtful: _was, ...rest } = piece;
  const pieces = manifest.pieces.map((p, k) => (k === i ? { ...rest, lines, ...(doubtful ? { doubtful: true } : {}) } : p));
  const cut = { ...manifest.cut, lines_edited: true };
  if (gone && Array.isArray(cut.not_heard)) cut.not_heard = cut.not_heard.filter((n) => !(Math.abs(n.start - gone.start) < 1e-6 && n.text === gone.text));
  return { manifest: { ...manifest, cut, pieces }, wrote: ['pieces.json', 'lines.json'] };
}
