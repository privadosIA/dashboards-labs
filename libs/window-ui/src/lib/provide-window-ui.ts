import { OVERLAY_DEFAULT_CONFIG } from '@angular/cdk/overlay';
import { EnvironmentProviders, InjectionToken, makeEnvironmentProviders } from '@angular/core';

import type { WindowLang } from './texts';

export interface WindowUiOptions {
  /** The language of the standard words of the window (the dashboard's own). */
  lang: WindowLang;
}

export const WINDOW_UI_LANG = new InjectionToken<WindowLang>('WINDOW_UI_LANG', { providedIn: 'root', factory: () => 'en' });

/**
 * Provide it once in a dashboard, with its language. Without it the window still works, in English. A window can also be given its own words (`maximizeLabel`, `restoreLabel`, `closeLabel`, `dragHint`).
 *
 * A native `<dialog>` is in the top layer, above every overlay of the CDK: a select, a menu or an autocomplete opened from inside a window would come out behind it. So this also asks the CDK to draw
 * its overlays as popovers, which are in the top layer too and, drawn later, above the window.
 */
export function provideWindowUi(options: WindowUiOptions): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: WINDOW_UI_LANG, useValue: options.lang },
    { provide: OVERLAY_DEFAULT_CONFIG, useValue: { usePopover: true } },
  ]);
}
