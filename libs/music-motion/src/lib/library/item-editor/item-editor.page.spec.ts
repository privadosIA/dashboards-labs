import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { provideLabForms } from '@lab/forms-kit';

import { InMemoryAnimation } from '../../animation/in-memory.adapter';
import { ANIMATION } from '../../animation/tokens';
import { MUSIC_MOTION_OPTIONS } from '../../core/options';
import { stubStorage } from '../../../testing/memory-storage';
import { assistTestProviders } from '../../../testing/assist';
import { ItemEditorPage, copyName } from './item-editor.page';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>';
const settle = async (fixture: ComponentFixture<unknown>) => {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
  }
  fixture.detectChanges();
};
const get = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const boxes = (el: HTMLElement) => el.querySelectorAll<HTMLTextAreaElement>('textarea');
const type = async (fixture: ComponentFixture<unknown>, box: HTMLTextAreaElement, value: string) => {
  box.value = value;
  box.dispatchEvent(new Event('input'));
  await settle(fixture);
};

const FOX = { manifest: { version: 1, name: 'fox', description: 'A fox', width: 400, height: 600, anchor: { x: 0.5, y: 1 }, default_pose: 'idle', default_expression: 'happy', expressions: ['happy'], poses: { idle: 'idle.svg' } }, files: { 'idle.svg': SVG } };

async function open(params: Record<string, string>, { lang = 'en' as 'es' | 'en', port = new InMemoryAnimation({ stepMs: 100 }), query = {} as Record<string, string> } = {}) {
  stubStorage();
  TestBed.configureTestingModule({
    providers: [
      ...assistTestProviders(),
      { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } },
      provideRouter([]),
      provideLabForms({ lang }),
      { provide: ANIMATION, useValue: port },
      { provide: ActivatedRoute, useValue: { snapshot: { paramMap: new Map(Object.entries(params)), queryParamMap: new Map(Object.entries(query)) } } },
    ],
  });
  const go = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(ItemEditorPage);
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, port, go };
}
const save = async (fixture: ComponentFixture<unknown>, el: HTMLElement) => {
  get(el, 'save')!.click();
  await settle(fixture);
};
const items = async (port: InMemoryAnimation, kind: 'character' | 'background') => new Promise<readonly { name: string; source: string }[]>((resolve) => port.libraryItems(kind).subscribe(resolve));

describe('ItemEditorPage: a new item', () => {
  it('starts from a template of the kind, with a field and a picture for each drawing the manifest names', async () => {
    const { el } = await open({ kind: 'character' });
    expect(el.querySelector('h1')!.textContent).toContain('New character');
    expect(boxes(el)).toHaveLength(2); // the manifest and the one drawing
    expect(JSON.parse(boxes(el)[0].value)).toMatchObject({ poses: { idle: 'idle.svg' } });
    expect(el.querySelector<HTMLImageElement>('[data-testid="picture-idle.svg"] img')!.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    TestBed.resetTestingModule();
    const bg = await open({ kind: 'background' }); // another kind has its own template
    expect(JSON.parse(boxes(bg.el)[0].value)).toHaveProperty('file', 'background.svg');
  });

  it('adds the item through the port, as the manifest and the files, and goes back to the library', async () => {
    const { fixture, el, port, go } = await open({ kind: 'character' });
    const manifest = JSON.parse(boxes(el)[0].value) as Record<string, unknown>;
    await type(fixture, boxes(el)[0], JSON.stringify({ ...manifest, name: 'robo' }));
    const add = vi.spyOn(port, 'addLibraryItem');
    await save(fixture, el);
    expect(add).toHaveBeenCalledWith('character', { manifest: { ...manifest, name: 'robo' }, files: { 'idle.svg': expect.stringContaining('<svg') } });
    expect((await items(port, 'character')).find((c) => c.name === 'robo')).toMatchObject({ source: 'user' });
    expect(go).toHaveBeenCalledWith(['/library']);
  });

  it('adds a drawing field when the manifest names another file, keeping what was typed in the others', async () => {
    const { fixture, el } = await open({ kind: 'character' });
    await type(fixture, boxes(el)[1], SVG);
    const manifest = JSON.parse(boxes(el)[0].value) as { poses: Record<string, string> };
    await type(fixture, boxes(el)[0], JSON.stringify({ ...manifest, poses: { ...manifest.poses, wave: 'wave.svg' } }));
    expect(boxes(el)).toHaveLength(3);
    expect(boxes(el)[1].value).toBe(SVG);
    expect(boxes(el)[2].value).toBe('');
    expect(get(el, 'picture-wave.svg')).not.toBeNull();
  });

  it('shows the server\'s problems one to a line, a script in a drawing included, and keeps the text', async () => {
    const { fixture, el, port } = await open({ kind: 'character' });
    await type(fixture, boxes(el)[1], '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    await save(fixture, el);
    expect(el.querySelectorAll('[data-testid="problems"] li').length).toBeGreaterThan(0);
    expect(get(el, 'problems')!.textContent).toContain('idle.svg: it has a script');
    expect(boxes(el)[1].value).toContain('<script>');
    expect(get(el, 'saved')).toBeNull();
    expect((await items(port, 'character')).some((c) => c.name === 'my-character')).toBe(false);
  });

  it('says a name the library already has, with the server\'s reason, and keeps the text', async () => {
    const port = new InMemoryAnimation({ stepMs: 100 });
    await new Promise<void>((resolve) => port.addLibraryItem('character', FOX).subscribe({ complete: resolve }));
    const { fixture, el } = await open({ kind: 'character' }, { port });
    const manifest = JSON.parse(boxes(el)[0].value) as Record<string, unknown>;
    await type(fixture, boxes(el)[0], JSON.stringify({ ...manifest, name: 'fox' }));
    await save(fixture, el);
    expect(get(el, 'refused')!.textContent).toContain('already has that name');
    expect(get(el, 'refused')!.textContent).toContain('"fox"');
    expect(JSON.parse(boxes(el)[0].value)).toHaveProperty('name', 'fox');
  });

  it('says a manifest that is not JSON yet, asks for no drawing and cannot be saved, until it is', async () => {
    const { fixture, el } = await open({ kind: 'character' });
    await type(fixture, boxes(el)[0], '{"name": ');
    expect(get(el, 'not-json')).not.toBeNull();
    expect(boxes(el)).toHaveLength(1);
    expect((get(el, 'save') as HTMLButtonElement).disabled).toBe(true);
    await type(fixture, boxes(el)[0], '{"name": "x"}');
    expect(get(el, 'not-json')).toBeNull();
    expect(get(el, 'no-drawings')).not.toBeNull();
  });

  it('says a text that is not an SVG, instead of a picture', async () => {
    const { fixture, el } = await open({ kind: 'character' });
    await type(fixture, boxes(el)[1], 'hello, I am not a drawing');
    expect(get(el, 'not-svg')).not.toBeNull();
    expect(el.querySelector('[data-testid="picture-idle.svg"] img')).toBeNull();
    await type(fixture, boxes(el)[1], '');
    expect(get(el, 'not-svg')).toBeNull(); // nothing typed is not a mistake yet
  });

  it('never puts a drawing in the page as markup', async () => {
    const { fixture, el } = await open({ kind: 'character' });
    await type(fixture, boxes(el)[1], '<svg xmlns="http://www.w3.org/2000/svg"><script>window.__owned = 1</script></svg>');
    expect(el.querySelector('[data-testid="pictures"] script')).toBeNull();
    expect(el.querySelector('[data-testid="pictures"] svg')).toBeNull();
    expect((window as unknown as Record<string, unknown>)['__owned']).toBeUndefined();
  });

  it('says there is nothing at a kind that is not one', async () => {
    const { el } = await open({ kind: 'part' });
    expect(get(el, 'unavailable')).not.toBeNull();
    expect(boxes(el)).toHaveLength(0);
  });
});

describe('ItemEditorPage: an item to change', () => {
  const withFox = async () => {
    const port = new InMemoryAnimation({ stepMs: 100 });
    await new Promise<void>((resolve) => port.addLibraryItem('character', FOX).subscribe({ complete: resolve }));
    return port;
  };

  it('rebuilds the manifest and the drawings from what the server keeps, and replaces on save', async () => {
    const port = await withFox();
    const { fixture, el } = await open({ kind: 'character', name: 'fox' }, { port });
    expect(el.querySelector('h1')!.textContent).toContain('Edit character: fox');
    expect(JSON.parse(boxes(el)[0].value)).toMatchObject({ version: 1, name: 'fox', description: 'A fox', poses: { idle: 'idle.svg' }, default_expression: 'happy' });
    expect(boxes(el)[1].value).toBe(SVG);
    const replace = vi.spyOn(port, 'replaceLibraryItem');
    const manifest = JSON.parse(boxes(el)[0].value) as Record<string, unknown>;
    await type(fixture, boxes(el)[0], JSON.stringify({ ...manifest, description: 'A red fox' }));
    await save(fixture, el);
    expect(replace).toHaveBeenCalledWith('character', 'fox', { manifest: { ...manifest, description: 'A red fox' }, files: { 'idle.svg': SVG } });
    expect(get(el, 'saved')).not.toBeNull();
    expect((await items(port, 'character')).find((c) => c.name === 'fox')).toBeDefined();
  });

  it('shows the refusal of a rename and keeps what was typed', async () => {
    const port = await withFox();
    const { fixture, el } = await open({ kind: 'character', name: 'fox' }, { port });
    const manifest = JSON.parse(boxes(el)[0].value) as Record<string, unknown>;
    await type(fixture, boxes(el)[0], JSON.stringify({ ...manifest, name: 'wolf' }));
    await save(fixture, el);
    expect(get(el, 'problems')!.textContent).toContain('the name must be "fox"');
    expect(JSON.parse(boxes(el)[0].value)).toHaveProperty('name', 'wolf');
  });

  it('opens the program\'s own character as something that cannot be changed, and one that does not exist as gone', async () => {
    const builtin = await open({ kind: 'character', name: 'bot' });
    expect(get(builtin.el, 'unavailable')!.textContent).toContain('comes with the program');
    expect(boxes(builtin.el)).toHaveLength(0);
    TestBed.resetTestingModule();
    const gone = await open({ kind: 'character', name: 'ghost' });
    expect(get(gone.el, 'unavailable')!.textContent).toContain('no longer in the library');
  });

  it('works for a background and in Spanish', async () => {
    const port = new InMemoryAnimation({ stepMs: 100 });
    await new Promise<void>((resolve) => port.addLibraryItem('background', { manifest: { version: 1, name: 'dusk', description: 'A dusk', file: 'dusk.svg' }, files: { 'dusk.svg': SVG } }).subscribe({ complete: resolve }));
    const { el } = await open({ kind: 'background', name: 'dusk' }, { port, lang: 'es' });
    expect(el.querySelector('h1')!.textContent).toContain('Editar fondo: dusk');
    expect(JSON.parse(boxes(el)[0].value)).toEqual({ version: 1, name: 'dusk', description: 'A dusk', file: 'background.svg' });
    expect(boxes(el)[1].value).toBe(SVG);
  });
});

describe('ItemEditorPage: a copy', () => {
  it('starts a new item as a copy of one that comes with the program: its manifest under the name <name>-copy and a drawing and picture for each pose', async () => {
    const { fixture, el, port, go } = await open({ kind: 'character' }, { query: { from: 'bot' } });
    expect(el.querySelector('h1')!.textContent).toContain('New character');
    expect(get(el, 'intro')!.textContent).toContain('A copy of “bot”');
    const manifest = JSON.parse(boxes(el)[0].value) as { name: string; poses: Record<string, string> };
    expect(manifest.name).toBe('bot-copy');
    expect(Object.keys(manifest.poses)).toEqual(['idle', 'wave']);
    expect(boxes(el)).toHaveLength(3); // the manifest and one drawing for each pose
    expect(el.querySelectorAll('[data-testid="pictures"] img')).toHaveLength(2);
    // saving adds it as a new item of the person's, and the original stays
    const add = vi.spyOn(port, 'addLibraryItem');
    await save(fixture, el);
    expect(add).toHaveBeenCalledWith('character', expect.objectContaining({ manifest: expect.objectContaining({ name: 'bot-copy' }) }));
    const list = await items(port, 'character');
    expect(list.find((c) => c.name === 'bot-copy')).toMatchObject({ source: 'user' });
    expect(list.find((c) => c.name === 'bot')).toMatchObject({ source: 'builtin' });
    expect(go).toHaveBeenCalledWith(['/library']);
  });

  it('copies one of the person\'s own, and a background', async () => {
    const port = new InMemoryAnimation({ stepMs: 100 });
    await new Promise<void>((resolve) => port.addLibraryItem('character', FOX).subscribe({ complete: resolve }));
    await new Promise<void>((resolve) => port.addLibraryItem('background', { manifest: { version: 1, name: 'dusk', description: 'A dusk', file: 'dusk.svg' }, files: { 'dusk.svg': SVG } }).subscribe({ complete: resolve }));
    const fox = await open({ kind: 'character' }, { port, query: { from: 'fox' } });
    expect(JSON.parse(boxes(fox.el)[0].value)).toMatchObject({ name: 'fox-copy', description: 'A fox' });
    TestBed.resetTestingModule();
    const dusk = await open({ kind: 'background' }, { port, query: { from: 'dusk' } });
    expect(JSON.parse(boxes(dusk.el)[0].value)).toMatchObject({ name: 'dusk-copy', file: 'background.svg' });
    expect(boxes(dusk.el)[1].value).toBe(SVG);
  });

  it('cuts a long name to 64 characters', () => {
    expect(copyName('a'.repeat(70))).toHaveLength(64);
    expect(copyName('bot')).toBe('bot-copy');
  });

  it('says an item that is gone is no longer in the library, and offers no form', async () => {
    const { el } = await open({ kind: 'character' }, { query: { from: 'ghost' } });
    expect(get(el, 'unavailable')!.textContent).toContain('no longer in the library');
    expect(boxes(el)).toHaveLength(0);
  });

  it('is a plain new item without a copy', async () => {
    const { el } = await open({ kind: 'character' });
    expect(JSON.parse(boxes(el)[0].value)).toHaveProperty('name', 'my-character');
    expect(get(el, 'intro')!.textContent).not.toContain('A copy of');
  });
});

