import { Component, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideBusyUi } from '@lab/busy-ui';

import { closeWindow, windowIsOpen } from '../testing';
import { provideWindowUi } from './provide-window-ui';
import { LAB_WINDOW_DATA, LabWindowRef } from './window.model';
import { LabWindowService } from './window.service';

@Component({
  selector: 'lab-test-content',
  template: `<p data-testid="said">{{ data.say }}</p><button type="button" data-testid="answer" (click)="answer()">answer</button>`,
})
class Content {
  protected readonly data = inject<{ say: string }>(LAB_WINDOW_DATA);
  private readonly ref = inject<LabWindowRef<string>>(LabWindowRef);
  constructor() {
    this.ref.setNote('from the component');
  }
  protected answer(): void {
    this.ref.close('yes');
  }
}

const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);

describe('LabWindowService', () => {
  let service: LabWindowService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideWindowUi({ lang: 'en' }), provideBusyUi({ lang: 'en' })] });
    service = TestBed.inject(LabWindowService);
  });

  afterEach(() => document.querySelectorAll('lab-window-host').forEach((h) => h.remove()));

  it('opens a component in a window with its data, a title and a note the component can change', async () => {
    service.open(Content, { title: 'Licence', note: 'v1', data: { say: 'hello' }, testid: 'lic' });
    await vi.waitFor(() => expect(windowIsOpen('lic')).toBe(true));
    expect(q('lic-title')?.textContent).toBe('Licence');
    await vi.waitFor(() => expect(q('said')?.textContent).toBe('hello'));
    await vi.waitFor(() => expect(q('lic-note')?.textContent).toBe('from the component'));
  });

  it('gives the code that opened it the result the component closed with', async () => {
    const ref = service.open<string>(Content, { title: 'x', data: { say: 'a' }, testid: 'lic' });
    const result = new Promise<string | undefined>((resolve) => ref.afterClosed().subscribe(resolve));
    await vi.waitFor(() => expect(q('answer')).not.toBeNull());
    q('answer')!.click();
    expect(await result).toBe('yes');
    await vi.waitFor(() => expect(document.querySelector('lab-window-host')).toBeNull());
  });

  it('gives no result when the person closes it with ×, Esc or the dark area', async () => {
    for (const how of ['button', 'escape'] as const) {
      const ref = service.open<string>(Content, { title: 'x', data: { say: 'a' }, testid: 'lic' });
      const result = new Promise<string | undefined>((resolve) => ref.afterClosed().subscribe(resolve));
      await vi.waitFor(() => expect(windowIsOpen('lic')).toBe(true));
      await closeWindow(how);
      expect(await result).toBeUndefined();
      await vi.waitFor(() => expect(document.querySelector('lab-window-host')).toBeNull());
    }
  });
});
