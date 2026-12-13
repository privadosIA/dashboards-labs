import { Injectable, inject } from '@angular/core';
import { LabWindowRef, LabWindowService } from '@lab/window-ui';

import { ConnectionDialog } from './connection-dialog/connection-dialog';

/** Opens the connection box from anywhere (the button, a call that answered 401), in the shared window. One at a time. */
@Injectable({ providedIn: 'root' })
export class ConnectionDialogService {
  private readonly windows = inject(LabWindowService);
  private ref: LabWindowRef<boolean> | null = null;

  open(): void {
    if (this.ref) return;
    this.ref = this.windows.open<boolean>(ConnectionDialog, { size: 'small', testid: 'connection' });
    this.ref.afterClosed().subscribe(() => (this.ref = null));
  }

  /** A call of the dashboard answered 401: the person can correct the token. */
  unauthorized(): void {
    this.open();
  }
}
