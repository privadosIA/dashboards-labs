import type { CastMember, Costume, Gender, StoryInput, StoryText, Treatment } from '@lab/story-kit';

export type FormModel = Record<string, unknown>;

/** One character as the person edits it. `base` is what the server held (its pictures and the fields the screen does not draw), `key` only tells the rows apart. */
export interface MemberRow {
  key: number;
  base: CastMember | null;
  model: FormModel;
}

export interface PlaceRow {
  key: number;
  model: FormModel;
}

/**
 * One costume as the person edits it. Its character and its place are the keys of the rows, not their names, so renaming a character or a place renames it here too;
 * a name the server sent that matches no row stays as it came in `loose*`.
 */
export interface CostumeRow {
  key: number;
  base: Costume | null;
  model: FormModel;
  looseMember: string;
  loosePlace: string;
}

export interface Rows {
  members: MemberRow[];
  places: PlaceRow[];
  costumes: CostumeRow[];
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const trimmed = (v: unknown): string => text(v).trim();
const genderOf = (v: unknown): Gender => (v === 'female' || v === 'male' ? v : '');

/** The four lines of the look the form draws; whatever else the look has is sent back as it came. */
export const LOOK_FIELDS = ['palette', 'lens', 'era', 'grain'] as const;

export class Keys {
  private next = 1;
  take(): number {
    return this.next++;
  }
}

export const editOf = (t: Treatment): FormModel => ({ logline: t.logline, arc: t.arc, palette: t.look['palette'] ?? '', lens: t.look['lens'] ?? '', era: t.look['era'] ?? '', grain: t.look['grain'] ?? '' });

/** The rows of a treatment the server holds. */
export function rowsOf(t: Treatment, keys: Keys): Rows {
  const members: MemberRow[] = t.cast.map((m) => ({ key: keys.take(), base: m, model: { name: m.name, description: m.description, gender: m.gender } }));
  const places: PlaceRow[] = t.sets.map((name) => ({ key: keys.take(), model: { name } }));
  const costumes: CostumeRow[] = t.costumes.map((c) => {
    const member = members.find((m) => m.model['name'] === c.member);
    const place = c.place ? places.find((p) => p.model['name'] === c.place) : undefined;
    return {
      key: keys.take(),
      base: c,
      model: { member: member ? String(member.key) : '', place: place ? String(place.key) : '', look: c.look },
      looseMember: member ? '' : c.member,
      loosePlace: place || !c.place ? '' : c.place,
    };
  });
  return { members, places, costumes };
}

/** The name of the row a costume points to, or what the server sent when it pointed to none. */
export function memberNameOf(c: CostumeRow, members: readonly MemberRow[]): string {
  const row = members.find((m) => String(m.key) === c.model['member']);
  return row ? trimmed(row.model['name']) : c.looseMember;
}

export function placeNameOf(c: CostumeRow, places: readonly PlaceRow[]): string {
  const row = places.find((p) => String(p.key) === c.model['place']);
  return row ? trimmed(row.model['name']) : c.loosePlace;
}

/** The costumes that name a character or a place: they go with it when it is removed. */
export const costumesOfMember = (key: number, costumes: readonly CostumeRow[]): CostumeRow[] => costumes.filter((c) => c.model['member'] === String(key));
export const costumesOfPlace = (key: number, costumes: readonly CostumeRow[]): CostumeRow[] => costumes.filter((c) => c.model['place'] === String(key));

/** The treatment the person left on the screen: what the server held with what they edited, and nothing the screen does not draw changed. */
export function treatmentOf(base: Treatment, edit: FormModel, rows: Rows): Treatment {
  const look: Record<string, string> = {};
  for (const [k, v] of Object.entries(base.look)) if (!(LOOK_FIELDS as readonly string[]).includes(k)) look[k] = v;
  for (const k of LOOK_FIELDS) if (trimmed(edit[k])) look[k] = trimmed(edit[k]);
  const blankMember: CastMember = { name: '', description: '', gender: '', reference: '', referenceModel: '', referenceSource: '', extra: {} };
  const blankCostume: Costume = { member: '', look: '', place: '', fromBeat: null, toBeat: null, reference: '', referenceSource: '', extra: {} };
  return {
    ...base,
    logline: trimmed(edit['logline']),
    arc: trimmed(edit['arc']),
    look,
    cast: rows.members.map((r) => {
      const name = trimmed(r.model['name']);
      const renamed = r.base !== null && r.base.name !== name;
      // A picture is of that name: a character with another name has none yet.
      return { ...(r.base ?? blankMember), name, description: trimmed(r.model['description']), gender: genderOf(r.model['gender']), ...(renamed ? { reference: '', referenceModel: '', referenceSource: '' } : {}) };
    }),
    sets: rows.places.map((p) => trimmed(p.model['name'])),
    costumes: rows.costumes.map((c) => ({ ...(c.base ?? blankCostume), member: memberNameOf(c, rows.members), look: trimmed(c.model['look']), place: placeNameOf(c, rows.places) })),
  };
}

export type Missing = 'logline' | 'palette' | 'arc' | 'noMember' | 'memberName' | 'memberTwice' | 'noPlace';

/** What stops the treatment from being approved: the same refusals the server gives (a logline, a palette, an arc, a character, a place), a character with no name, and two characters with one name (a costume could not tell them apart). */
export function missingOf(edit: FormModel, members: readonly MemberRow[], places: readonly PlaceRow[]): Missing[] {
  const out: Missing[] = [];
  if (!trimmed(edit['logline'])) out.push('logline');
  if (!trimmed(edit['palette'])) out.push('palette');
  if (!trimmed(edit['arc'])) out.push('arc');
  if (members.length === 0) out.push('noMember');
  if (!places.some((p) => trimmed(p.model['name']))) out.push('noPlace');
  const names = members.map((m) => trimmed(m.model['name']));
  if (names.some((n) => n === '')) out.push('memberName');
  const filled = names.filter((n) => n !== '');
  if (new Set(filled).size !== filled.length) out.push('memberTwice');
  return out;
}

/** What identifies the cast and the costumes for the approval of their pictures: who is in it and who wears what, where. */
export function castSignature(t: Treatment): string {
  return JSON.stringify([t.cast.map((m) => m.name), t.costumes.map((c) => [c.member, c.look, c.place])]);
}

/** The request that writes the treatment again from the story the server holds. */
export function storyTextOf(input: StoryInput): StoryText {
  return { text: input.text, mode: input.mode, ...(input.mode === 'timed' && input.seconds !== null ? { seconds: input.seconds } : {}), language: input.language };
}
