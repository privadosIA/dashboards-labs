import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import type { WriterOption } from '@lab/story-kit';

import { STORY_STUDIO_OPTIONS } from '../../core/options';
import { AUTO, WriterPick, type WriterChoice } from './writer-pick';

const option = (provider: string, model: string, over: Partial<WriterOption> = {}): WriterOption => ({ provider, name: provider.toUpperCase(), model, remote: false, isDefault: false, ...over });
const CATALOG = [option('ollama', 'llama:3b', { sizeBytes: 2e9 }), option('ollama', 'qwen:7b', { sizeBytes: 4.7e9, isDefault: true, slowOnCpu: true }), option('openai', 'gpt-x', { remote: true })];

@Component({ imports: [WriterPick], template: '<lab-writer-pick [options]="options()" [(value)]="value" [enabled]="enabled()" />' })
class Host {
  options = signal<readonly WriterOption[]>(CATALOG);
  value = signal<WriterChoice>(AUTO);
  enabled = signal(true);
}

describe('WriterPick', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  const el = () => fixture.nativeElement as HTMLElement;
  const q = (id: string) => el().querySelector(`[data-testid="${id}"]`) as HTMLSelectElement;
  const labels = (id: string) => Array.from(q(id).querySelectorAll('option')).map((o) => o.textContent?.trim());
  const change = async (id: string, value: string) => {
    q(id).value = value;
    q(id).dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function open(lang: 'en' | 'es' = 'en') {
    TestBed.configureTestingModule({ providers: [{ provide: STORY_STUDIO_OPTIONS, useValue: { lang } }] });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('starts on Automatic, lists each provider once and has no model to choose', async () => {
    await open();
    expect(labels('writer-provider')).toEqual(['The one the assistant is routed to', 'OLLAMA', 'OPENAI']);
    expect(q('writer-model').disabled).toBe(true);
    expect(host.value()).toEqual(AUTO);
  });

  it('chooses the default model of a provider, lists its models with what they cost, and changes the model', async () => {
    await open();
    await change('writer-provider', 'ollama');
    expect(host.value()).toEqual({ provider: 'ollama', model: 'qwen:7b' });
    expect(q('writer-model').disabled).toBe(false);
    expect(labels('writer-model')).toEqual(['llama:3b · 2.0 GB', 'qwen:7b · 4.7 GB · the one used when none is named · about 20 times slower on the CPU']);
    await change('writer-model', 'llama:3b');
    expect(host.value()).toEqual({ provider: 'ollama', model: 'llama:3b' });
  });

  it('marks a remote model without forbidding it, and goes back to Automatic', async () => {
    await open();
    await change('writer-provider', 'openai');
    expect(host.value()).toEqual({ provider: 'openai', model: 'gpt-x' });
    expect(labels('writer-model')).toEqual(['gpt-x · sends the words to another address']);
    expect(q('writer-model').querySelector('option')!.disabled).toBe(false);
    await change('writer-provider', '');
    expect(host.value()).toEqual(AUTO);
  });

  it('offers only Automatic when the server lists nothing, and cannot be changed while something is written', async () => {
    await open();
    host.options.set([]);
    host.enabled.set(false);
    fixture.detectChanges();
    expect(labels('writer-provider')).toEqual(['The one the assistant is routed to']);
    expect(q('writer-provider').disabled).toBe(true);
  });

  it('is all in Spanish when the host says so', async () => {
    await open('es');
    expect(labels('writer-provider')[0]).toBe('El modelo al que está dirigido el asistente');
    expect(el().textContent).toContain('Proveedor');
  });
});
