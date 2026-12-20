import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideBusyUi } from '@lab/busy-ui';
import { TicketService } from '@lab/server-connection';
import { provideWindowUi } from '@lab/window-ui';
import { openWindows, windowIsOpen } from '@lab/window-ui/testing';

import { FileRecipeService } from './file-recipe.service';

const png = (name: string) => new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });
const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);

describe('FileRecipeService', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideWindowUi({ lang: 'en' }), provideBusyUi({ lang: 'en' }), { provide: TicketService, useValue: { withTicket: (u: string) => u } }],
    });
  });

  afterEach(() => document.querySelectorAll('lab-window-host').forEach((h) => h.remove()));

  it('opens the recipe in a large window titled "How this file was made" with the name of the file as its note', async () => {
    TestBed.inject(FileRecipeService).open(png('cat.png'));
    await vi.waitFor(() => expect(windowIsOpen('recipe-window')).toBe(true));
    expect(q('recipe-title')?.textContent).toBe($localize`:@@recipe.title:How this file was made`);
    expect(q('recipe-note')?.textContent).toBe('cat.png');
    expect(q('recipe-window')?.classList.contains('modal--large')).toBe(true);
    await vi.waitFor(() => expect(q('recipe-file-name')?.textContent).toContain('cat.png'));
    expect(q('recipe-maximize')).not.toBeNull();
    expect(q('recipe-close')).not.toBeNull();
    TestBed.inject(HttpTestingController).match('/api/import/file').forEach((r) => r.flush({ source: 'veritmo', kind: 'picture', parameters: 'a cat', models: [], differs: false }));
  });

  it('replaces the first window when a second file is opened', async () => {
    const service = TestBed.inject(FileRecipeService);
    service.open(png('one.png'));
    await vi.waitFor(() => expect(windowIsOpen('recipe-window')).toBe(true));
    service.open(png('two.png'));
    await vi.waitFor(() => expect(Array.from(document.querySelectorAll('[data-testid="recipe-note"]')).map((n) => n.textContent)).toEqual(['two.png']));
    expect(openWindows().length).toBe(1);
  });

  it('is read by enlarging: maximize fills the window and the body is the one that scrolls', async () => {
    TestBed.inject(FileRecipeService).open(png('cat.png'));
    await vi.waitFor(() => expect(windowIsOpen('recipe-window')).toBe(true));
    q('recipe-maximize')!.click();
    await vi.waitFor(() => expect(q('recipe-window')?.classList.contains('modal--max')).toBe(true));
    expect(q('recipe-window')?.querySelector('.content--padded')).not.toBeNull();
    expect(q('recipe-bar')).not.toBeNull();
  });
});
