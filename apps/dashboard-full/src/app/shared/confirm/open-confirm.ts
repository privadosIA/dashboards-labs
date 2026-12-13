import { ConfirmService, type ConfirmRequest } from '@lab/confirm-ui';
import { from, map, type Observable } from 'rxjs';

/**
 * What a destructive confirmation of this app says. It goes to the one shared confirmation (`@lab/confirm-ui`), which composes the message from the facts: give `lost` (everything that goes with the thing) and
 * `kept` (what is not deleted) as lists, `undo` when the app keeps an Undo, and let the library say whether it can be undone. `title` is the question and `message` a sentence under it; the library's own words
 * ("This will also delete:", "This cannot be undone.") come from the lists and the flag.
 */
export interface ConfirmDialogData {
  /** The question, in words ("Are you sure you want to delete “x”?"). */
  title: string;
  /** A sentence under the question, when the lists are not enough. */
  message?: string;
  /** The button says exactly what it does ("Delete project", never "Accept"). */
  confirmLabel: string;
  destructive?: boolean;
  /** Everything that goes with the thing, one by one. */
  lost?: readonly string[];
  /** What is NOT deleted and might be thought to be. */
  kept?: readonly string[];
  /** The app keeps an Undo for it. */
  undo?: boolean;
  /** An unchecked checkbox offered next to the message (see openConfirmWithOption). */
  option?: string;
}

export interface ConfirmWithOption {
  confirmed: boolean;
  option: boolean;
}

const requestOf = (data: ConfirmDialogData): ConfirmRequest => ({
  question: data.title,
  confirmLabel: data.confirmLabel,
  ...(data.message ? { detail: data.message } : {}),
  ...(data.lost ? { lost: data.lost } : {}),
  ...(data.kept ? { kept: data.kept } : {}),
  ...(data.undo ? { undo: true } : {}),
  ...(data.option ? { option: data.option } : {}),
});

/** Opens the shared confirmation; emits true only on explicit confirmation. */
export function openConfirm(confirm: ConfirmService, data: ConfirmDialogData): Observable<boolean> {
  return from(confirm.ask(requestOf(data))).pipe(map((r) => r.confirmed));
}

/** Like openConfirm, with the optional checkbox of `data.option`. */
export function openConfirmWithOption(confirm: ConfirmService, data: ConfirmDialogData): Observable<ConfirmWithOption> {
  return from(confirm.ask(requestOf(data)));
}
