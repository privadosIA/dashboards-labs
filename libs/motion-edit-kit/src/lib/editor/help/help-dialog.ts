import { ChangeDetectionStrategy, Component, inject, model } from '@angular/core';
import { LabWindow } from '@lab/window-ui';

import { LanguageService } from '../../core/language';
import { textsFor } from '../../core/texts';

/** The keyboard and mouse shortcuts of the editor in a window of their own: it opens with ? and closes with Esc, the × or a click outside. */
@Component({
  selector: 'app-help-dialog',
  imports: [LabWindow],
  templateUrl: './help-dialog.html',
  styleUrl: './help-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HelpDialog {
  readonly open = model(false);
  protected readonly t = textsFor(inject(LanguageService).lang).help;
  protected readonly tv = textsFor(inject(LanguageService).lang).vector;

}
