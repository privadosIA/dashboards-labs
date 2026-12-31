import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

import type { ConfirmLang } from './texts';

export interface ConfirmUiOptions {
  /** The language of the standard words of the confirmation (the dashboard's own). */
  lang: ConfirmLang;
}

export const CONFIRM_UI_LANG = new InjectionToken<ConfirmLang>('CONFIRM_UI_LANG', { providedIn: 'root', factory: () => 'en' });

/**
 * Provide it once in a dashboard, with its language. Without it the confirmation still works, in English.
 */
export function provideConfirmUi(options: ConfirmUiOptions): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: CONFIRM_UI_LANG, useValue: options.lang }]);
}
