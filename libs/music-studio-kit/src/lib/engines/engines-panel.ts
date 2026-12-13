import { Injectable, inject } from '@angular/core';
import { LabWindowRef, LabWindowService } from '@lab/window-ui';

import { EnginesDialog } from './engines-dialog/engines-dialog';

const ID = 'engines';

/** Opens the Engines panel; there is one at a time, so a second press (or the link of another dialog) shows the one already open. */
@Injectable({ providedIn: 'root' })
export class EnginesPanel {
  private readonly windows = inject(LabWindowService);
  private ref: LabWindowRef | null = null;

  open(): LabWindowRef {
    if (this.ref) return this.ref;
    const ref = this.windows.open(EnginesDialog, { size: 'large', testid: ID, panelClass: 'studio-kit' });
    this.ref = ref;
    ref.afterClosed().subscribe(() => (this.ref = null));
    return ref;
  }
}
