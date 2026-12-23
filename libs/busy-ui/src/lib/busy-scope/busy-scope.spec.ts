import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';

import { BusyService } from '../busy.service';
import { provideBusyUi } from '../provide-busy-ui';
import { BusyScope } from './busy-scope';

@Component({
  imports: [BusyScope],
  template: `
    <lab-busy-scope [page]="true">
      <button data-testid="inside" type="button" (click)="pressed.set(pressed() + 1)">Press</button>
      @if (windowOpen()) {
        <lab-busy-scope data-testid="window"><button data-testid="in-window" type="button">In window</button></lab-busy-scope>
      }
    </lab-busy-scope>
  `,
})
class Host {
  readonly pressed = signal(0);
  readonly windowOpen = signal(true);
}

describe('lab-busy-scope', () => {
  let fixture: ComponentFixture<Host>;
  let busy: BusyService;
  let root: HTMLElement;

  const q = (id: string): HTMLElement | null => root.querySelector(`[data-testid="${id}"]`);
  const content = (scope: Element): HTMLElement => scope.querySelector(':scope > [data-testid="busy-content"]') as HTMLElement;
  const pageContent = (): HTMLElement => content(root.querySelector('lab-busy-scope') as Element);
  const veil = (): HTMLElement | null => root.querySelector('[data-testid="busy-veil"]');
  const settle = async (ms = 0): Promise<void> => {
    await vi.advanceTimersByTimeAsync(ms);
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  };

  function mount(lang: 'es' | 'en' = 'en') {
    TestBed.configureTestingModule({ providers: [provideBusyUi({ lang })] });
    fixture = TestBed.createComponent(Host);
    busy = TestBed.inject(BusyService);
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    // Reduced motion: the looping indicator is still, so no animation runs in the test.
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined }));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is open to everything while nothing runs', () => {
    mount();
    expect(pageContent().hasAttribute('inert')).toBe(false);
    expect(pageContent().hasAttribute('aria-busy')).toBe(false);
    expect(veil()).toBeNull();
  });

  it('makes its content inert from the first moment, and draws no veil before the delay', async () => {
    mount();
    busy.start({ label: 'Chopping the song…' });
    await settle();
    expect(pageContent().hasAttribute('inert')).toBe(true);
    expect(pageContent().getAttribute('aria-busy')).toBe('true');
    expect(veil()).toBeNull();
    await settle(299);
    expect(veil()).toBeNull();
    await settle(2);
    expect(veil()).not.toBeNull();
    expect(q('busy-label')?.textContent).toContain('Chopping the song…');
  });

  it('draws nothing for a job that ends quickly, and the content is usable the moment it ends', async () => {
    mount();
    const job = busy.start({ label: 'Quick' });
    await settle(100);
    expect(pageContent().hasAttribute('inert')).toBe(true);
    job.end();
    await settle();
    expect(pageContent().hasAttribute('inert')).toBe(false);
    await settle(1000);
    expect(veil()).toBeNull();
  });

  it('fades a drawn veil out without blocking anything, and removes it after the fade', async () => {
    mount();
    const job = busy.start({ label: 'Slow' });
    await settle(400);
    expect(veil()).not.toBeNull();
    job.end();
    await settle();
    expect(pageContent().hasAttribute('inert')).toBe(false);
    expect(veil()?.classList.contains('veil--leaving')).toBe(true);
    await settle(250);
    expect(veil()).toBeNull();
  });

  it('keeps one veil and the content inert while there are two jobs, saying what the most recent one does', async () => {
    mount();
    const first = busy.start({ label: 'First' });
    const second = busy.start({ label: 'Second' });
    await settle(400);
    expect(q('busy-label')?.textContent).toContain('Second');
    second.end();
    await settle();
    expect(pageContent().hasAttribute('inert')).toBe(true);
    expect(q('busy-label')?.textContent).toContain('First');
    first.end();
    await settle();
    expect(pageContent().hasAttribute('inert')).toBe(false);
  });

  it('veils a window on its own and leaves the page below usable', async () => {
    mount();
    const win = root.querySelector('[data-testid="window"]') as Element;
    const scopes = Array.from(root.querySelectorAll('lab-busy-scope'));
    expect(scopes.length).toBe(2);
    // the window's scope registers after the page's: the job names it through the service's scopes
    const handle = busy.start({ label: 'In the window', scope: (fixture.debugElement.queryAll((d) => d.name === 'lab-busy-scope')[1].componentInstance as never) });
    await settle(400);
    expect(content(win).hasAttribute('inert')).toBe(true);
    expect(content(scopes[0]).hasAttribute('inert')).toBe(false);
    expect(win.querySelector('[data-testid="busy-veil"]')).not.toBeNull();
    handle.end();
    await settle();
    expect(content(win).hasAttribute('inert')).toBe(false);
  });

  it('says what is being done to a screen reader at once and that it is done at the end', async () => {
    mount();
    // the page scope's live region is the last in the document (the window's, inside it, comes first)
    const live = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="busy-live"]')).at(-1)!;
    expect(live.getAttribute('role')).toBe('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    const job = busy.start({ label: 'Hearing the words…' });
    await settle();
    expect(live.textContent).toBe('Hearing the words…');
    job.end();
    await settle();
    expect(live.textContent).toBe('Done.');
  });

  it('says how a job ended when its owner says it, instead of "Done.": a job that failed or was cancelled is not done', async () => {
    mount();
    const live = Array.from(root.querySelectorAll<HTMLElement>('[data-testid="busy-live"]')).at(-1)!;
    const job = busy.start({ label: 'Making the song…' });
    await settle();
    job.end('Morning failed: out of memory.');
    await settle();
    expect(live.textContent).toBe('Morning failed: out of memory.');
    // the next job that ends with nothing to say is done again
    busy.start({ label: 'Mixing…' }).end();
    await settle();
    expect(live.textContent).toBe('Done.');
  });

  it('shows Cancel for a job the server can stop, and asks the server when it is pressed', async () => {
    mount();
    const ask = vi.fn(() => new Promise<void>(() => undefined));
    busy.start({ label: 'Rendering…', cancel: { kind: 'server', run: ask } });
    await settle(400);
    const button = q('busy-cancel') as HTMLButtonElement;
    expect(button.textContent?.trim()).toBe('Cancel');
    expect(q('busy-abort-hint')).toBeNull();
    button.click();
    await settle();
    expect(ask).toHaveBeenCalledTimes(1);
    expect((q('busy-cancel') as HTMLButtonElement).textContent?.trim()).toBe('Cancelling…');
    expect((q('busy-cancel') as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows Stop waiting, with what it does, for a job the server cannot stop, and abandons it', async () => {
    mount();
    const then = vi.fn();
    const source = new Subject<number>();
    busy.run({ label: 'Chopping…', cancel: { kind: 'abort', then } }, source).subscribe();
    await settle(400);
    expect((q('busy-cancel') as HTMLButtonElement).textContent?.trim()).toBe('Stop waiting');
    expect(q('busy-abort-hint')?.textContent).toContain('may still finish it');
    (q('busy-cancel') as HTMLButtonElement).click();
    await settle();
    expect(then).toHaveBeenCalledTimes(1);
    expect(source.observed).toBe(false);
    expect(pageContent().hasAttribute('inert')).toBe(false);
  });

  it('shows no button for a job that can be ended in neither way', async () => {
    mount();
    busy.start({ label: 'Installing the driver…' });
    await settle(400);
    expect(q('busy-cancel')).toBeNull();
  });

  it('shows the refusal of a cancel and keeps the job', async () => {
    mount();
    busy.start({ label: 'Rendering…', cancel: { kind: 'server', run: () => Promise.reject(new Error('already finished')) } });
    await settle(400);
    (q('busy-cancel') as HTMLButtonElement).click();
    await settle();
    expect(q('busy-cancel-failure')?.textContent).toContain('already finished');
    expect(pageContent().hasAttribute('inert')).toBe(true);
    expect((q('busy-cancel') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says "taking longer than usual" after a while without taking the button away', async () => {
    mount();
    busy.start({ label: 'Hearing…', expectedSeconds: 2, cancel: { kind: 'abort' } });
    await settle(400);
    expect(q('busy-slow')).toBeNull();
    await settle(3000);
    expect(q('busy-slow')?.textContent).toContain('longer than usual');
    expect(q('busy-cancel')).not.toBeNull();
  });

  it('shows the progress when the job gives it, and not before', async () => {
    mount();
    const job = busy.start({ label: 'Writing the prompts…' });
    await settle(400);
    expect(q('busy-progress')).toBeNull();
    job.update({ progress: { done: 3, of: 8 } });
    await settle();
    const bar = q('busy-progress') as HTMLProgressElement;
    expect([bar.value, bar.max]).toEqual([3, 8]);
    expect(q('busy-veil')?.textContent).toContain('3 of 8');
  });

  it('takes the focus when it is drawn (the button when there is one) and gives it back to the control that had it', async () => {
    mount();
    const button = q('inside') as HTMLButtonElement;
    button.focus();
    const job = busy.start({ label: 'Chopping…', cancel: { kind: 'abort' } });
    await settle(400);
    expect(document.activeElement).toBe(q('busy-cancel'));
    job.end();
    await settle(300);
    expect(document.activeElement).toBe(button);
  });

  it('takes the focus to the card when there is no button', async () => {
    mount();
    busy.start({ label: 'Installing…' });
    await settle(400);
    expect(document.activeElement).toBe(q('busy-card'));
  });

  it('goes to the first control of the scope when the one that had the focus is gone', async () => {
    mount();
    const gone = q('in-window') as HTMLButtonElement;
    gone.focus();
    const job = busy.start({ label: 'Deleting…' });
    await settle(400);
    fixture.componentInstance.windowOpen.set(false);
    fixture.detectChanges();
    job.end();
    await settle(300);
    expect(document.activeElement).toBe(q('inside'));
  });

  it('shows a still indicator when the system asks for reduced motion', async () => {
    mount();
    busy.start({ label: 'Working…' });
    await settle(400);
    const bars = Array.from(root.querySelectorAll<HTMLElement>('.bar'));
    expect(bars.length).toBeGreaterThan(0);
    expect(bars.every((b) => b.style.transform === 'scaleY(0.6)')).toBe(true);
  });

  it('speaks Spanish when the dashboard does', async () => {
    mount('es');
    busy.start({ label: 'Troceando la canción…', cancel: { kind: 'abort' } });
    await settle(400);
    expect((q('busy-cancel') as HTMLButtonElement).textContent?.trim()).toBe('Dejar de esperar');
    expect(q('busy-abort-hint')?.textContent).toContain('puede seguir');
  });

  it('ends its jobs when it is destroyed', async () => {
    mount();
    busy.start({ label: 'Working…' });
    await settle();
    expect(busy.running()).toBe(1);
    fixture.destroy();
    expect(busy.running()).toBe(0);
  });
});
