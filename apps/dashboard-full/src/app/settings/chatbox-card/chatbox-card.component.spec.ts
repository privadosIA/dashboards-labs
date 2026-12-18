import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { EngineAvailability } from '../../core/api.models';
import { EnginesStore } from '../../core/engines.store';
import { ChatboxCardComponent } from './chatbox-card.component';

const STOPPED: EngineAvailability = { available: false, mode: 'local', reason: 'not_running', container: { state: 'stopped' } };

describe('ChatboxCardComponent', () => {
  let fixture: ComponentFixture<ChatboxCardComponent>;
  let engines: { data: ReturnType<typeof signal<Record<string, EngineAvailability> | null>>; refresh: ReturnType<typeof vi.fn>; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; callError: ReturnType<typeof signal<string | null>> };
  const el = () => fixture.nativeElement as HTMLElement;
  const q = (id: string) => el().querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function show(chatbox: EngineAvailability | null) {
    engines = { data: signal<Record<string, EngineAvailability> | null>(chatbox ? { chatbox } : {}), refresh: vi.fn(() => Promise.resolve()), start: vi.fn(() => Promise.resolve()), stop: vi.fn(() => Promise.resolve()), callError: signal<string | null>(null) };
    TestBed.resetTestingModule();
    await TestBed.configureTestingModule({ imports: [ChatboxCardComponent], providers: [provideRouter([]), { provide: EnginesStore, useValue: engines }] }).compileComponents();
    fixture = TestBed.createComponent(ChatboxCardComponent);
    await settle();
  }

  it('says what it is, that it starts like the music generators and that nothing starts it by itself, and leads to the library of voices', async () => {
    await show(STOPPED);
    expect(el().textContent).toContain('Chatbox');
    expect(el().textContent).toContain('nada lo arranca');
    expect(q('chatbox-library')!.getAttribute('href')).toBe('/models/voices');
  });

  it('shows it stopped, starts it, then running with its port and the warning of the processor, and stops it', async () => {
    await show(STOPPED);
    expect(q('chatbox-state')!.textContent).toContain('Parado');
    (q('chatbox-start') as HTMLButtonElement).click();
    expect(engines.start).toHaveBeenCalledWith('chatbox');
    engines.data.set({ chatbox: { available: true, mode: 'local', container: { state: 'running', port: 4670, gpu: -1 } } });
    await settle();
    expect(q('chatbox-state')!.textContent).toContain('En marcha');
    expect(q('chatbox-state')!.textContent).toContain(':4670');
    expect(q('chatbox-cpu')).not.toBeNull();
    expect(q('chatbox-start')).toBeNull();
    q('chatbox-stop')!.click();
    expect(engines.stop).toHaveBeenCalledWith('chatbox');
  });

  it('says why it cannot start when the service is not installed or no engine has its models, and cannot be started', async () => {
    await show({ available: false, mode: 'local', reason: 'no_service', detail: 'run scripts/get-services.sh', container: { state: 'stopped' } });
    expect(q('chatbox-blocked')!.textContent).toContain('get-services.sh');
    expect((q('chatbox-start') as HTMLButtonElement).disabled).toBe(true);
    await show({ available: false, mode: 'local', reason: 'no_weights', container: { state: 'stopped' } });
    expect(q('chatbox-blocked')!.textContent).toContain('models/chatbox');
  });

  it('shows the server\'s refusal of a start in its words', async () => {
    await show(STOPPED);
    engines.callError.set('chatbox cannot be started: no GPU has the free memory');
    await settle();
    expect(q('chatbox-call-error')!.textContent).toContain('no GPU has the free memory');
  });

  it('has no card for a server that does not list it', async () => {
    await show(null);
    expect(el().querySelector('mo-panel')).toBeNull();
  });
});
