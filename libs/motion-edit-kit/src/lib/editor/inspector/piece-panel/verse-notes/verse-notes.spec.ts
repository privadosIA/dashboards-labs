import { TestBed } from '@angular/core/testing';
import type { PieceVerseNote, VerseBand } from '@lab/animation-core';
import { describe, expect, it } from 'vitest';

import { MOTION_EDIT_OPTIONS } from '../../../../core/options';
import { stubStorage } from '../../../../../testing/memory-storage';
import { PartBandsView } from '../part-bands/part-bands';
import { VerseNotes } from './verse-notes';

const NOTE: PieceVerseNote = { piece: 'p1', part: 'sunburst', band: 'bottom', share: 0.62, free: 'top' };

function verse(lang: 'es' | 'en', inputs: { notes: readonly PieceVerseNote[]; dirty?: boolean; locked?: boolean }) {
  TestBed.resetTestingModule();
  stubStorage({ 'dashboard-full.lang': lang });
  TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDIT_OPTIONS, useValue: { lang } }] });
  const fixture = TestBed.createComponent(VerseNotes);
  fixture.componentRef.setInput('notes', inputs.notes);
  fixture.componentRef.setInput('dirty', inputs.dirty ?? false);
  fixture.componentRef.setInput('locked', inputs.locked ?? false);
  const moves: VerseBand[] = [];
  fixture.componentInstance.move.subscribe((b) => moves.push(b));
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, moves };
}

describe('VerseNotes', () => {
  it('says in words where the verse falls, what paints it and which band is clear, and offers one button to move it', () => {
    const { el, moves } = verse('en', { notes: [NOTE] });
    expect(el.querySelector('[data-testid="verse-note-words"]')!.textContent).toBe('The verse is drawn on the bottom band, which the part “sunburst” fills by 62%. The top band is clear.');
    const button = el.querySelector('[data-testid="verse-note-move"]') as HTMLButtonElement;
    expect(button.textContent).toContain('Put the verse at the top');
    button.click();
    expect(moves).toEqual(['top']);
  });

  it('puts the same words in Spanish', () => {
    const { el } = verse('es', { notes: [NOTE] });
    expect(el.querySelector('[data-testid="verse-note-words"]')!.textContent).toContain('El verso se dibuja en la franja de abajo');
    expect(el.querySelector('[data-testid="verse-note-move"]')!.textContent).toContain('Poner el verso arriba');
  });

  it('says the notes are of the saved script only while there are changes that are not saved', () => {
    expect(verse('en', { notes: [NOTE], dirty: true }).el.querySelector('[data-testid="verse-notes-saved"]')?.textContent).toContain('saved script');
    expect(verse('en', { notes: [NOTE] }).el.querySelector('[data-testid="verse-notes-saved"]')).toBeNull();
  });

  it('draws nothing without notes, and blocks only its own button while the editor is locked', () => {
    expect(verse('en', { notes: [] }).el.querySelector('[data-testid="verse-notes"]')).toBeNull();
    expect((verse('en', { notes: [NOTE], locked: true }).el.querySelector('[data-testid="verse-note-move"]') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('PartBandsView', () => {
  function bars(bands: { top: number; center: number; bottom: number } | undefined, lang: 'es' | 'en' = 'en') {
    TestBed.resetTestingModule();
    stubStorage({ 'dashboard-full.lang': lang });
    TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDIT_OPTIONS, useValue: { lang } }] });
    const fixture = TestBed.createComponent(PartBandsView);
    fixture.componentRef.setInput('bands', bands);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('draws three bars, the longest where the part paints most, with the values as text', () => {
    const el = bars({ top: 0.05, center: 0.1, bottom: 0.7 });
    const widths = [...el.querySelectorAll('[data-testid="part-band-fill"]')].map((e) => (e as HTMLElement).style.width);
    expect(widths).toEqual(['5%', '10%', '70%']);
    expect(el.querySelector('[data-testid="part-bands"]')!.getAttribute('aria-label')).toBe('Where the part paints: Top: 5% · Centre: 10% · Bottom: 70%');
  });

  it('draws nothing for a part nobody measured, and says the same in Spanish', () => {
    expect(bars(undefined).querySelector('[data-testid="part-bands"]')).toBeNull();
    expect(bars({ top: 0, center: 0.5, bottom: 1 }, 'es').querySelector('[data-testid="part-bands"]')!.getAttribute('aria-label')).toContain('Dónde pinta la parte');
  });
});
