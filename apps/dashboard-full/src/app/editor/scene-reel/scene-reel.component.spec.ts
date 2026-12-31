import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { RunEvents } from '../../core/run-events';
import { EditorStore } from '../editor.store';
import { SceneReelComponent } from './scene-reel.component';

describe('SceneReelComponent', () => {
  it("asks for each scene's thumbnail in the project's cache", async () => {
    TestBed.configureTestingModule({ providers: [EditorStore, provideHttpClient(), provideHttpClientTesting()] });
    const loading = TestBed.inject(EditorStore).load('demo');
    TestBed.inject(HttpTestingController)
      .expectOne('/api/projects/demo/config')
      .flush({ yaml: '', parsed: { project: 'demo', output: { mode: 'video', file: 'o.mp4', contact_sheet: false }, defaults: {}, scenes: [] }, valid: true });
    await loading;
    const reel = TestBed.createComponent(SceneReelComponent).componentInstance as unknown as { thumbUrl(id: string): string };
    expect(reel.thumbUrl('intro')).toContain('/artifacts/cache/scene_intro.png');
  });

  it('says how long a silent scene lasts with one decimal', async () => {
    TestBed.configureTestingModule({ providers: [EditorStore, provideHttpClient(), provideHttpClientTesting()] });
    const loading = TestBed.inject(EditorStore).load('demo');
    TestBed.inject(HttpTestingController)
      .expectOne('/api/projects/demo/config')
      .flush({ yaml: '', parsed: { project: 'demo', output: { mode: 'video', file: 'o.mp4', contact_sheet: false }, defaults: {}, scenes: [{ id: 's1', prompt: 'p', negative_prompt: '', tts_text: '', speed: 1, lora: '', silence_seconds: 4.041666666666667 }] }, valid: true });
    await loading;
    const reel = TestBed.createComponent(SceneReelComponent).componentInstance as unknown as { summary(i: number): string };
    expect(reel.summary(0)).toBe('∅ 4.0 s');
  });

  describe('a scene whose picture is not there yet', () => {
    type Reel = { isMissing(id: string): boolean; markMissing(id: string): void };

    async function open() {
      TestBed.configureTestingModule({ providers: [EditorStore, provideHttpClient(), provideHttpClientTesting()] });
      const loading = TestBed.inject(EditorStore).load('demo');
      TestBed.inject(HttpTestingController)
        .expectOne('/api/projects/demo/config')
        .flush({ yaml: '', parsed: { project: 'demo', output: { mode: 'video', file: 'o.mp4', contact_sheet: false }, defaults: {}, scenes: [{ id: 's1', prompt: 'p', negative_prompt: '', tts_text: '', speed: 1, lora: '' }] }, valid: true });
      await loading;
      const fixture = TestBed.createComponent(SceneReelComponent);
      fixture.detectChanges();
      return { fixture, reel: fixture.componentInstance as unknown as Reel };
    }

    it('shows an empty slot, and looks again when a run ends', async () => {
      const { fixture, reel } = await open();
      reel.markMissing('s1');
      expect(reel.isMissing('s1')).toBe(true);
      TestBed.inject(RunEvents).ended.update((n) => n + 1);
      fixture.detectChanges();
      expect(reel.isMissing('s1')).toBe(false);
    });

    it('looks again when the person asks to check again', async () => {
      const { fixture, reel } = await open();
      reel.markMissing('s1');
      TestBed.inject(EditorStore).recheckPictures();
      fixture.detectChanges();
      expect(reel.isMissing('s1')).toBe(false);
    });
  });
});
