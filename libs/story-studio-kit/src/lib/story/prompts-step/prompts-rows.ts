import type { PromptEdit, Shot, ShotPrompt } from '@lab/story-kit';

import type { FormModel } from '../treatment-step/treatment-rows';

/** The most the server accepts in an instruction to rewrite a shot, and the people it draws in a shot. */
export const MAX_INSTRUCTION = 500;
export const MAX_ON_SCREEN = 4;

/** The four sizes of a shot that the contract names. */
export const SIZES = ['wide', 'medium', 'close', 'detail'] as const;

/** The shots that have no prompts yet, in order. */
export const withoutPrompts = (shots: readonly Shot[], prompts: Readonly<Record<string, ShotPrompt>>): Shot[] => shots.filter((s) => !prompts[s.scene]);

/** The shots whose prompts the checks found something to review in. */
export const withReview = (shots: readonly Shot[], prompts: Readonly<Record<string, ShotPrompt>>): Shot[] => shots.filter((s) => (prompts[s.scene]?.review.length ?? 0) > 0);

/** The shots whose prompts the person wrote or edited: writing the whole film again would take them away. */
export const ownedBy = (shots: readonly Shot[], prompts: Readonly<Record<string, ShotPrompt>>): Shot[] => shots.filter((s) => prompts[s.scene]?.by === 'user');

export interface Counts {
  total: number;
  written: number;
  review: number;
  missing: number;
}

export function countsOf(shots: readonly Shot[], prompts: Readonly<Record<string, ShotPrompt>>): Counts {
  const missing = withoutPrompts(shots, prompts).length;
  return { total: shots.length, written: shots.length - missing, review: withReview(shots, prompts).length, missing };
}

/** The form of a card as the server holds the shot (a shot with no prompts starts with the cast of the shot on screen). */
export function formOf(shot: Shot, prompt: ShotPrompt | null): FormModel {
  return {
    imagePrompt: prompt?.imagePrompt ?? '',
    videoPrompt: prompt?.videoPrompt ?? '',
    camera: prompt?.camera ?? '',
    shotSize: prompt?.shotSize ?? '',
    cast: [...(prompt?.cast ?? shot.who)],
  };
}

const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const names = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** What the screen finds wrong in a card before it asks the server. */
export type PromptFault = 'noImage' | 'people';

export function faultOf(model: FormModel): PromptFault | null {
  if (!text(model['imagePrompt']).trim()) return 'noImage';
  if (names(model['cast']).length > MAX_ON_SCREEN) return 'people';
  return null;
}

/** What is sent when a card is saved: the fields as the person left them. */
export function editOf(model: FormModel): PromptEdit {
  return {
    imagePrompt: text(model['imagePrompt']).trim(),
    videoPrompt: text(model['videoPrompt']).trim(),
    camera: text(model['camera']).trim(),
    shotSize: text(model['shotSize']),
    cast: names(model['cast']),
  };
}

/** Whether a card holds something the server does not (the Save button is for that). */
export function changed(model: FormModel, shot: Shot, prompt: ShotPrompt | null): boolean {
  const now = editOf(model);
  const was = editOf(formOf(shot, prompt));
  return now.imagePrompt !== was.imagePrompt || now.videoPrompt !== was.videoPrompt || now.camera !== was.camera || now.shotSize !== was.shotSize || now.cast?.join('\u0000') !== was.cast?.join('\u0000');
}

/** The instruction to rewrite a shot as it is sent (trimmed), or what is wrong with it. */
export function instructionOf(value: unknown): { text: string } | { fault: 'empty' | 'long' } {
  const t = text(value).trim();
  if (!t) return { fault: 'empty' };
  return t.length > MAX_INSTRUCTION ? { fault: 'long' } : { text: t };
}
