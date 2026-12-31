import { ApplicationRef, EnvironmentInjector, Injectable, Type, createComponent, inject } from '@angular/core';

import { LabWindowHost } from './window-host/window-host';
import { LabWindowRef, type LabWindowOptions } from './window.model';

/**
 * Opens a component in the window: the component gets its data with `inject(LAB_WINDOW_DATA)` and closes the window with `inject(LabWindowRef).close(result)`; the code that opened it reads the result from
 * `afterClosed()`. It is what a `MatDialog.open(Component, { data })` was, in the one window every dashboard shares.
 *
 * ```ts
 * const ref = this.windows.open(LicenceDialog, { title: 'Licence', size: 'large', data: { entry } });
 * ref.afterClosed().subscribe((accepted) => …);
 * ```
 */
@Injectable({ providedIn: 'root' })
export class LabWindowService {
  private readonly app = inject(ApplicationRef);
  private readonly env = inject(EnvironmentInjector);

  open<R = unknown, D = unknown>(component: Type<unknown>, options: LabWindowOptions<D>): LabWindowRef<R> {
    const ref = new LabWindowRef<R>();
    ref.setTitle(options.title ?? '');
    ref.setNote(options.note ?? '');
    const host = createComponent(LabWindowHost, { environmentInjector: this.env });
    host.setInput('component', component);
    host.setInput('options', options);
    host.setInput('ref', ref);
    this.app.attachView(host.hostView);
    document.body.appendChild(host.location.nativeElement);
    const subscription = host.instance.ended.subscribe(() => {
      subscription.unsubscribe();
      this.app.detachView(host.hostView);
      host.destroy();
    });
    host.changeDetectorRef.detectChanges();
    return ref;
  }
}
