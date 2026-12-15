import { TestBed } from '@angular/core/testing';

import type { GpuPlan } from '../../../port/model';
import { provideVideoclip } from '../../../provide-videoclip';
import { GpuPlanView } from './gpu-plan';

const PLAN: GpuPlan = {
  mode: 'phase',
  cards: ['1', '0'],
  animate: ['1'],
  reason: 'one video at a time',
  warnings: [],
  gpu: '1,0',
  cardStates: [
    { index: 0, totalVramMb: 12282, freeVramMb: 11640, speedFactor: 1.34, busy: false },
    { index: 1, totalVramMb: 16311, freeVramMb: 15898, busy: false },
  ],
};

function show(plan: GpuPlan, handPicked = false, lang: 'en' | 'es' = 'en') {
  TestBed.configureTestingModule({ providers: [provideVideoclip({ lang, memory: true })] });
  const fixture = TestBed.createComponent(GpuPlanView);
  fixture.componentRef.setInput('plan', plan);
  fixture.componentRef.setInput('handPicked', handPicked);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[];

describe('GpuPlanView', () => {
  it('names the card that animates, the one that only draws and what each has, in the language of the page', () => {
    const { el } = show(PLAN);
    expect(all(el, 'render-plan-card').map((c) => c.getAttribute('data-role'))).toEqual(['draws', 'animates']);
    expect(el.textContent).toContain('Animates the videos');
    expect(el.textContent).toContain('Draws the pictures');
    expect(el.textContent).toContain('11.4 GB free of 12 GB');
    TestBed.resetTestingModule();
    const es = show(PLAN, false, 'es');
    expect(q(es.el, 'render-plan-mode')?.textContent).toBe('Imágenes y vídeos por separado');
    expect(es.el.textContent).toContain('Anima los vídeos');
  });

  it('leaves out a card the plan does not name and one another run holds, and says it', () => {
    const { el } = show({ ...PLAN, mode: 'scene', cards: ['0'], animate: [], cardStates: [PLAN.cardStates[0], { ...PLAN.cardStates[1], busy: true }] });
    expect(all(el, 'render-plan-card').map((c) => c.getAttribute('data-role'))).toEqual(['takes', 'out']);
    expect(el.textContent).toContain('Held by another run');
  });

  it('says nothing is planned, and that cards chosen by hand win', () => {
    const { el } = show({ ...PLAN, mode: 'none', cards: [], animate: [] }, true);
    expect(q(el, 'render-plan-mode')?.textContent).toBe('Nothing to plan');
    expect(all(el, 'render-plan-card').every((c) => c.getAttribute('data-role') === 'out')).toBe(true);
    expect(q(el, 'render-plan-override')).toBeTruthy();
  });

  it('asks to read the plan again', () => {
    const { fixture, el } = show(PLAN);
    let asked = 0;
    fixture.componentInstance.refresh.subscribe(() => asked++);
    q(el, 'render-plan-refresh')?.click();
    expect(asked).toBe(1);
  });
});
