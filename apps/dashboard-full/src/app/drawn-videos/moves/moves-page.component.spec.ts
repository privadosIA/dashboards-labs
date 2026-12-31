import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { DynamicFormComponent } from '@core/dynamic-forms';
import { ConfirmService } from '@lab/confirm-ui';
import { of, throwError } from 'rxjs';

import { provideAppDynamicForms } from '../../shared/dynamic/dynamic-forms.providers';
import { DrawnVideosApi } from '../drawn-videos.api';
import { FilmLooksStore } from '../film-looks.store';
import { GesturesApi } from '../gestures/gestures.api';
import { Gesture } from '../gestures/gestures.types';
import { MyGesturesStore } from '../gestures/my-gestures.store';
import { DrawnMovesComponent } from './moves-page.component';

const gesture = (id: string, title: string) => ({ id, does: `mine:${id}`, title, say: `a sentence of ${title}`, created_at: '2026-12-20T10:00:00Z' }) as Gesture;

describe('DrawnMovesComponent', () => {
  let fixture: ComponentFixture<DrawnMovesComponent>;
  const written = signal(true);
  const api = {
    list: vi.fn(() => of([gesture('a', 'Limp'), gesture('b', 'Wave')])),
    rename: vi.fn((id: string, title: string) => of(gesture(id, title))),
    remove: vi.fn(() => of(undefined as void)),
    importFile: vi.fn(() => of(gesture('c', 'Jump'))),
    exportAddress: (id: string) => `/export/${id}`,
    previewAddress: (id: string) => `/preview/${id}`,
    mediaUrl: (address: string) => address,
    video: vi.fn((_address: string) => of(new Blob(['v']))),
  };
  const confirm = { ask: vi.fn(async (_request: { kept?: readonly string[] }) => ({ confirmed: true, option: false })) };

  const host = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => host().querySelector<T>(sel);
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      fixture.detectChanges();
      await fixture.whenStable();
    }
  };
  const click = async (sel: string) => {
    q(sel)!.click();
    await settle();
  };
  const create = async () => {
    fixture = TestBed.createComponent(DrawnMovesComponent);
    await settle();
  };
  const choose = async (text: string) => {
    const input = q<HTMLInputElement>('[data-testid="import-file"]')!;
    Object.defineProperty(input, 'files', { configurable: true, value: [{ text: async () => text }] });
    input.dispatchEvent(new Event('change'));
    await settle();
  };

  beforeEach(() => {
    vi.clearAllMocks();
    written.set(true);
    URL.createObjectURL = vi.fn(() => 'blob:video');
    URL.revokeObjectURL = vi.fn();
    HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
    HTMLMediaElement.prototype.pause = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideAppDynamicForms({ lang: 'en' }), { provide: GesturesApi, useValue: api }, { provide: DrawnVideosApi, useValue: {} }, { provide: ConfirmService, useValue: confirm }, { provide: FilmLooksStore, useValue: { written, load: async () => undefined } }],
    });
  });

  it('shows a card with name, sentence and date for each, which plays when pointed at', async () => {
    await create();
    const card = q('[data-testid="move-a"]')!;
    expect(card.textContent).toContain('Limp');
    expect(card.textContent).toContain('a sentence of Limp');
    expect(card.textContent).toContain('2026');
    const video = card.querySelector('video')!;
    expect(api.video).toHaveBeenCalledWith('/preview/a');
    expect(video.getAttribute('src')).toBe('blob:video');
    expect(video.autoplay).toBe(false);
    card.querySelector('article')!.dispatchEvent(new Event('mouseenter'));
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    expect(card.querySelector('[data-testid="export"]')!.getAttribute('href')).toBe('/export/a');
  });

  it('renames where it is', async () => {
    await create();
    await click('[data-testid="move-a"] [data-testid="rename"]');
    // the name is there to be written over
    const field = q<HTMLInputElement>('[data-testid="move-a"] input')!;
    expect(document.activeElement).toBe(field);
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Limp'.length]);
    const form = fixture.debugElement.query(By.directive(DynamicFormComponent)).componentInstance as DynamicFormComponent;
    form.model.set({ title: 'Slow limp' });
    await settle();
    await click('[data-testid="rename-save"]');
    expect(api.rename).toHaveBeenCalledWith('a', 'Slow limp');
    expect(q('[data-testid="move-a"] h2')!.textContent).toContain('Slow limp');
  });

  it('asks before deleting and says that the videos that use it do not change', async () => {
    await create();
    await click('[data-testid="move-a"] [data-testid="delete"]');
    // the texts come in the language the run has loaded
    expect(confirm.ask.mock.calls[0][0].kept).toEqual([expect.stringMatching(/do not change|no cambian/)]);
    expect(api.remove).toHaveBeenCalledWith('a');
    expect(q('[data-testid="move-a"]')).toBeNull();
    expect(q('[data-testid="move-b"]')).not.toBeNull();
  });

  it('keeps it when the answer is no', async () => {
    confirm.ask.mockResolvedValueOnce({ confirmed: false, option: false });
    await create();
    await click('[data-testid="move-a"] [data-testid="delete"]');
    expect(api.remove).not.toHaveBeenCalled();
    expect(q('[data-testid="move-a"]')).not.toBeNull();
  });

  it('imports a file and adds it', async () => {
    await create();
    await choose('{"kind":"veritmo-movement"}');
    expect(api.importFile).toHaveBeenCalledWith('{"kind":"veritmo-movement"}');
    expect(q('[data-testid="move-c"]')).not.toBeNull();
  });

  it('shows why the server refuses a file, and the list stays', async () => {
    api.importFile.mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 422, error: { error: { message: 'it has 12 joints, not 30' } } })));
    await create();
    await choose('{}');
    expect(q('[data-testid="moves-problem"]')!.textContent).toContain('it has 12 joints, not 30');
    expect(host().querySelectorAll('app-drawn-move-card').length).toBe(2);
  });

  it('says where movements are written when there are none', async () => {
    api.list.mockReturnValueOnce(of([]));
    TestBed.inject(MyGesturesStore).list.set([]);
    await create();
    expect(q('[data-testid="empty-hint"]')!.textContent).toMatch(/Write another movement|Escribe otro gesto/);
  });

  it('is not there with a server that makes no movements', async () => {
    written.set(false);
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    await create();
    expect(go).toHaveBeenCalledWith('/drawn-videos');
    expect(api.list).not.toHaveBeenCalled();
  });
});
