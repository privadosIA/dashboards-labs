import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { ASSIST_OPTIONS, ASSIST_PROVIDERS, MemoryProviders } from '@lab/assist-kit';
import { provideLabForms } from '@lab/forms-kit';
import { provideMotionEditor } from '@lab/motion-editor';
import { provideMotionParts } from '@lab/motion-parts';
import { ANIMATION, InMemoryAnimation } from '@lab/music-motion';
import { provideServerConnection } from '@lab/server-connection';

import { MOTION_EDIT_OPTIONS } from '../core/options';
import { stubStorage } from '../../testing/memory-storage';
import { AUDIO_FACTORY } from './audio';
import { MONACO } from './code/code-pane/code-pane';
import { EditorPage } from './editor.page';

class FakeAudio {
  currentTime = 0;
  paused = true;
  constructor(public src: string) {}
  play = () => ((this.paused = false), Promise.resolve());
  pause = () => void (this.paused = true);
  addEventListener = () => undefined;
  removeEventListener = () => undefined;
}

async function setup(videoclipBase?: string) {
  stubStorage({ 'dashboard-full.lang': 'en' });
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, writeMs: 40 });
  await firstValueFrom(port.loadSample());
  TestBed.configureTestingModule({
    providers: [
      { provide: MONACO, useValue: () => Promise.reject(new Error('no monaco in tests')) },
      { provide: MOTION_EDIT_OPTIONS, useValue: { lang: 'en', ...(videoclipBase ? { videoclipBase } : {}) } },
      { provide: ASSIST_OPTIONS, useValue: { lang: 'en' } },
      { provide: ASSIST_PROVIDERS, useValue: new MemoryProviders(() => of(['qwen3:8b'])) },
      provideRouter([]),
      provideHttpClient(),
      provideServerConnection({ lang: 'en' }),
      provideLabForms({ lang: 'en' }),
      provideMotionParts({ lang: 'en' }),
      provideMotionEditor({ lang: 'en' }),
      { provide: ANIMATION, useValue: port },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'sample-piece' })), queryParamMap: of(convertToParamMap({})) } },
      { provide: AUDIO_FACTORY, useValue: (src: string) => new FakeAudio(src) },
    ],
  });
  const fixture = TestBed.createComponent(EditorPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const settle = (check: () => void) =>
    vi.waitFor(
      () => {
        fixture.detectChanges();
        check();
      },
      { timeout: 4000 },
    );
  const select = (piece: string) => (fixture.componentInstance as unknown as { selection: { set(s: { piece: string }): void } }).selection.set({ piece });
  return { fixture, el, port, q, settle, select };
}

describe('EditorPage, the videoclip of the song', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('links a piece made from a song to the videoclip of that song, where the host mounted it', async () => {
    const { q, settle, port } = await setup('/videoclip');
    const piece = await firstValueFrom(port.piece('sample-piece'));
    await settle(() => expect(q('videoclip-link')).not.toBeNull());
    expect(q('videoclip-link')?.getAttribute('href')).toBe(`/videoclip/song/${piece.source.project}/${piece.source.trackId}/${piece.source.variant}`);
    expect(q('videoclip-link')?.textContent).toContain('Videoclip of the song');
  });

  it('offers no link when the host did not mount it', async () => {
    const { q, settle } = await setup();
    await settle(() => expect(q('save')).not.toBeNull());
    expect(q('videoclip-link')).toBeNull();
  });
});
