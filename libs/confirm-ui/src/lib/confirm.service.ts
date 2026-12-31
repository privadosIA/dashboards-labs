import { ApplicationRef, EnvironmentInjector, Injectable, createComponent, inject } from '@angular/core';

import { ConfirmModal } from './confirm-modal/confirm-modal';
import type { ConfirmRequest, ConfirmResult } from './confirm.model';

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Asks the person to confirm before something is deleted, in the one modal every dashboard shares. It answers `{ confirmed, option }`: `confirmed` only on an explicit yes (Cancel, Escape and a press outside
 * answer no), `option` whether the optional box was checked. Nothing is deleted by the service: whoever asks does it, only when `confirmed`.
 *
 * ```ts
 * const { confirmed } = await this.confirm.ask({ thing: project.name, noun: 'project', lost: ['every video, picture and song it made'] });
 * if (confirmed) await this.delete(project);
 * ```
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  private readonly app = inject(ApplicationRef);
  private readonly env = inject(EnvironmentInjector);

  ask(request: ConfirmRequest): Promise<ConfirmResult> {
    return new Promise((resolve) => {
      const opener = typeof document === 'undefined' ? null : document.activeElement;
      const container = opener instanceof HTMLElement ? (opener.closest('dialog, [role="dialog"], main, form, section') ?? document.body) : null;
      const ref = createComponent(ConfirmModal, { environmentInjector: this.env });
      ref.setInput('request', request);
      this.app.attachView(ref.hostView);
      document.body.appendChild(ref.location.nativeElement);
      const subscription = ref.instance.closed.subscribe((result) => {
        subscription.unsubscribe();
        this.app.detachView(ref.hostView);
        ref.destroy();
        // The platform gives the focus back to the control that opened it; when that control is gone (the thing was deleted) the nearest control of its container takes it.
        queueMicrotask(() => {
          const gone = !(opener instanceof HTMLElement) || !opener.isConnected;
          if (gone && (document.activeElement === document.body || document.activeElement === null)) container?.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
        });
        resolve(result);
      });
      ref.changeDetectorRef.detectChanges();
    });
  }
}
