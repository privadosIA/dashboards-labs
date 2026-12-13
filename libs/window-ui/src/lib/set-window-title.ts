import { Signal, effect, inject } from '@angular/core';

import { LabWindowRef } from './window.model';

/**
 * Says the title of the window the component is in, from its constructor or a field: a text, or a signal when the title depends on what the component shows (the title follows it). It gives the title back,
 * so it can be kept in a field. Call it in an injection context, in a component opened with `LabWindowService`.
 *
 * ```ts
 * protected readonly windowTitle = setWindowTitle($localize`:@@licence.title:Licence`);
 * ```
 */
export function setWindowTitle<T extends string | Signal<string>>(title: T): T {
  const ref = inject(LabWindowRef);
  if (typeof title === 'string') ref.setTitle(title);
  else effect(() => ref.setTitle((title as Signal<string>)()));
  return title;
}
