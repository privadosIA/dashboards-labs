import { TestBed } from '@angular/core/testing';

import { LanguageService } from './core/language';
import { VIDEOCLIP_OPTIONS } from './core/options';
import { ApiClient } from '@lab/api-client';

import { InMemoryVideoclip } from './port/in-memory.adapter';
import { ServerVideoclip } from './port/server.adapter';
import { VIDEOCLIP } from './port/tokens';
import { provideVideoclip } from './provide-videoclip';

describe('provideVideoclip', () => {
  it('speaks English when the host gave no language', () => {
    expect(TestBed.inject(LanguageService).lang).toBe('en');
  });

  it('gives the screens the language and the options of the host', () => {
    TestBed.configureTestingModule({ providers: [provideVideoclip({ lang: 'es', client: 'dashboard-full', memory: true, modelsLink: '/models' })] });
    expect(TestBed.inject(LanguageService).lang).toBe('es');
    expect(TestBed.inject(VIDEOCLIP_OPTIONS)).toEqual({ lang: 'es', client: 'dashboard-full', memory: true, modelsLink: '/models' });
  });

  it('makes the videoclip through the server by default', () => {
    TestBed.configureTestingModule({ providers: [provideVideoclip({ lang: 'en' }), { provide: ApiClient, useValue: {} }] });
    expect(TestBed.inject(VIDEOCLIP)).toBeInstanceOf(ServerVideoclip);
  });

  it('keeps it in memory when the host asks for the in-memory adapter', () => {
    TestBed.configureTestingModule({ providers: [provideVideoclip({ lang: 'en', memory: true })] });
    expect(TestBed.inject(VIDEOCLIP)).toBeInstanceOf(InMemoryVideoclip);
  });
});
