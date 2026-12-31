import { OverlayContainer } from '@angular/cdk/overlay';
import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideBusyUi } from '@lab/busy-ui';

import { closeWindow, openWindows, windowIsOpen } from '../../testing';
import { provideWindowUi } from '../provide-window-ui';
import { LabWindow } from './window';

@Component({
  selector: 'lab-test-host',
  imports: [LabWindow],
  template: `
    <button type="button" data-testid="opener" (click)="open.set(true)">open</button>
    <lab-window [open]="open()" [title]="title()" [note]="note()" [size]="size()" [startMaximized]="maximized" testid="win" [scoped]="scoped()" (closed)="closes = closes + 1; open.set(false)">
      <p data-testid="inside">inside</p>
      <button labWindowFooter type="button" data-testid="foot">Save</button>
    </lab-window>
  `,
})
class Host {
  readonly open = signal(true);
  readonly title = signal('Adjust piece 3');
  readonly note = signal('54 s – 1:01');
  readonly size = signal<'small' | 'medium' | 'large'>('medium');
  readonly scoped = signal(false);
  closes = 0;
  maximized = false;
}

const q = <T extends HTMLElement = HTMLElement>(id: string): T | null => document.querySelector<T>(`[data-testid="${id}"]`);

function setup(lang: 'en' | 'es' = 'en', over: { maximized?: boolean } = {}) {
  TestBed.configureTestingModule({ providers: [provideWindowUi({ lang }), provideBusyUi({ lang })] });
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.maximized = !!over.maximized;
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  return fixture;
}

/** A pointer event with what the window reads (jsdom has no layout: the box is given). */
const pointer = (type: string, init: { x?: number; y?: number; button?: number } = {}): MouseEvent =>
  new MouseEvent(type, { bubbles: true, clientX: init.x ?? 0, clientY: init.y ?? 0, button: init.button ?? 0 });

const box = (el: HTMLElement, rect: { left: number; top: number; width: number; height: number }): void => {
  el.getBoundingClientRect = () => ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top, toJSON: () => ({}) }) as DOMRect;
};

describe('LabWindow', () => {
  afterEach(() => document.body.replaceChildren());

  it('has a bar with the title and the note, a body and a footer', () => {
    setup();
    expect(windowIsOpen('win')).toBe(true);
    expect(q('win-title')?.textContent).toBe('Adjust piece 3');
    expect(q('win-note')?.textContent).toBe('54 s – 1:01');
    expect(q('inside')).not.toBeNull();
    expect(q('win')?.querySelector('footer button')?.textContent).toBe('Save');
  });

  it('shows the title alone when there is no note', () => {
    const f = setup();
    f.componentInstance.note.set('');
    f.detectChanges();
    expect(q('win-title')).not.toBeNull();
    expect(q('win-note')).toBeNull();
  });

  it('opens with the size it asks for', () => {
    const f = setup();
    f.componentInstance.size.set('large');
    f.detectChanges();
    expect(q('win')?.classList.contains('modal--large')).toBe(true);
  });

  it('opens filling the screen when it is asked to, and restores to its size', () => {
    const f = setup('en', { maximized: true });
    expect(q('win')?.classList.contains('modal--max')).toBe(true);
    q<HTMLButtonElement>('win-maximize')!.click();
    f.detectChanges();
    expect(q('win')?.classList.contains('modal--max')).toBe(false);
    expect(q('win')?.classList.contains('modal--medium')).toBe(true);
  });

  it('maximizes with the button and restores, saying whether it is pressed', () => {
    const f = setup();
    const max = q<HTMLButtonElement>('win-maximize')!;
    expect(max.getAttribute('aria-pressed')).toBe('false');
    max.click();
    f.detectChanges();
    expect(q('win')?.classList.contains('modal--max')).toBe(true);
    expect(max.getAttribute('aria-pressed')).toBe('true');
    expect(max.getAttribute('aria-label')).toBe('Restore the size of the window');
    max.click();
    f.detectChanges();
    expect(q('win')?.classList.contains('modal--max')).toBe(false);
  });

  it('maximizes and restores with a double click on the bar, but not on a button', () => {
    const f = setup();
    q('win-bar')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    f.detectChanges();
    expect(q('win')?.classList.contains('modal--max')).toBe(true);
    q('win-bar')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    f.detectChanges();
    expect(q('win')?.classList.contains('modal--max')).toBe(false);
    q('win-maximize')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    f.detectChanges();
    expect(q('win')?.classList.contains('modal--max')).toBe(false);
  });

  it('moves by the bar and keeps part of the bar on the screen', () => {
    const f = setup();
    const dialog = q<HTMLDialogElement>('win')!;
    box(dialog, { left: 100, top: 50, width: 400, height: 300 });
    q('win-bar')!.dispatchEvent(pointer('pointerdown', { x: 150, y: 60 }));
    q('win-bar')!.dispatchEvent(pointer('pointermove', { x: 250, y: 100 }));
    expect(dialog.style.left).toBe('200px');
    expect(dialog.style.top).toBe('90px');
    // far beyond the edge of the screen: part of the bar stays
    q('win-bar')!.dispatchEvent(pointer('pointermove', { x: 99999, y: 99999 }));
    expect(parseInt(dialog.style.left, 10)).toBeLessThan(globalThis.innerWidth);
    expect(parseInt(dialog.style.top, 10)).toBeLessThanOrEqual(globalThis.innerHeight - 48);
    q('win-bar')!.dispatchEvent(pointer('pointerup'));
    f.detectChanges();
  });

  it('does not move when a button of the bar is pressed, nor while maximized', () => {
    const f = setup();
    const dialog = q<HTMLDialogElement>('win')!;
    box(dialog, { left: 100, top: 50, width: 400, height: 300 });
    q('win-close')!.dispatchEvent(pointer('pointerdown', { x: 150, y: 60 }));
    q('win-bar')!.dispatchEvent(pointer('pointermove', { x: 250, y: 100 }));
    expect(dialog.style.left).not.toBe('200px');
    q('win-maximize')!.click();
    f.detectChanges();
    q('win-bar')!.dispatchEvent(pointer('pointerdown', { x: 150, y: 60 }));
    q('win-bar')!.dispatchEvent(pointer('pointermove', { x: 250, y: 100 }));
    expect(dialog.style.left).not.toBe('200px');
  });

  it('closes with the × and says so once', async () => {
    const f = setup();
    await closeWindow('button');
    expect(windowIsOpen()).toBe(false);
    expect(f.componentInstance.closes).toBe(1);
  });

  it('closes with Esc', async () => {
    const f = setup();
    await closeWindow('escape');
    expect(windowIsOpen()).toBe(false);
    expect(f.componentInstance.closes).toBe(1);
  });

  it('closes with a press and a click on the dark area, but not when the press began on the window', () => {
    const f = setup();
    const dialog = q<HTMLDialogElement>('win')!;
    box(dialog, { left: 100, top: 100, width: 400, height: 300 });
    // a press on the window that ends (click) over the dark area: a resize or a move, it stays open
    q('inside')!.dispatchEvent(pointer('pointerdown', { x: 200, y: 200 }));
    dialog.dispatchEvent(pointer('click', { x: 10, y: 10 }));
    expect(windowIsOpen('win')).toBe(true);
    // a press and a click on the dark area
    dialog.dispatchEvent(pointer('pointerdown', { x: 10, y: 10 }));
    dialog.dispatchEvent(pointer('click', { x: 10, y: 10 }));
    f.detectChanges();
    expect(windowIsOpen('win')).toBe(false);
  });

  it('opens again clean: not maximized, not moved', () => {
    const f = setup();
    const dialog = q<HTMLDialogElement>('win')!;
    dialog.style.left = '33px';
    q('win-maximize')!.click();
    f.detectChanges();
    f.componentInstance.open.set(false);
    f.detectChanges();
    expect(windowIsOpen()).toBe(false);
    f.componentInstance.open.set(true);
    f.detectChanges();
    expect(windowIsOpen('win')).toBe(true);
    expect(q('win')?.classList.contains('modal--max')).toBe(false);
    expect(dialog.style.left).toBe('');
  });

  it('says its words in Spanish when the dashboard is Spanish', () => {
    setup('es');
    expect(q('win-close')?.getAttribute('aria-label')).toBe('Cerrar');
    expect(q('win-maximize')?.getAttribute('aria-label')).toBe('Maximizar la ventana');
  });

  it('is announced as a dialog named by its title', () => {
    setup();
    expect(q('win')?.getAttribute('aria-label')).toBe('Adjust piece 3');
  });

  it('holds the container of the CDK overlays while it is open, so a select or a dialog opened from inside can be pressed, and gives it back', async () => {
    const f = setup();
    await f.whenStable();
    const overlays = TestBed.inject(OverlayContainer).getContainerElement();
    expect(q('win')!.contains(overlays)).toBe(true);
    await closeWindow('button');
    expect(overlays.parentElement).toBe(document.body);
  });

  it('is a busy scope only when it says so, and the scope is reachable', () => {
    const f = setup();
    expect(q('win')?.querySelector('lab-busy-scope')).toBeNull();
    f.componentInstance.scoped.set(true);
    f.detectChanges();
    expect(q('win')?.querySelector('lab-busy-scope')).not.toBeNull();
    expect(openWindows().length).toBe(1);
  });
});

// keeps the unused-import linter honest about `inject`
void inject;
