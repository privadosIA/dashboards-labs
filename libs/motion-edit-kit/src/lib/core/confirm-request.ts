import type { ConfirmRequest } from '@lab/confirm-ui';

import type { RemoveKind, Texts } from './texts';

/**
 * What the shared confirmation asks before the editors remove something. Named (`thing`), it is the library's own question; unnamed, it is the question of the texts. `undo` says the editor
 * has its Undo for it (every edit of the document does; a draft or a flow of the server does not).
 */
export function removeRequest(t: Texts['confirm'], kind: RemoveKind, options: { thing?: string; undo?: boolean; lost?: readonly string[]; kept?: readonly string[] } = {}): ConfirmRequest {
  const { thing, undo, lost, kept } = options;
  return { noun: t.nouns[kind], undo, lost, kept, ...(thing ? { thing } : { question: t.questions[kind] }) };
}

/** What it asks before something is thrown away that is not a deletion (a discard, leaving, writing the code again): the question and the word of the button. */
export function discardRequest(question: string, confirmLabel: string): ConfirmRequest {
  return { question, confirmLabel };
}
