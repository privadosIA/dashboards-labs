import { AfterViewInit, ChangeDetectionStrategy, Component, Injector, Type, ViewContainerRef, afterNextRender, inject, input, output, viewChild } from '@angular/core';

import { LabWindow } from '../window/window';
import { LAB_WINDOW_DATA, LabWindowRef, type LabWindowOptions } from '../window.model';

/**
 * Draws a component inside a `lab-window` for `LabWindowService`: the component is created in the body with its data and its handle. Use the service, not this component.
 */
@Component({
  selector: 'lab-window-host',
  imports: [LabWindow],
  templateUrl: './window-host.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabWindowHost implements AfterViewInit {
  readonly component = input.required<Type<unknown>>();
  readonly options = input.required<LabWindowOptions>();
  readonly ref = input.required<LabWindowRef>();
  /** The dialog closed: the service takes the window out of the page. */
  readonly ended = output<void>();

  private readonly slot = viewChild.required('slot', { read: ViewContainerRef });
  private readonly window = viewChild.required(LabWindow);
  private readonly injector = inject(Injector);

  constructor() {
    afterNextRender(() => {
      const ref = this.ref();
      const options = this.options();
      const injector = Injector.create({
        providers: [
          { provide: LAB_WINDOW_DATA, useValue: options.data },
          { provide: LabWindowRef, useValue: ref },
        ],
        parent: options.injector ?? this.injector,
      });
      ref.componentInstance = this.slot().createComponent(this.component(), { injector }).instance;
    });
  }

  /** The handle can close the window from the moment the host is drawn (a second window may replace this one at once). */
  ngAfterViewInit(): void {
    this.ref().closer = () => this.window().close();
  }

  protected finish(): void {
    this.ref().finish();
    this.ended.emit();
  }
}
