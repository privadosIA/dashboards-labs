import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../core/language';
import { textsFor, type StepId } from '../core/texts';
import { CastStep } from './cast-step/cast-step';
import { ChopStep } from './chop-step/chop-step';
import { ProjectStep } from './project-step/project-step';
import { PromptsStep } from './prompts-step/prompts-step';
import { RenderStep } from './render-step/render-step';
import { TreatmentStep } from './treatment-step/treatment-step';
import { VideoclipStore } from './videoclip.store';

/**
 * The page of one song: its videoclip, step by step. The song's triple (`project`, `track` and `variant`) is read from the route, so a host does not need to bind
 * route parameters to inputs; the inputs are for who draws the page by hand (and the tests).
 */
@Component({
  selector: 'lab-videoclip-page',
  imports: [CastStep, ChopStep, ProjectStep, PromptsStep, RenderStep, TreatmentStep, AutoAnimateDirective],
  providers: [VideoclipStore],
  templateUrl: './videoclip.page.html',
  styleUrl: './videoclip.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoclipPage {
  readonly project = input<string>();
  readonly track = input<string>();
  readonly variant = input<string | number>();
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly params = this.route ? toSignal(this.route.paramMap) : () => undefined;

  protected readonly store = inject(VideoclipStore);
  protected readonly t = textsFor(inject(LanguageService).lang);
  protected readonly steps = this.store.steps;
  protected readonly step = this.store.step;
  protected readonly label = computed(() => {
    const song = this.store.song();
    return song ? this.t.song(song.project, song.track, song.variant) : '';
  });
  /** What the open step waits for, if it cannot be done yet. */
  protected readonly need = computed(() => this.steps().find((s) => s.id === this.step())?.need ?? null);

  constructor() {
    // A different song (the route changed) is read again, from its first open step.
    effect(() => {
      const from = this.params();
      const project = this.project() ?? from?.get('project') ?? '';
      const track = this.track() ?? from?.get('track') ?? '';
      const variant = Number(this.variant() ?? from?.get('variant'));
      if (project && track && Number.isInteger(variant) && variant >= 0) this.store.open({ project, track, variant });
    });
  }

  protected go(id: StepId): void {
    this.store.go(id);
  }
}
