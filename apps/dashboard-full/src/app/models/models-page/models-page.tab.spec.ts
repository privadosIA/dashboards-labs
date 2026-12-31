import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { fakeEngines } from '../../core/engines.fake';
import { EnginesStore } from '../../core/engines.store';
import { fakeStorage } from '../../core/storage-fake';
import { ModelsPageComponent } from './models-page.component';

describe('ModelsPageComponent: the tab of the address', () => {
  const open = (tab: string | null) => {
    vi.stubGlobal('localStorage', fakeStorage());
    vi.stubGlobal('sessionStorage', fakeStorage());
    TestBed.configureTestingModule({
      imports: [ModelsPageComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: EnginesStore, useValue: fakeEngines() },
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(tab ? { tab } : {}) } } },
      ],
    });
    const fixture = TestBed.createComponent(ModelsPageComponent);
    const page = fixture.componentInstance as unknown as { tab(): number; groups: { id: string }[] };
    TestBed.inject(HttpTestingController).match(() => true); // what the page asks for on opening is not what is looked at here
    return page;
  };

  afterEach(() => vi.unstubAllGlobals());

  it('opens the voices from a link with ?tab=voice, so that Environment leads to where a voice is installed', () => {
    const page = open('voice');
    expect(page.groups[page.tab()].id).toBe('voice');
  });

  it('opens the first tab with no tab, or one that does not exist', () => {
    expect(open(null).tab()).toBe(0);
    TestBed.resetTestingModule();
    expect(open('nope').tab()).toBe(0);
  });
});
