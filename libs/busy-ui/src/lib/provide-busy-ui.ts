import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

import type { BusyLang } from './texts';

export interface BusyUiOptions {
  /** The language of the veil (the dashboard's own). */
  lang: BusyLang;
  /** How long a job runs before its veil is drawn, in milliseconds (the covered part is blocked from the first moment). */
  showAfter?: number;
  /** How long before "taking longer than usual", in milliseconds, for a job that gives no `expectedSeconds`. */
  slowAfter?: number;
  /** How long a drawn veil takes to fade out, in milliseconds. It blocks nothing while it does. */
  fadeOut?: number;
}

export interface BusyUiSettings {
  lang: BusyLang;
  showAfter: number;
  slowAfter: number;
  fadeOut: number;
}

export const BUSY_UI_DEFAULTS: BusyUiSettings = { lang: 'en', showAfter: 300, slowAfter: 20_000, fadeOut: 200 };

export const BUSY_UI_OPTIONS = new InjectionToken<BusyUiSettings>('BUSY_UI_OPTIONS', { providedIn: 'root', factory: () => BUSY_UI_DEFAULTS });

/**
 * Provide it once in a dashboard, with its language. Without it the layer still works (the texts are in English): the jobs are tracked and a scope still makes its content
 * inert, so a kit tested on its own keeps its behavior.
 */
export function provideBusyUi(options: BusyUiOptions): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: BUSY_UI_OPTIONS, useValue: { ...BUSY_UI_DEFAULTS, ...options } }]);
}
