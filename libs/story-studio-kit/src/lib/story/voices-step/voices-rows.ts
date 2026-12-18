import type { Gender, StoryVoices, VoiceChoice, VoiceInstall, VoiceMember, VoiceOption } from '@lab/story-kit';

/** One option of the select of a card: a voice (and the speaker, when the voice holds several) as one value. */
export interface VoicePick {
  value: string;
  label: string;
}

/** The names of the groups that are not the member's own, for the labels of the options. */
export interface GroupNames {
  other: string;
  unspecified: string;
  /** The group of the voices cloned from a clip of the library. */
  cloned: string;
}

/** The value of an option: the voice, and `#speaker` when there is one. A voice is a path (`voices/x.onnx`) and never has a `#`. */
export const keyOf = (voice: string, speaker: number | null | undefined): string => (isCloned(voice) || speaker === null || speaker === undefined ? voice : `${voice}#${speaker}`);

/** A voice cloned from a clip of the library (`chatbox:<id>@<engine>`): it has one speaker, which is never part of its value. */
export const isCloned = (voice: string): boolean => voice.startsWith('chatbox:');

/** Whether any member has a cloned voice now. */
export const usesCloned = (voices: StoryVoices): boolean => voices.members.some((m) => m.voice !== null && isCloned(m.voice.voice));

/** The voice a value names; the inverse of `keyOf`. `null` for no choice. */
export function choiceOf(key: string): VoiceChoice | null {
  if (!key) return null;
  const at = key.lastIndexOf('#');
  if (at < 0) return { voice: key };
  const speaker = Number.parseInt(key.slice(at + 1), 10);
  return Number.isFinite(speaker) ? { voice: key.slice(0, at), speaker } : { voice: key };
}

/** The value a member holds now: the voice the server gave them, or none. */
export const currentOf = (m: VoiceMember): string => (m.voice ? keyOf(m.voice.voice, m.voice.speaker) : '');

const text = (o: VoiceOption): string => o.label || o.voice;

/** A label with its group: `Ana (other voices)`, and for a label that already ends in a bracket `Marta (Qwen3-TTS, cloned voice)`. */
const withGroup = (label: string, group: string): string => (label.endsWith(')') ? `${label.slice(0, -1)}, ${group})` : `${label} (${group})`);

/**
 * The options of a member's select: the installed voices of their gender first, then the rest under their group's name, so anybody can be given any installed voice. A member whose
 * gender is not known sees the three groups equally (the voices of no gender are not marked: they are as good as the others).
 */
export function optionsOf(voices: StoryVoices, gender: Gender, names: GroupNames): VoicePick[] {
  const { female, male, unspecified } = voices.offered;
  const groups: [VoiceOption[], string][] =
    gender === 'female'
      ? [[female, ''], [unspecified, names.unspecified], [male, names.other]]
      : gender === 'male'
        ? [[male, ''], [unspecified, names.unspecified], [female, names.other]]
        : [[female, ''], [male, ''], [unspecified, '']];
  groups.push([voices.offered.chatbox, names.cloned]);
  const seen = new Set<string>();
  const out: VoicePick[] = [];
  for (const [list, group] of groups) {
    for (const o of list) {
      const value = keyOf(o.voice, o.speaker);
      if (seen.has(value)) continue;
      seen.add(value);
      out.push({ value, label: group ? withGroup(text(o), group) : text(o) });
    }
  }
  return out;
}

/** The members who speak: the only ones that are given a voice. */
export const speakers = (voices: StoryVoices): VoiceMember[] => voices.members.filter((m) => m.speaks);

/**
 * What goes to the server when one card changes: every member's voice as the server holds it, and the change on top (a `PUT` replaces the map it is sent). A member the change
 * clears is left out.
 */
export function mapWith(voices: StoryVoices, member: string, key: string): Record<string, VoiceChoice> {
  const map: Record<string, VoiceChoice> = {};
  for (const m of voices.members) {
    const k = m.name === member ? key : currentOf(m);
    const choice = choiceOf(k);
    if (choice) map[m.name] = choice;
  }
  return map;
}

/** Whether the voices are all chosen: every member who speaks has one and the server found nothing wrong. */
export const chosen = (voices: StoryVoices): boolean => speakers(voices).length > 0 && speakers(voices).every((m) => m.voice !== null) && voices.faults.length === 0;

/** Whether no installed voice of the language is on offer: the only case where installing one is what the person has to do (`missing` also names members who only wait to be given a voice). */
export const noneOffered = (voices: StoryVoices): boolean => !voices.offered.female.length && !voices.offered.male.length && !voices.offered.unspecified.length;

/** The people who need a voice that is not there yet: the ones the server names, or else the ones who speak. */
export const needing = (voices: StoryVoices): string[] => (voices.missing.length ? voices.missing : speakers(voices).map((m) => m.name));

/** The voices of the catalog that can be installed, offered only while the language has no installed voice and somebody needs one. */
export const installable = (voices: StoryVoices): VoiceInstall[] => (noneOffered(voices) && needing(voices).length ? voices.install : []);

const UNITS = ['B', 'KB', 'MB', 'GB'];
/** A size as words a person reads: `12.5 MB`. */
export function sizeOf(bytes: number): string {
  let n = Math.max(0, bytes);
  let i = 0;
  while (n >= 1024 && i < UNITS.length - 1) {
    n /= 1024;
    i++;
  }
  return `${i === 0 ? Math.round(n) : n.toFixed(1)} ${UNITS[i]}`;
}
