import { InjectionToken } from '@angular/core';

import type { VideoclipPort } from './port';

/** The port the screens make the videoclip through. */
export const VIDEOCLIP = new InjectionToken<VideoclipPort>('VIDEOCLIP');
