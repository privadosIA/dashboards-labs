import { ConfirmService, type ConfirmRequest } from '@lab/confirm-ui';
import { from, map, type Observable } from 'rxjs';

/** What a confirmation of this kit says, in the words of the screen that asks: the question, a sentence under it and the button that goes ahead. */
export interface ConfirmData {
  readonly title: string;
  readonly message: string;
  /** The button that goes ahead: it says what it does. */
  readonly action: string;
}

const requestOf = (data: ConfirmData): ConfirmRequest => ({ question: data.title, ...(data.message ? { detail: data.message } : {}), confirmLabel: data.action });

/** Asks through the one shared confirmation (`@lab/confirm-ui`): emits true only on an explicit yes. */
export function askConfirm(confirm: ConfirmService, data: ConfirmData): Observable<boolean> {
  return from(confirm.ask(requestOf(data))).pipe(map((r) => r.confirmed));
}
