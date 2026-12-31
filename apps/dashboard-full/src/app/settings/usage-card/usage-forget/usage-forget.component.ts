import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmService } from '@lab/confirm-ui';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

import { openConfirm } from '../../../shared/confirm/open-confirm';
import { UsageStore } from '../usage.store';

/** Forgets the calls made before a day. The day starts empty, so nothing is forgotten by accident, and the confirmation says the date and that it cannot be undone. */
@Component({
  selector: 'app-usage-forget',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  templateUrl: './usage-forget.component.html',
  styleUrl: './usage-forget.component.scss',
})
export class UsageForgetComponent {
  private readonly store = inject(UsageStore);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(ConfirmService);

  protected readonly day = signal('');
  protected readonly busy = signal(false);

  protected forget(): void {
    const before = this.day();
    if (!before || this.busy()) return;
    openConfirm(this.confirm, {
      title: $localize`:@@usage.forget.title:Forget the calls before ${before}:day:`,
      message: $localize`:@@usage.forget.message:The calls made before ${before}:day: will be deleted for good, and their costs and tokens will disappear from the report. The day itself stays. This cannot be undone.`,
      confirmLabel: $localize`:@@usage.forget.confirm:Forget them`,
      destructive: true,
    }).subscribe((yes) => {
      if (!yes) return;
      this.busy.set(true);
      this.store.forget(before).subscribe({
        next: ({ deleted }) => {
          this.busy.set(false);
          this.day.set('');
          this.store.notice.set({ kind: 'info', text: $localize`:@@usage.forget.done:${deleted}:count: calls were forgotten.` });
          this.store.refresh(true);
        },
        error: () => {
          this.busy.set(false);
          this.store.notice.set({ kind: 'error', text: $localize`:@@usage.forget.failed:The calls could not be forgotten.` });
        },
      });
    });
  }
}
