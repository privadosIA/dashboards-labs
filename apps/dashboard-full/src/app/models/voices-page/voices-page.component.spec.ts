import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { type Observable, of, throwError } from 'rxjs';

import type { ChatboxLibrary, ChatboxVoice } from '../../core/api.models';
import { ApiService } from '../../core/api.service';
import { VoicesPageComponent } from './voices-page.component';

const voice = (over: Partial<ChatboxVoice> = {}): ChatboxVoice => ({ id: 'marta', name: 'Marta', language: 'es', engine: 'qwen3', has_transcript: true, valid: true, consent_at: '2026-12-17T10:00:00Z', ...over });
const library = (over: Partial<ChatboxLibrary> = {}): ChatboxLibrary => ({
  service: { available: true, container: { state: 'running', gpu: 0 } },
  engines: [{ name: 'chatterbox', installed: true }, { name: 'qwen3', installed: false }],
  voices: [],
  ...over,
});
const refusal = (status: number, message: string) => new HttpErrorResponse({ status, error: { error: { code: 'x', message } } });

describe('VoicesPageComponent', () => {
  let fixture: ComponentFixture<VoicesPageComponent>;
  let held: ChatboxLibrary;
  let sent: { id: string; form: FormData }[];
  let deleted: string[];
  let starts: string[];
  let next: () => Observable<{ created: boolean; voice: ChatboxVoice }>;
  const root = () => fixture.nativeElement as HTMLElement;
  const q = (id: string) => root().querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const text = (id: string) => (q(id)?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const cmp = () => fixture.componentInstance as unknown as Record<string, any>;

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function open(lib: ChatboxLibrary = library()): Promise<void> {
    TestBed.resetTestingModule();
    held = lib;
    sent = [];
    deleted = [];
    starts = [];
    next = () => of({ created: true, voice: voice() });
    const api = {
      chatboxLibrary: () => of(held),
      getMusicEngines: () => of({ engines: { chatbox: { mode: 'local', version: '1', ...held.service } } }),
      startMusicEngine: (engine: string) => (starts.push(engine), (held = { ...held, service: { available: true, container: { state: 'running', gpu: 0 } } }), of({ container: { state: 'starting' } })),
      stopMusicEngine: () => ((held = { ...held, service: { available: false, reason: 'not_running', container: { state: 'stopped' } } }), of({ container: { state: 'stopped' } })),
      putChatboxVoice: (id: string, form: FormData) => (sent.push({ id, form }), next()),
      deleteChatboxVoice: (id: string) => (deleted.push(id), (held = { ...held, voices: held.voices.filter((v) => v.id !== id) }), of(undefined)),
    };
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideLabForms({ lang: 'en' }), { provide: ApiService, useValue: api }] });
    fixture = TestBed.createComponent(VoicesPageComponent);
    await settle();
  }

  const pickClip = async (file = new File([new Uint8Array(64)], 'marta.wav', { type: 'audio/wav' })) => {
    const input = q('voices-clip') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: { item: () => file, length: 1 }, configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle();
  };
  const fill = async (over: Record<string, unknown> = {}) => {
    cmp()['onModel']({ id: 'marta', name: 'Marta', language: 'es', engine: 'qwen3', transcript: '', consent: true, ...over });
    await settle();
  };
  const sendButton = () => q('voices-send') as HTMLButtonElement;

  it('says the service is stopped, offers to start it, and keeps Add off until it runs; then it can be stopped again', async () => {
    await open(library({ service: { available: false, reason: 'not_running', detail: 'start it', container: { state: 'stopped' } } }));
    expect(q('voices-service-state')?.getAttribute('data-state')).toBe('stopped');
    expect(q('voices-needs-service')).not.toBeNull();
    await pickClip();
    await fill();
    expect(sendButton().disabled).toBe(true);
    q('voices-service-start')!.click();
    await settle();
    await fixture.whenStable();
    await settle();
    expect(starts).toEqual(['chatbox']);
    expect(q('voices-service-state')?.getAttribute('data-state')).toBe('running');
    expect(q('voices-needs-service')).toBeNull();
    expect(sendButton().disabled).toBe(false);
    q('voices-service-stop')!.click();
    await settle();
    await fixture.whenStable();
    await settle();
    expect(q('voices-service-state')?.getAttribute('data-state')).toBe('stopped');
  });

  it('says which engines have their models and the quality of a clone, and offers no slow warning', async () => {
    await open();
    expect(q('voices-service-state')?.getAttribute('data-state')).toBe('running');
    expect(q('voices-engines')?.querySelectorAll('li').length).toBe(2);
    expect(q('voices-engines')?.querySelector('[data-engine="qwen3"]')?.querySelector('[data-testid="voices-engine-missing"]')).not.toBeNull();
    expect(q('voices-quality')).not.toBeNull();
    expect(q('voices-slow')).toBeNull();
    expect(q('voices-empty')).not.toBeNull();
  });

  it('says it is slow only when the service runs on the processor', async () => {
    await open(library({ service: { available: true, container: { state: 'running', gpu: -1, port: 4670 } } }));
    expect(q('voices-service-state')?.getAttribute('data-state')).toBe('running');
    expect(q('voices-slow')).not.toBeNull();
    await open(library({ service: { available: true, container: { state: 'running', gpu: 0, port: 4670 } } }));
    expect(q('voices-slow')).toBeNull();
  });

  it('says why the service cannot speak in the server\'s words, and offers no start', async () => {
    await open(library({ service: { available: false, reason: 'no_service', detail: 'run scripts/get-services.sh' }, engines: [] }));
    expect(q('voices-service-state')?.getAttribute('data-state')).toBe('blocked');
    expect(text('voices-service-reason')).toBe('run scripts/get-services.sh');
    expect((q('voices-service-start') as HTMLButtonElement).disabled).toBe(true);
  });

  it('lists the voices with their engine and consent, and a voice with a problem shows it', async () => {
    await open(library({ voices: [voice(), voice({ id: 'john', name: 'John', valid: false, problems: ['the clip is missing'], consent_at: undefined })] }));
    expect(q('voice-marta')?.textContent).toContain('Qwen3-TTS');
    expect(q('voice-marta')?.textContent).toContain('2026-12-17');
    expect(q('voice-john')?.querySelector('[data-testid="voice-problems"]')?.textContent).toContain('the clip is missing');
    expect(q('voice-marta')?.querySelector('[data-testid="voice-problems"]')).toBeNull();
  });

  it('keeps Add off until there are a clip, an id, a name, a language and the consent, and the consent is never premarked', async () => {
    await open();
    expect(cmp()['form']().consent).toBe(false);
    expect(sendButton().disabled).toBe(true);
    await pickClip();
    await fill({ consent: false });
    expect(sendButton().disabled).toBe(true);
    await fill();
    expect(sendButton().disabled).toBe(false);
  });

  it('follows the name with the id until the person writes their own', async () => {
    await open();
    await fill({ id: '', name: 'Marta López' });
    expect(cmp()['form']().id).toBe('marta-lopez');
    await fill({ id: 'mi-voz', name: 'Marta López' });
    expect(cmp()['form']().id).toBe('mi-voz');
  });

  it('refuses a clip over 32 MB before sending anything', async () => {
    await open();
    await pickClip({ name: 'big.wav', size: 33 * 1024 * 1024 } as File);
    expect(q('voices-too-big')).not.toBeNull();
    expect(cmp()['clip']()).toBeNull();
  });

  it('adds a voice with one PUT with its fields, says it, empties the form and unchecks the consent', async () => {
    await open();
    await pickClip();
    await fill({ transcript: 'Hola, soy Marta.' });
    sendButton().click();
    await settle();
    expect(sent.length).toBe(1);
    expect(sent[0].id).toBe('marta');
    expect(sent[0].form.get('consent')).toBe('true');
    expect(sent[0].form.get('engine')).toBe('qwen3');
    expect(sent[0].form.get('transcript')).toBe('Hola, soy Marta.');
    expect(q('voices-done')?.getAttribute('data-kind')).toBe('added');
    expect(cmp()['form']().consent).toBe(false);
    expect(cmp()['form']().name).toBe('');
    expect(cmp()['clip']()).toBeNull();
  });

  it('says it replaced a voice when the server answers 200, and asks for the consent again when Replace fills the form', async () => {
    await open(library({ voices: [voice()] }));
    (q('voice-marta')!.querySelector('[data-testid="voice-replace"]') as HTMLButtonElement).click();
    await settle();
    expect(cmp()['form']()).toMatchObject({ id: 'marta', name: 'Marta', consent: false });
    expect(q('voices-replacing')).not.toBeNull();
    await pickClip();
    await fill();
    next = () => of({ created: false, voice: voice() });
    sendButton().click();
    await settle();
    expect(q('voices-done')?.getAttribute('data-kind')).toBe('replaced');
  });

  it('offers to start the service next to a 503 not_running, and starts it', async () => {
    await open();
    await pickClip();
    await fill();
    next = () => throwError(() => new HttpErrorResponse({ status: 503, error: { error: { code: 'unavailable', reason: 'not_running', message: 'the chatbox service is not running: start it from the Environment screen' } } }));
    sendButton().click();
    await settle();
    expect(text('voices-send-error')).toContain('start it from the Environment screen');
    expect(q('voices-send-start')).not.toBeNull();
    q('voices-send-start')!.click();
    await settle();
    expect(starts).toEqual(['chatbox']);
  });

  it('shows what the server said of a clip it refuses and adds nothing', async () => {
    await open();
    await pickClip();
    await fill();
    next = () => throwError(() => refusal(422, 'clip: it lasts 2 seconds and must last 3 to 30'));
    sendButton().click();
    await settle();
    expect(text('voices-send-error')).toContain('lasts 2 seconds and must last 3 to 30');
    expect(q('voices-done')).toBeNull();
    expect(cmp()['clip']()).not.toBeNull();
  });

  it('asks before deleting a voice, deletes it after yes and leaves it after no', async () => {
    await open(library({ voices: [voice()] }));
    const button = () => q('voice-marta')?.querySelector('[data-testid="voice-delete"]') as HTMLButtonElement;
    button().click();
    await answerConfirm('no');
    await settle();
    expect(deleted).toEqual([]);
    expect(q('voice-marta')).not.toBeNull();
    button().click();
    await answerConfirm('yes');
    await settle();
    expect(deleted).toEqual(['marta']);
    expect(q('voice-marta')).toBeNull();
  });
});
