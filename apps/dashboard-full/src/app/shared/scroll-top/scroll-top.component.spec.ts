import { CUSTOM_ELEMENTS_SCHEMA, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ScrollTopComponent } from './scroll-top.component';

@Component({
  imports: [ScrollTopComponent],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
  template: `<mat-sidenav-content data-testid="scroller" style="display:block;overflow:auto;height:100px"><div style="height:2000px"></div><app-scroll-top /></mat-sidenav-content>`,
})
class HostComponent {}

async function mount() {
  TestBed.resetTestingModule();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const scroller = el.querySelector('[data-testid=scroller]') as HTMLElement;
  const button = () => el.querySelector('[data-testid=scroll-top]') as HTMLButtonElement;
  const scrollTo = async (top: number) => {
    scroller.scrollTop = top;
    scroller.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, scroller, button, scrollTo };
}

describe('ScrollTopComponent', () => {
  const original = globalThis.matchMedia;
  /** The test browser has no `matchMedia`: say whether the person asked for reduced motion. */
  const reduceMotion = (matches: boolean) => {
    globalThis.matchMedia = (() => ({ matches })) as unknown as typeof globalThis.matchMedia;
  };
  afterEach(() => {
    globalThis.matchMedia = original;
  });

  it('is hidden, and out of the tab order, until the page is scrolled down', async () => {
    const { button, scrollTo } = await mount();
    expect(button().classList.contains('top--shown')).toBe(false);
    expect(button().hasAttribute('inert')).toBe(true);
    expect(button().getAttribute('aria-hidden')).toBe('true');
    await scrollTo(100);
    expect(button().classList.contains('top--shown')).toBe(false);
    await scrollTo(800);
    expect(button().classList.contains('top--shown')).toBe(true);
    expect(button().hasAttribute('inert')).toBe(false);
    expect(button().getAttribute('aria-hidden')).toBeNull();
  });

  it('goes away again when the person is back near the top', async () => {
    const { button, scrollTo } = await mount();
    await scrollTo(800);
    await scrollTo(10);
    expect(button().classList.contains('top--shown')).toBe(false);
  });

  it('scrolls the page to the top, smoothly, when it is pressed', async () => {
    const { scroller, button, scrollTo } = await mount();
    await scrollTo(800);
    const to = vi.fn();
    scroller.scrollTo = to as unknown as typeof scroller.scrollTo;
    reduceMotion(false);
    button().click();
    expect(to).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });
  });

  it('does not animate the jump when the person prefers reduced motion', async () => {
    const { scroller, button, scrollTo } = await mount();
    await scrollTo(800);
    const to = vi.fn();
    scroller.scrollTo = to as unknown as typeof scroller.scrollTo;
    reduceMotion(true);
    button().click();
    expect(to).toHaveBeenCalledWith({ top: 0, behavior: 'auto' });
  });

  it('has an accessible name', async () => {
    const { button } = await mount();
    expect(button().getAttribute('aria-label')).toBeTruthy();
  });
});
