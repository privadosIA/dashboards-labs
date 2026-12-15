import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AutoAnimateDirective } from '@lab/motion-ui';

import { LanguageService } from '../../../core/language';
import { textsFor } from '../../../core/texts';
import type { GpuPlan } from '../../../port/model';

/** What a card does in the plan: animates the videos, draws the pictures, takes whole scenes, or is left out. */
type Role = 'animates' | 'draws' | 'takes' | 'out';

const ICON: Record<Role, string> = { animates: 'movie', draws: 'brush', takes: 'view_module', out: 'block' };

/** The plan the server says a run would get: its mode, its reason, its warnings and what each card would do. It only shows: nothing here starts a run. */
@Component({
  selector: 'lab-gpu-plan',
  imports: [MatIconModule, AutoAnimateDirective],
  templateUrl: './gpu-plan.html',
  styleUrl: './gpu-plan.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GpuPlanView {
  readonly plan = input.required<GpuPlan>();
  /** The person chose cards by hand, so the run will use those whatever the plan says. */
  readonly handPicked = input(false);
  /** The person asks to read the plan again. */
  readonly refresh = output<void>();

  private readonly lang = inject(LanguageService).lang;
  protected readonly t = textsFor(this.lang).render.gpuPlan;

  protected readonly rows = computed(() => {
    const plan = this.plan();
    const t = this.t;
    const label: Record<Role, string> = { animates: t.animates, draws: t.draws, takes: t.takes, out: t.leftOut };
    return plan.cardStates.map((c) => {
      const index = String(c.index);
      const used = !c.busy && plan.cards.includes(index);
      const role: Role = !used || plan.mode === 'none' ? 'out' : plan.mode === 'phase' ? (plan.animate.includes(index) ? 'animates' : 'draws') : 'takes';
      return {
        index: c.index,
        name: t.card(c.index),
        role,
        icon: ICON[role],
        action: label[role],
        busy: c.busy,
        memory: t.memory((c.freeVramMb / 1024).toFixed(1), (c.totalVramMb / 1024).toFixed(0)),
        time: c.speedFactor !== undefined ? t.time(c.speedFactor) : '',
      };
    });
  });
}
