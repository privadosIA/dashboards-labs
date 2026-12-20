import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LabWindowRef } from '@lab/window-ui';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { ActivityService } from '../../core/activity.service';
import { ProjectConfig } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { AvailabilityStore } from '../../core/availability.store';
import { EnvironmentStore } from '../../core/environment.store';
import { RoutingStore } from '../../core/routing.store';
import { RunStreamService } from '../../core/run-stream.service';
import { MusicStore } from '../music.store';
import { OWN_VIDEO_SCRIM, ownVideoRequest, scrimValid, videoTitleOf } from './own-video';
import { OwnVideoDialogComponent } from './own-video-dialog.component';
import type { OwnVideoStore } from './own-video.store';
import { signal } from '@angular/core';

const CONFIG: ProjectConfig = {
  project: 'songs',
  output: { mode: 'music', file: '', contact_sheet: false },
  defaults: { model: '', voice: '', resolution: '', sampler: '', steps: 0, fps: 0, subject_prompt: '', negative_prompt: '', lyrics_dir: '', lora_model_dir: '' } as ProjectConfig['defaults'],
  scenes: [],
  tracks: [],
};
const RUN = { id: 'r1', project: 'songs', state: 'queued' };

describe('the choices of a lyric video over your video', () => {
  const base = { clip: 'banda.mp4', title: ' Banda ', lyrics: '', instrumental: false, language: '', verseStyle: 'karaoke' as const, preset: '', scrim: OWN_VIDEO_SCRIM };

  it('sends the style of the verse and transcribe false, and the rights, and nothing else when nothing was set', () => {
    expect(ownVideoRequest(base)).toEqual({ clip: 'banda.mp4', title: 'Banda', verse_style: 'karaoke', transcribe: false, rights_confirmed: true, client: 'dashboard-full' });
  });

  it('sends the lyrics, the language, the style and the veil only when they were given or changed', () => {
    expect(ownVideoRequest({ ...base, lyrics: ' [Verse]\nHola ', language: 'es', preset: 'neon', scrim: 0.4, verseStyle: 'plain' })).toEqual({
      clip: 'banda.mp4', title: 'Banda', verse_style: 'plain', transcribe: false, lyrics: ' [Verse]\nHola ', vocal_language: 'es', preset: 'neon', scrim: 0.4, rights_confirmed: true, client: 'dashboard-full',
    });
  });

  it('sends no lyrics for an instrumental video', () => {
    const body = ownVideoRequest({ ...base, lyrics: 'words', instrumental: true });
    expect(body.instrumental).toBe(true);
    expect(body.lyrics).toBeUndefined();
  });

  it('judges a veil as the server does and takes a title from the file name', () => {
    expect([0, 0.15, 0.8].every(scrimValid)).toBe(true);
    expect([-0.1, 0.81, Number.NaN].some(scrimValid)).toBe(false);
    expect(videoTitleOf('mi-banda_en vivo.mp4')).toBe('mi banda en vivo');
  });
});

describe('OwnVideoDialogComponent', () => {
  let fixture: ComponentFixture<OwnVideoDialogComponent>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let close: ReturnType<typeof vi.fn>;
  const connect = vi.fn();
  const el = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => el().querySelector(sel) as T | null;
  const settle = async () => {
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  };
  const store = () => (fixture.componentInstance as unknown as { video: OwnVideoStore }).video;
  const mp4 = (name = 'banda.mp4') => new File([new Uint8Array([0, 0, 0, 24])], name, { type: 'video/mp4' });
  const type = async (sel: string, value: string) => {
    const input = q<HTMLInputElement>(sel)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  };
  const tick = async () => {
    q<HTMLElement>('[data-testid="own-video-rights-tick"] input')!.click();
    await settle();
  };

  async function open(over: { add?: ReturnType<typeof vi.fn>; presets?: { id: string; name: string }[] } = {}) {
    api = {
      getConfig: vi.fn(() => of({ yaml: '', parsed: structuredClone(CONFIG), valid: true })),
      getMusicManifest: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 404 }))),
      listSources: vi.fn(() => of({ sources: [] })),
      uploadClip: vi.fn((_p: string, name: string) => of({ name })),
      getMotionPresets: vi.fn(() => of(over.presets ?? [])),
      addOwnVideo: over.add ?? vi.fn(() => of({ track_id: 'banda', piece_id: 'api-mm-1', run_id: 'r1' })),
      getRun: vi.fn(() => of({ run: RUN })),
    };
    close = vi.fn();
    connect.mockReset();
    TestBed.configureTestingModule({
      imports: [OwnVideoDialogComponent],
      providers: [
        provideRouter([]),
        MusicStore,
        { provide: ApiService, useValue: api },
        { provide: ActivityService, useValue: { track: vi.fn() } },
        { provide: RunStreamService, useValue: { connect } },
        { provide: EnvironmentStore, useValue: { report: signal({}) } },
        { provide: AvailabilityStore, useValue: { available: () => true } },
        { provide: RoutingStore, useValue: { external: () => false } },
        { provide: LabWindowRef, useValue: { setTitle: () => undefined, close } },
      ],
    });
    await TestBed.inject(MusicStore).load('songs');
    fixture = TestBed.createComponent(OwnVideoDialogComponent);
    fixture.detectChanges();
    await settle();
  }

  it('starts with the rights unticked and the button disabled', async () => {
    await open();
    expect(q<HTMLInputElement>('[data-testid="own-video-rights-tick"] input')!.checked).toBe(false);
    expect(q<HTMLButtonElement>('[data-testid="own-video-add"]')!.disabled).toBe(true);
    expect(q('[data-testid="own-video-rights"]')!.textContent).toBeTruthy();
  });

  it('uploads the chosen video as a clip, fills the title from its name and enables the button once the rights are ticked', async () => {
    await open();
    await store().pick(mp4('mi-banda_vieja.mp4'));
    await settle();
    expect(api['uploadClip']).toHaveBeenCalledWith('songs', 'mi-banda_vieja.mp4', expect.any(File));
    expect(store().title()).toBe('mi banda vieja');
    expect(q('[data-testid="own-video-clip"]')!.textContent).toContain('mi-banda_vieja.mp4');
    expect(q<HTMLButtonElement>('[data-testid="own-video-add"]')!.disabled).toBe(true);
    await tick();
    expect(q<HTMLButtonElement>('[data-testid="own-video-add"]')!.disabled).toBe(false);
  });

  it('refuses a file that is not a video before uploading anything', async () => {
    await open();
    await store().pick(new File(['x'], 'cancion.mp3'));
    await settle();
    expect(api['uploadClip']).not.toHaveBeenCalled();
    expect(q('[data-testid="own-video-error"]')).not.toBeNull();
    expect(q('[data-testid="own-video-clip"]')).toBeNull();
  });

  it('hears nothing before adding, so it has no detected-language sentence and its language field keeps "detect it"', async () => {
    await open();
    await store().pick(mp4());
    await tick();
    expect(q('[data-testid="detected-sentence"]')).toBeNull();
    expect(q('[data-testid="detected-unclear"]')).toBeNull();
  });

  it('sends transcribe false and the rights, follows the run and closes with the id of the piece', async () => {
    await open();
    await store().pick(mp4());
    await type('[data-testid="own-video-title"]', 'La banda');
    await type('[data-testid="own-video-lyrics"]', '[Verse]\nHola');
    await tick();
    (q('[data-testid="own-video-add"]') as HTMLButtonElement).click();
    await settle();
    expect(api['addOwnVideo']).toHaveBeenCalledWith('songs', { clip: 'banda.mp4', title: 'La banda', verse_style: 'karaoke', transcribe: false, lyrics: '[Verse]\nHola', rights_confirmed: true, client: 'dashboard-full' });
    expect(api['getRun']).toHaveBeenCalledWith('r1', true);
    expect(connect).toHaveBeenCalledWith('r1');
    expect(close).toHaveBeenCalledWith('api-mm-1');
  });

  it('offers the styles the server lists, and leaves the choice out when it lists none', async () => {
    await open({ presets: [{ id: 'neon', name: 'Neon' }] });
    expect(q('[data-testid="own-video-preset"]')).not.toBeNull();
    TestBed.resetTestingModule();
    await open();
    expect(q('[data-testid="own-video-preset"]')).toBeNull();
  });

  it('does not take a veil out of range', async () => {
    await open();
    await store().pick(mp4());
    await tick();
    await type('[data-testid="own-video-scrim"]', '0.9');
    expect(store().canAdd()).toBe(false);
    await type('[data-testid="own-video-scrim"]', '0.4');
    expect(store().canAdd()).toBe(true);
  });

  it('shows the refusal in the server\'s words, stays open and keeps the uploaded video for a retry', async () => {
    const add = vi.fn(() => throwError(() => new HttpErrorResponse({ status: 422, error: { error: { code: 'validation_failed', message: 'clip "mudo.mp4" has no sound: there is nothing to time the words on' } } })));
    await open({ add });
    await store().pick(mp4('mudo.mp4'));
    await tick();
    (q('[data-testid="own-video-add"]') as HTMLButtonElement).click();
    await settle();
    expect(q('[data-testid="own-video-error"]')!.textContent).toContain('has no sound');
    expect(close).not.toHaveBeenCalled();
    expect(store().clip()).toBe('mudo.mp4');
    (q('[data-testid="own-video-add"]') as HTMLButtonElement).click();
    await settle();
    expect(add).toHaveBeenCalledTimes(2);
    expect(api['uploadClip']).toHaveBeenCalledTimes(1);
  });

  it('says what a 409 and a 503 mean, with the server\'s message', async () => {
    for (const status of [409, 503]) {
      TestBed.resetTestingModule();
      const add = vi.fn(() => throwError(() => new HttpErrorResponse({ status, error: { error: { code: 'x', message: 'server words' } } })));
      await open({ add });
      await store().pick(mp4());
      await tick();
      (q('[data-testid="own-video-add"]') as HTMLButtonElement).click();
      await settle();
      expect(q('[data-testid="own-video-error"]')!.textContent).toContain('server words');
      expect(close).not.toHaveBeenCalled();
    }
  });
});
