import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';

import { ActivityService } from '../../core/activity.service';
import { BusyLineComponent } from './busy-line.component';

function show(doing: string, inRuns = false) {
  const activity = { doing: signal(doing), inRuns: signal(inRuns) };
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: ActivityService, useValue: activity }] });
  const fixture = TestBed.createComponent(BusyLineComponent);
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, fixture, activity };
}

describe('BusyLineComponent', () => {
  it('says what is being done and that one has to wait, with the way to Runs when it is a run', () => {
    const { el } = show('A song is being made.', true);
    expect(el.querySelector('[data-testid="busy-line"]')?.textContent).toContain('A song is being made.');
    expect(el.querySelector('[data-testid="busy-line"]')?.textContent).toContain('los botones vuelven solos');
    expect(el.querySelector<HTMLAnchorElement>('[data-testid="busy-line-runs"]')?.getAttribute('href')).toBe('/runs');
  });

  it('is not there when nothing is being done', () => {
    const { el, fixture, activity } = show('The assistant is writing.');
    expect(el.querySelector('[data-testid="busy-line-runs"]')).toBeNull();
    activity.doing.set('');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="busy-line"]')).toBeNull();
  });
});
