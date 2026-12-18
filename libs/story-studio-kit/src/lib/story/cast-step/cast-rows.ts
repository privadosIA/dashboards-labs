import type { CastMember, Costume, DrawOptions, Treatment } from '@lab/story-kit';

/** The largest picture the server takes. */
export const MAX_PICTURE = 10 * 1024 * 1024;
export const PICTURE_TYPES: readonly string[] = ['image/png', 'image/jpeg', 'image/webp'];

/** What a card says of a drawing: the three fields of the form, as the person left them (`seed` is text: it may be empty). */
export interface DrawForm {
  prompt: string;
  model: string;
  seed: string;
}

/** The form of a member's card as it opens: the prompt the server kept, no model and no seed. */
export const formOf = (member: CastMember): DrawForm => ({ prompt: member.referencePrompt ?? '', model: '', seed: '' });

/**
 * What is sent to draw a member: only what the person filled in. The prompt goes when it is not the one the server already keeps (an emptied one goes as `""`, which makes the
 * server forget it); the model goes when one was chosen; the seed goes when it is a whole number.
 */
export function drawOptionsOf(form: DrawForm, member: CastMember): DrawOptions {
  const prompt = form.prompt.trim();
  const seed = form.seed.trim();
  return {
    ...(prompt !== (member.referencePrompt ?? '').trim() ? { prompt } : {}),
    ...(form.model ? { model: form.model } : {}),
    ...(/^-?\d+$/.test(seed) ? { seed: Number(seed) } : {}),
  };
}

/** Why a file cannot be the picture of a member, before anything is sent. */
export function pictureProblem(file: { type: string; size: number }): 'type' | 'size' | null {
  if (!PICTURE_TYPES.includes(file.type)) return 'type';
  return file.size > MAX_PICTURE ? 'size' : null;
}

/** The costumes a member wears. */
export const costumesOf = (t: Treatment, name: string): Costume[] => t.costumes.filter((c) => c.member === name);

/** What the cast still lacks before it can be approved, as the server asks it: a picture for each member and one for each costume. */
export interface Lacks {
  members: string[];
  costumes: Costume[];
}

export function lacksOf(t: Treatment): Lacks {
  return { members: t.cast.filter((m) => !m.reference).map((m) => m.name), costumes: t.costumes.filter((c) => !c.reference) };
}

export const complete = (lacks: Lacks): boolean => lacks.members.length === 0 && lacks.costumes.length === 0;

/** What drawing a member again takes away: the pictures of its costumes and the approval of the cast (when it had any). */
export interface Loss {
  costumes: number;
  approved: boolean;
}

export function lossOf(t: Treatment, name: string): Loss {
  return { costumes: costumesOf(t, name).filter((c) => c.reference).length, approved: t.castApproved };
}

export const loses = (loss: Loss): boolean => loss.costumes > 0 || loss.approved;
