import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { ConfirmService } from '@lab/confirm-ui';

import { LanguageService } from '../core/language';
import { textsFor } from '../core/texts';
import type { EditorPage } from './editor.page';

/** Leaving the editor with changes that are not saved asks first, through the shared confirmation. */
export const unsavedGuard: CanDeactivateFn<EditorPage> = async (page) => {
  if (!page.hasChanges()) return true;
  const t = textsFor(inject(LanguageService).lang).editor;
  return (await inject(ConfirmService).ask({ question: t.leaveAsk, confirmLabel: t.leaveLose })).confirmed;
};
