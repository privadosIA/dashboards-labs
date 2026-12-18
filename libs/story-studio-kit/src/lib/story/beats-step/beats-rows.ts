import type { Beat, Plan } from '@lab/story-kit';

import { Keys, type FormModel } from '../treatment-step/treatment-rows';

/** The most the server accepts in a line and the most people in a beat. */
export const MAX_LINE = 220;
export const MAX_WHO = 4;

/** One line of dialogue as the person edits it: who says it and what. */
export interface LineRow {
  key: number;
  model: FormModel;
}

/**
 * One beat as the person edits it. `base` is what the server held (the fields the screen does not draw stay in it), `key` only tells the rows apart. The model has the action,
 * the place as the position in the treatment's places (a string, as a select holds it), who is in it and the seconds of a beat nobody speaks in.
 */
export interface BeatRow {
  key: number;
  base: Beat | null;
  model: FormModel;
  lines: LineRow[];
}

/** What the screen finds wrong in a beat before the server is asked (the server's own words come in `review` and are shown apart). */
export type BeatFault = { code: 'noAction' | 'place' | 'people' | 'empty' | 'long' } | { code: 'speaker'; who: string };

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const trimmed = (v: unknown): string => text(v).trim();
const names = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** The rows of a plan the server holds. */
export function rowsOf(plan: Plan, keys: Keys): BeatRow[] {
  return plan.beats.map((b) => ({
    key: keys.take(),
    base: b,
    model: { action: b.action, place: String(b.place), who: [...b.who], seconds: b.seconds },
    lines: b.lines.map((l) => ({ key: keys.take(), model: { who: l.who, text: l.text } })),
  }));
}

/** A beat the person adds at the end: in the place of the last one, with nobody in it yet. */
export function newBeat(keys: Keys, rows: readonly BeatRow[]): BeatRow {
  const last = rows[rows.length - 1];
  return { key: keys.take(), base: null, model: { action: '', place: last ? text(last.model['place']) : '0', who: [], seconds: null }, lines: [] };
}

export function newLine(keys: Keys, row: BeatRow): LineRow {
  const first = names(row.model['who'])[0] ?? '';
  return { key: keys.take(), model: { who: first, text: '' } };
}

const placeOf = (model: FormModel): number => {
  const n = Number.parseInt(text(model['place']), 10);
  return Number.isFinite(n) ? n : 0;
};

const secondsOf = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number.parseFloat(text(v));
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** The beats the person left on the screen: what the server held with what they edited, nothing the screen does not draw changed, and never the server's `review`. */
export function beatsOf(rows: readonly BeatRow[]): Beat[] {
  return rows.map((r) => ({
    ...(r.base ?? { extra: {} }),
    action: trimmed(r.model['action']),
    place: placeOf(r.model),
    who: names(r.model['who']),
    lines: r.lines.map((l) => ({ who: text(l.model['who']), text: text(l.model['text']) })),
    seconds: r.lines.length ? null : secondsOf(r.model['seconds']),
    review: [],
  }));
}

/** What the plan is made of, to tell whether the person changed anything. */
export function signatureOf(beats: readonly Beat[]): string {
  return JSON.stringify(beats.map((b) => [b.action, b.place, b.who, b.lines.map((l) => [l.who, l.text]), b.seconds]));
}

/** The faults of each beat the screen knows, in the order of the beats: the checks the server makes, so a plan is not offered for approval that would be refused. */
export function faultsOf(rows: readonly BeatRow[], places: number): BeatFault[][] {
  return rows.map((r) => {
    const out: BeatFault[] = [];
    const who = names(r.model['who']);
    if (!trimmed(r.model['action'])) out.push({ code: 'noAction' });
    const place = Number.parseInt(text(r.model['place']), 10);
    if (!Number.isInteger(place) || place < 0 || place >= places) out.push({ code: 'place' });
    if (who.length > MAX_WHO) out.push({ code: 'people' });
    for (const l of r.lines) {
      const speaker = text(l.model['who']);
      if (!who.includes(speaker)) out.push({ code: 'speaker', who: speaker });
      const body = trimmed(l.model['text']);
      if (!body) out.push({ code: 'empty' });
      else if (text(l.model['text']).length > MAX_LINE) out.push({ code: 'long' });
    }
    return out;
  });
}

/** The people who have a line in a beat and are not in it. */
export function speakersOutside(row: BeatRow): string[] {
  const who = names(row.model['who']);
  return [...new Set(row.lines.map((l) => text(l.model['who'])).filter((s) => !who.includes(s)))];
}

/** The rows with one moved up (-1) or down (+1); the same rows when it cannot move. */
export function moved<T extends { key: number }>(rows: readonly T[], key: number, by: -1 | 1): T[] {
  const at = rows.findIndex((r) => r.key === key);
  const to = at + by;
  if (at < 0 || to < 0 || to >= rows.length) return [...rows];
  const out = [...rows];
  [out[at], out[to]] = [out[to], out[at]];
  return out;
}
