import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { LabWindow } from '@lab/window-ui';

/**
 * A window for a panel that does not fit on the page. The content is projected and stays mounted while the window is closed, so a panel that is working
 * (scenes being written, a review running) keeps going. It is the shared window (`@lab/window-ui`): it moves by its bar, resizes by its corner, maximizes
 * and closes with the X, Esc or a click on the dark area.
 */
@Component({
  selector: 'app-panel-modal',
  imports: [LabWindow],
  templateUrl: './panel-modal.html',
  styleUrl: './panel-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PanelModal {
  readonly open = model(false);
  readonly title = input.required<string>();
  readonly closeLabel = input.required<string>();
  readonly testid = input('panel-modal');
}
