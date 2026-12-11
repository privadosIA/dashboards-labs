import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonToggleModule } from '@angular/material/button-toggle';

import { EDIT_ENGINES, EditEngine, defaultEditEngine, editEngineHelp, editEngineLabel } from '../../editor/quality-tiers';

/**
 * The engine of Retouch: Ideogram 4.6, Fast (FLUX.1 Kontext) or Precise (Qwen-Image-Edit), with a line about what sets each apart.
 * With several engines installed it is a choice; with one it only says which engine it is. The engines it is given are the usable ones, so Ideogram is
 * among them only when it is ready, and then it is the one shown as the default.
 */
@Component({
  selector: 'app-edit-engine-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonToggleModule],
  templateUrl: './edit-engine-select.component.html',
  styleUrl: './edit-engine-select.component.scss',
})
export class EditEngineSelectComponent {
  /** The engines installed (and, where it matters, fitting the machine). */
  readonly engines = input<readonly EditEngine[]>([]);
  /** The engine in use; null shows the default one (Ideogram when it is ready, else the fast one). */
  readonly value = input<EditEngine | null>(null);
  /** Engines installed that the server says cannot run now, each with the reason as the server wrote it. */
  readonly unavailable = input<readonly { engine: EditEngine; reason: string }[]>([]);
  readonly testId = input('edit-engine');
  readonly picked = output<EditEngine>();

  protected readonly current = computed<EditEngine>(() => this.value() ?? defaultEditEngine(this.engines()));
  protected readonly choices = computed(() => EDIT_ENGINES.filter((e) => this.engines().includes(e)));
  protected readonly label = editEngineLabel;
  protected readonly help = editEngineHelp;
}
