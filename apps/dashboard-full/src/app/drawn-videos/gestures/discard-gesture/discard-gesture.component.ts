import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ConfirmService } from '@lab/confirm-ui';
import { firstValueFrom } from 'rxjs';

import { openConfirm } from '../../../shared/confirm/open-confirm';
import { GestureJobStore } from '../gesture-job.store';

/** Lets go of the movement that waits, for who wants none of its attempts: it asks first, what was made cannot be had again. */
@Component({
  selector: 'app-drawn-discard-gesture',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatIconModule],
  templateUrl: './discard-gesture.component.html',
  styleUrl: './discard-gesture.component.scss',
})
export class DiscardGestureComponent {
  private readonly store = inject(GestureJobStore);
  private readonly confirm = inject(ConfirmService);

  protected async discard(): Promise<void> {
    const job = this.store.job();
    if (!job) return;
    const yes = await firstValueFrom(
      openConfirm(this.confirm, {
        title: $localize`:@@drawn.gesture.discardTitle:Discard the movement?`,
        ...(this.store.working() ? { message: $localize`:@@drawn.gesture.discardWorking:It is still being made: it is stopped.` } : {}),
        confirmLabel: $localize`:@@drawn.gesture.discardConfirm:Discard the movement`,
        destructive: true,
        lost: [$localize`:@@drawn.gesture.discardLost:What was made for “${job.say}:say:”`],
        kept: [$localize`:@@drawn.gesture.discardKept:The scene as it is, and the movements you kept`],
      }),
    );
    // another one may have been asked for while the question was open
    if (yes && this.store.job()?.id === job.id) await this.store.discard();
  }
}
