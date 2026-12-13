import { HttpErrorResponse } from '@angular/common/http';
import { ConfirmService } from '@lab/confirm-ui';
import { fakeConfirm } from '@lab/confirm-ui/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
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
import { OwnSongDialogComponent } from './own-song-dialog.component';
import { titleOf } from './own-song.store';

const CONFIG: ProjectConfig = {
  project: 'songs',
  output: { mode: 'music', file: '', contact_sheet: false },
  defaults: { model: '', voice: '', resolution: '', sampler: '', steps: 0, fps: 0, subject_prompt: '', negative_prompt: '', lyrics_dir: '', lora_model_dir: '' } as ProjectConfig['defaults'],
  scenes: [],
  tracks: [],
};
const HEARD = { language: 'es', language_detected: true, text: 'Camino por la calle\nbajo la lluvia', segments: [], dropped: 0, model: 'm' };
const RUN = { id: 'r1', project: 'songs', state: 'queued' };

describe('OwnSongDialogComponent', () => {
  let fixture: ComponentFixture<OwnSongDialogComponent>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let close: ReturnType<typeof vi.fn>;
  let confirm: boolean;
  const connect = vi.fn();
  const el = () => fixture.nativeElement as HTMLElement;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => el().querySelector(sel) as T | null;
  const settle = async () => {
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  };
  const song = () => fixture.componentInstance as unknown as { song: import('./own-song.store').OwnSongStore };
  const mp3 = (name = 'mi-cancion.mp3') => new File([new Uint8Array([73, 68, 51])], name, { type: 'audio/mpeg' });
  const type = async (sel: string, value: string) => {
    const input = q<HTMLInputElement>(sel)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await settle();
  };

  async function open(over: { whisper?: '' | 'program' | 'model'; add?: ReturnType<typeof vi.fn> } = {}) {
    api = {
      getConfig: vi.fn(() => of({ yaml: '', parsed: structuredClone(CONFIG), valid: true })),
      getMusicManifest: vi.fn(() => throwError(() => new HttpErrorResponse({ status: 404 }))),
      listSources: vi.fn(() => of({ sources: [] })),
      uploadSource: vi.fn((_p: string, name: string) => of({ name })),
      transcribeSource: vi.fn(() => of(HEARD)),
      addOwnSong: over.add ?? vi.fn(() => of({ track_id: 'mi-cancion', variant: 0, run_id: 'r1' })),
      getRun: vi.fn(() => of({ run: RUN })),
    };
    close = vi.fn();
    confirm = true;
    connect.mockReset();
    TestBed.configureTestingModule({
      imports: [OwnSongDialogComponent],
      providers: [
        provideRouter([]),
        MusicStore,
        { provide: ApiService, useValue: api },
        { provide: ActivityService, useValue: { track: vi.fn() } },
        { provide: RunStreamService, useValue: { connect } },
        { provide: EnvironmentStore, useValue: { report: signal({}), whisperReady: signal(!over.whisper), whisperMissing: signal(over.whisper ?? '') } },
        { provide: AvailabilityStore, useValue: { available: () => true } },
        { provide: RoutingStore, useValue: { external: () => false } },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    // the dialog imports MatDialogModule, which provides its own MatDialog: the confirmation is stubbed on the component
    TestBed.overrideComponent(OwnSongDialogComponent, { add: { providers: [{ provide: ConfirmService, useValue: fakeConfirm(() => confirm).service }] } });
    await TestBed.inject(MusicStore).load('songs');
    fixture = TestBed.createComponent(OwnSongDialogComponent);
    fixture.detectChanges();
    await settle();
  }

  it('starts with the rights unticked and the button disabled, and says that the person answers for the song and that the karaoke burns the lyrics', async () => {
    await open();
    expect(q<HTMLInputElement>('[data-testid="own-song-rights-tick"] input')!.checked).toBe(false);
    expect(q<HTMLButtonElement>('[data-testid="own-song-add"]')!.disabled).toBe(true);
    const note = q('[data-testid="own-song-rights"]')!.textContent!;
    expect(note).toContain('Respondes de la canción');
    expect(note).toContain('quema la letra');
  });

  it('uploads the chosen file, fills the title from its name and keeps the button off until the rights are ticked', async () => {
    await open();
    await song().song.pick(mp3('mi-cancion_vieja.mp3'));
    await settle();
    expect(api['uploadSource']).toHaveBeenCalledWith('songs', 'mi-cancion_vieja.mp3', expect.any(File));
    expect(song().song.title()).toBe('mi cancion vieja');
    expect(q('[data-testid="own-song-source"]')!.textContent).toContain('mi-cancion_vieja.mp3');
    expect(q<HTMLButtonElement>('[data-testid="own-song-add"]')!.disabled).toBe(true);
    q<HTMLElement>('[data-testid="own-song-rights-tick"] input')!.click();
    await settle();
    expect(q<HTMLButtonElement>('[data-testid="own-song-add"]')!.disabled).toBe(false);
  });

  it('refuses a FLAC before uploading anything and says to convert it', async () => {
    await open();
    await song().song.pick(new File(['x'], 'disco.flac'));
    await settle();
    expect(api['uploadSource']).not.toHaveBeenCalled();
    expect(q('[data-testid="own-song-error"]')!.textContent).toContain('Convierte');
    expect(q('[data-testid="own-song-source"]')).toBeNull();
  });

  it('sends rights_confirmed true, the label and what was given, follows the run and closes', async () => {
    await open();
    await song().song.pick(mp3());
    await type('[data-testid="own-song-title"]', 'Mi canción');
    await type('[data-testid="own-song-lyrics"]', '[Verse]\nHola');
    q<HTMLElement>('[data-testid="own-song-rights-tick"] input')!.click();
    await settle();
    await (q('[data-testid="own-song-add"]') as HTMLButtonElement).click();
    await settle();
    expect(api['addOwnSong']).toHaveBeenCalledWith('songs', { source: 'mi-cancion.mp3', title: 'Mi canción', lyrics: '[Verse]\nHola', rights_confirmed: true, client: 'dashboard-full' });
    expect(api['getRun']).toHaveBeenCalledWith('r1', true);
    expect(connect).toHaveBeenCalledWith('r1');
    expect(close).toHaveBeenCalledWith(true);
  });

  it('sends no lyrics for an instrumental song and sends the language only when one is chosen', async () => {
    await open();
    await song().song.pick(mp3());
    await type('[data-testid="own-song-lyrics"]', 'words');
    q<HTMLElement>('[data-testid="own-song-instrumental"] input')!.click();
    q<HTMLElement>('[data-testid="own-song-rights-tick"] input')!.click();
    await settle();
    expect(q<HTMLTextAreaElement>('[data-testid="own-song-lyrics"]')!.disabled).toBe(true);
    expect(q<HTMLButtonElement>('[data-testid="own-song-transcribe"]')!.disabled).toBe(true);
    await (q('[data-testid="own-song-add"]') as HTMLButtonElement).click();
    await settle();
    const body = api['addOwnSong'].mock.calls[0][1];
    expect(body).toMatchObject({ instrumental: true, rights_confirmed: true });
    expect(body).not.toHaveProperty('lyrics');
    expect(body).not.toHaveProperty('vocal_language');
  });

  it('transcribing fills the box for review and sends nothing to the server as lyrics', async () => {
    await open();
    await song().song.pick(mp3());
    await settle();
    await (q('[data-testid="own-song-transcribe"]') as HTMLButtonElement).click();
    await settle();
    expect(api['transcribeSource']).toHaveBeenCalledWith('songs', 'mi-cancion.mp3', undefined);
    expect(q<HTMLTextAreaElement>('[data-testid="own-song-lyrics"]')!.value).toBe(HEARD.text);
    expect(song().song.language()).toBe('es');
    expect(api['addOwnSong']).not.toHaveBeenCalled();
  });

  describe('the language that Transcribe detected', () => {
    const transcribe = async (answer: object | null, chosen?: string) => {
      await open();
      if (answer) api['transcribeSource'].mockReturnValue(of(answer));
      await song().song.pick(mp3());
      if (chosen) song().song.language.set(chosen);
      await settle();
      await (q('[data-testid="own-song-transcribe"]') as HTMLButtonElement).click();
      await settle();
    };

    it('says a clear detection in words with its confidence, fills the field and keeps the lyrics', async () => {
      await transcribe({ ...HEARD, language_confidence: 0.999 });
      expect(q('[data-testid="detected-sentence"]')!.textContent).toContain('Idioma detectado: Español (confianza alta)');
      expect(q('[data-testid="detected-unclear"]')).toBeNull();
      expect(song().song.language()).toBe('es');
      expect(q<HTMLTextAreaElement>('[data-testid="own-song-lyrics"]')!.value).toBe(HEARD.text);
    });

    it('says it is not clear under 0.6, leaves the field on "detect it" and keeps the lyrics', async () => {
      await transcribe({ ...HEARD, language_confidence: 0.42 });
      expect(q('[data-testid="detected-unclear"]')!.textContent).toContain('No está claro');
      expect(song().song.language()).toBe('');
      expect(q<HTMLTextAreaElement>('[data-testid="own-song-lyrics"]')!.value).toBe(HEARD.text);
    });

    it('with candidates offers each with its share, and choosing one fills the field, hides the question and is what is sent as vocal_language', async () => {
      await transcribe({ ...HEARD, language_confidence: 0.9, language_candidates: [{ language: 'es', share: 0.682 }, { language: 'en', share: 0.318 }] });
      expect(song().song.language()).toBe('');
      expect(q('[data-testid="detected-candidate-es"]')!.textContent).toContain('Español, 68 %');
      expect(q('[data-testid="detected-candidate-en"]')!.textContent).toContain('English, 32 %');
      q<HTMLElement>('[data-testid="detected-candidate-en"]')!.click();
      await settle();
      expect(song().song.language()).toBe('en');
      expect(q('[data-testid="detected-unclear"]')).toBeNull();
      await type('[data-testid="own-song-title"]', 'Mi canción');
      q<HTMLElement>('[data-testid="own-song-rights-tick"] input')!.click();
      await settle();
      await (q('[data-testid="own-song-add"]') as HTMLButtonElement).click();
      await settle();
      expect(api['addOwnSong'].mock.calls[0][1]).toMatchObject({ vocal_language: 'en' });
    });

    it('uses a clear language that is not in the list (Whisper knows about a hundred) and shows its code as an option', async () => {
      await transcribe({ ...HEARD, language: 'ca', language_confidence: 0.97 });
      expect(song().song.language()).toBe('ca');
      expect(q('[data-testid="detected-sentence"]')!.textContent).toContain('Idioma detectado: ca (confianza alta)');
      expect(q('[data-testid="own-song-language"]')!.textContent).toContain('ca');
    });

    it('with no confidence from the server (an older one) says the language alone and fills the field as before', async () => {
      await transcribe(null);
      expect(q('[data-testid="detected-sentence"]')!.textContent).toContain('Idioma detectado: Español');
      expect(q('[data-testid="detected-sentence"]')!.textContent).not.toContain('confianza');
      expect(song().song.language()).toBe('es');
    });

    it('with a language chosen first sends it and says nothing about detection', async () => {
      await transcribe({ ...HEARD, language: 'en', language_detected: false }, 'en');
      expect(api['transcribeSource']).toHaveBeenCalledWith('songs', 'mi-cancion.mp3', 'en');
      expect(q('[data-testid="detected-sentence"]')).toBeNull();
      expect(q('[data-testid="detected-unclear"]')).toBeNull();
      expect(song().song.language()).toBe('en');
    });

    it('stops saying a clear detection when the person changes the language by hand', async () => {
      await transcribe({ ...HEARD, language_confidence: 0.999 });
      song().song.language.set('fr');
      await settle();
      expect(q('[data-testid="detected-sentence"]')).toBeNull();
    });
  });

  it('asks before replacing lyrics that are already there, and keeps them when the person says no', async () => {
    await open();
    await song().song.pick(mp3());
    await type('[data-testid="own-song-lyrics"]', 'mine');
    confirm = false;
    await (q('[data-testid="own-song-transcribe"]') as HTMLButtonElement).click();
    await settle();
    expect(api['transcribeSource']).not.toHaveBeenCalled();
    expect(song().song.lyrics()).toBe('mine');
    confirm = true;
    await (q('[data-testid="own-song-transcribe"]') as HTMLButtonElement).click();
    await settle();
    expect(song().song.lyrics()).toBe(HEARD.text);
  });

  it('cannot transcribe without Whisper, and says what is missing', async () => {
    await open({ whisper: 'program' });
    await song().song.pick(mp3());
    await settle();
    expect(q<HTMLButtonElement>('[data-testid="own-song-transcribe"]')!.disabled).toBe(true);
    expect(q('[data-testid="own-song-no-whisper"]')!.textContent).toContain('whisper-cli');
  });

  it('on a 409 says what it may be and keeps the dialog and the uploaded file: the retry does not upload again', async () => {
    const add = vi.fn().mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 409, error: { error: { message: 'project "songs" has a run queued or active' } } }))).mockReturnValue(of({ track_id: 'mi-cancion', variant: 0, run_id: 'r1' }));
    await open({ add });
    await song().song.pick(mp3());
    q<HTMLElement>('[data-testid="own-song-rights-tick"] input')!.click();
    await settle();
    await (q('[data-testid="own-song-add"]') as HTMLButtonElement).click();
    await settle();
    expect(close).not.toHaveBeenCalled();
    const text = q('[data-testid="own-song-error"]')!.textContent!;
    expect(text).toContain('run');
    expect(text).toContain('run queued or active');
    await (q('[data-testid="own-song-add"]') as HTMLButtonElement).click();
    await settle();
    expect(api['uploadSource']).toHaveBeenCalledOnce();
    expect(close).toHaveBeenCalledWith(true);
  });

  it('shows the server\'s message for a 422', async () => {
    const add = vi.fn(() => throwError(() => new HttpErrorResponse({ status: 422, error: { error: { message: 'source: convert FLAC, M4A, OGG or Opus first' } } })));
    await open({ add });
    await song().song.pick(mp3());
    q<HTMLElement>('[data-testid="own-song-rights-tick"] input')!.click();
    await settle();
    await (q('[data-testid="own-song-add"]') as HTMLButtonElement).click();
    await settle();
    expect(q('[data-testid="own-song-error"]')!.textContent).toContain('convert FLAC');
  });
});

describe('titleOf', () => {
  it('makes a title from a file name', () => {
    expect(titleOf('mi-cancion_vieja.mp3')).toBe('mi cancion vieja');
    expect(titleOf('Track 01.wav')).toBe('Track 01');
  });
});
