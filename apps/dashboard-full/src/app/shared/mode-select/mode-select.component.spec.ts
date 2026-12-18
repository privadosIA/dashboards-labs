import { TestBed } from '@angular/core/testing';

import { EnvironmentReport } from '../../core/api.models';
import { EnvironmentStore } from '../../core/environment.store';
import { KindFilterStore } from '../../core/kind-filter.store';
import { ModeFilterStore } from '../../core/mode-filter.store';
import { ModeSelectComponent } from './mode-select.component';

describe('ModeSelectComponent', () => {
  const blender = (present: boolean) => TestBed.inject(EnvironmentStore).report.set({ binaries: [{ name: 'blender', required: false, present }], voices: [], loras: [], gpus: [], models: [] } as unknown as EnvironmentReport);
  async function create() {
    await TestBed.configureTestingModule({ imports: [ModeSelectComponent] }).compileComponents();
    const fixture = TestBed.createComponent(ModeSelectComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('shows the chosen modes, video by default', async () => {
    const f = await create();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('mat-select')).toBeTruthy();
    expect(el.textContent).toContain('Vídeo');
    expect(el.textContent).not.toContain('Música');
  });

  it('is the shared preference: choosing in the store is seen, and choosing here is stored', async () => {
    const f = await create();
    const store = TestBed.inject(ModeFilterStore);
    store.set(['video', 'music']);
    f.detectChanges();
    await f.whenStable();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Vídeo, Música');
    (f.componentInstance as unknown as { change(m: string[]): void }).change(['images']);
    expect([...store.modes()]).toEqual(['images']);
  });

  it('offers Animation only where the screen asks for it, and keeps it apart from the project modes', async () => {
    const f = await create();
    blender(true);
    f.componentRef.setInput('animations', false);
    f.detectChanges();
    const opts = (f.componentInstance as unknown as { options(): string[] }).options;
    expect(opts()).toEqual(['video', 'images', 'music', 'models3d']);
    f.componentRef.setInput('animations', true);
    f.detectChanges();
    expect(opts()).toEqual(['video', 'images', 'music', 'models3d', 'animation']);
    const store = TestBed.inject(ModeFilterStore);
    (f.componentInstance as unknown as { change(m: string[]): void }).change(['video', 'animation']);
    expect([...store.modes()]).toEqual(['video']);
    expect(store.animations()).toBe(true);
    (f.componentInstance as unknown as { change(m: string[]): void }).change(['video']);
    expect(store.animations()).toBe(false);
  });

  it('does not offer 3D models without Blender, nor before the report is known', async () => {
    const f = await create();
    const opts = (f.componentInstance as unknown as { options(): string[] }).options;
    expect(opts()).toEqual(['video', 'images', 'music']);
    blender(false);
    expect(opts()).toEqual(['video', 'images', 'music']);
  });

  it('says so when no mode is chosen', async () => {
    const f = await create();
    TestBed.inject(ModeFilterStore).set([]);
    f.detectChanges();
    await f.whenStable();
    f.detectChanges();
    expect((f.nativeElement as HTMLElement).textContent).toContain('Ninguno');
  });

  it('also chooses where the projects were made, both by default', async () => {
    const f = await create();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="origin-select"]')).toBeTruthy();
    expect(el.textContent).toContain('Escritorio, Móvil');
    (f.componentInstance as unknown as { changeOrigins(o: string[]): void }).changeOrigins(['mobile']);
    f.detectChanges();
    await f.whenStable();
    expect([...TestBed.inject(ModeFilterStore).origins()]).toEqual(['mobile']);
    expect(el.textContent).not.toContain('Escritorio');
  });

  it('can leave the modes out for a screen that has only one (the song library)', async () => {
    await TestBed.configureTestingModule({ imports: [ModeSelectComponent] }).compileComponents();
    const f = TestBed.createComponent(ModeSelectComponent);
    f.componentRef.setInput('modes', false);
    await f.whenStable();
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('[data-testid="mode-select"]')).toBeNull();
    expect(el.querySelector('[data-testid="origin-select"]')).toBeTruthy();
  });
});

describe('ModeSelectComponent: the kind of project', () => {
  async function create() {
    await TestBed.configureTestingModule({ imports: [ModeSelectComponent] }).compileComponents();
    const fixture = TestBed.createComponent(ModeSelectComponent);
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }
  const el = (f: { nativeElement: unknown }) => f.nativeElement as HTMLElement;

  it('is drawn with the modes and says every kind is shown while none is chosen', async () => {
    const f = await create();
    expect(el(f).querySelector('[data-testid="kind-select"]')).toBeTruthy();
    expect(el(f).querySelector('[data-testid="kinds-all"]')?.textContent).toContain('Todos los tipos');
  });

  it('offers the six kinds, in the words of the person', async () => {
    const f = await create();
    (el(f).querySelector('[data-testid="kind-select"]') as HTMLElement).click();
    f.detectChanges();
    await f.whenStable();
    const options = [...document.querySelectorAll('mat-option[data-testid^="kind-option-"]')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['Proyectos normales', 'Historias', 'Videoclips', 'Generaciones', 'Retoques de imagen', 'Ediciones de vídeo', 'Modelos 3D']);
  });

  it('is the shared preference: choosing here is stored and seen by the store, and the store is seen here', async () => {
    const f = await create();
    const store = TestBed.inject(KindFilterStore);
    (f.componentInstance as unknown as { changeKinds(k: string[]): void }).changeKinds(['story']);
    expect([...store.chosen()]).toEqual(['story']);
    f.detectChanges();
    expect(el(f).querySelector('[data-testid="kinds-all"]')).toBeNull();
    expect(el(f).querySelector('[data-testid="kind-select"]')?.textContent).toContain('Historias');
    store.set(['generation', 'story']);
    f.detectChanges();
    expect(el(f).querySelector('[data-testid="kind-select"]')?.textContent).toContain('Historias, Generaciones');
  });

  it('can be turned off by a page that cannot narrow by kind, and the modes stay', async () => {
    const f = await create();
    f.componentRef.setInput('kinds', false);
    f.detectChanges();
    expect(el(f).querySelector('[data-testid="kind-select"]')).toBeNull();
    expect(el(f).querySelector('[data-testid="origin-select"]')).toBeTruthy();
  });
});
