import { TestBed } from '@angular/core/testing';

import { ListLoading } from './list-loading';

describe('ListLoading', () => {
  it('says the word as a status and draws the grey rows apart from it', () => {
    const fixture = TestBed.createComponent(ListLoading);
    fixture.componentRef.setInput('label', 'Cargando…');
    fixture.componentRef.setInput('rows', 3);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('[role="status"]')!.textContent).toContain('Cargando…');
    expect(el.querySelectorAll('.row')).toHaveLength(3);
    expect(el.querySelector('.rows')!.getAttribute('aria-hidden')).toBe('true');
  });
});
