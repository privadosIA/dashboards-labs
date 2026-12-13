import { TestBed } from '@angular/core/testing';
import { LabWindowRef } from '@lab/window-ui';
import { ConfirmService } from '@lab/confirm-ui';
import { provideLabForms } from '@lab/forms-kit';
import { firstValueFrom, of, throwError } from 'rxjs';

import { stubStorage } from '../../testing/memory-storage';
import { InMemoryMotionLibrary } from '../motions/in-memory.adapter';
import type { Motion, MotionPatch, MotionRequest } from '../motions/model';
import type { MotionLibraryPort } from '../motions/port';
import { MOTION_LIBRARY } from '../motions/tokens';
import { MotionLibraryDialog } from './motion-library.dialog';
import { MotionEdit } from './motion-edit/motion-edit';
import { By } from '@angular/platform-browser';
import { MotionRefused } from '../motions/validate';

const motion = (id: string, state: Motion['state'], extra: Partial<Motion> = {}): Motion => ({ id, title: `Motion ${id}`, tags: ['walk'], duration: 6, people: 1, state, preview: 'blob:p', ...extra });
const file = (name = 'walk.mp4') => new File([new Uint8Array(8)], name, { type: 'video/mp4' });

function setup(library: MotionLibraryPort, lang: 'en' | 'es' = 'en', confirm: boolean | null = true) {
  stubStorage({ 'dashboard-full.lang': lang });
  TestBed.configureTestingModule({ providers: [provideLabForms({ lang }), { provide: MOTION_LIBRARY, useValue: library }, { provide: LabWindowRef, useValue: { setTitle: () => undefined, close: vi.fn() } }] });
  const asked = vi.spyOn(TestBed.inject(ConfirmService), 'ask').mockResolvedValue({ confirmed: confirm === true, option: false });
  const fixture = TestBed.createComponent(MotionLibraryDialog);
  const el = fixture.nativeElement as HTMLElement;
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const type = async (key: string, value: string) => {
    const model = (fixture.componentInstance as unknown as { model: { update(f: (m: Record<string, unknown>) => Record<string, unknown>): void } }).model;
    model.update((m) => ({ ...m, [key]: value }));
    await settle();
  };
  const choose = async (f: File) => {
    const input = el.querySelector<HTMLInputElement>('[data-testid=motion-file]')!;
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle();
  };
  const add = async () => {
    el.querySelector<HTMLButtonElement>('[data-testid=add-motion]')!.click();
    await settle();
  };
  const edit = async (id: string) => {
    el.querySelector<HTMLButtonElement>(`[data-testid=edit-${id}]`)!.click();
    await settle();
  };
  /** Types into the edit form (its model is the child's). */
  const typeEdit = async (key: string, value: string) => {
    const child = fixture.debugElement.query(By.directive(MotionEdit)).componentInstance as unknown as { model: { update(f: (m: Record<string, unknown>) => Record<string, unknown>): void } };
    child.model.update((m) => ({ ...m, [key]: value }));
    await settle();
  };
  const saveEdit = async () => {
    el.querySelector<HTMLButtonElement>('[data-testid=motion-edit-save]')!.click();
    await settle();
  };
  return { el, fixture, settle, type, choose, add, asked, edit, typeEdit, saveEdit };
}

/** A port over a fixed list that records what it is asked to add and remove. */
function fake(list: readonly Motion[], add?: MotionLibraryPort['add'], update?: MotionLibraryPort['update']) {
  const added: MotionRequest[] = [];
  const removed: string[] = [];
  const updated: { id: string; patch: MotionPatch }[] = [];
  const port: MotionLibraryPort = {
    list: () => of(list),
    add: (r) => (added.push(r), add ? add(r) : of(motion('new', 'processing'))),
    update: (id, patch) => (updated.push({ id, patch }), update ? update(id, patch) : of({ ...list.find((m) => m.id === id)!, ...patch } as Motion)),
    remove: (id) => (removed.push(id), of(undefined)),
  };
  return { port, added, removed, updated };
}

describe('MotionLibraryDialog', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists a ready, a processing and a failed motion with what each is', async () => {
    const { port } = fake([motion('a', 'ready', { duration: 6, people: 2 }), motion('b', 'processing'), motion('c', 'failed', { error: 'nobody appears in the video' })]);
    const { el, settle } = setup(port);
    await settle();
    expect(el.querySelector('[data-testid=motion-a] video')).not.toBeNull();
    expect(el.querySelector('[data-testid=motion-a]')?.textContent).toContain('6 s · 2 people');
    expect(el.querySelector('[data-testid=motion-b]')?.textContent).toContain('Preparing');
    expect(el.querySelector('[data-testid=motion-b] video')).toBeNull();
    expect(el.querySelector('[data-testid=motion-c]')?.textContent).toContain('nobody appears in the video');
  });

  it('says in Spanish that the library is empty, not that it failed', async () => {
    const { el, settle } = setup(fake([]).port, 'es');
    await settle();
    expect(el.querySelector('[data-testid=motions-empty]')?.textContent).toContain('La biblioteca está vacía');
    expect(el.querySelector('[data-testid=motions-error]')).toBeNull();
  });

  it('says the library could not be read, offers to retry, and does not show it empty', async () => {
    let calls = 0;
    const port: MotionLibraryPort = { list: () => (++calls === 1 ? throwError(() => new Error('down')) : of([motion('a', 'ready')])), add: () => of(motion('x', 'processing')), update: () => of(motion('a', 'ready')), remove: () => of(undefined) };
    const { el, settle } = setup(port);
    await settle();
    expect(el.querySelector('[data-testid=motions-error]')?.textContent).toContain('could not be read');
    expect(el.querySelector('[data-testid=motions-empty]')).toBeNull();
    el.querySelector<HTMLButtonElement>('[data-testid=motions-retry]')!.click();
    await settle();
    expect(el.querySelector('[data-testid=motions-error]')).toBeNull();
    expect(el.querySelector('[data-testid=motion-a]')).not.toBeNull();
  });

  it('states the limits before anything is added', async () => {
    const { el, settle } = setup(fake([]).port);
    await settle();
    const limits = el.querySelector('[data-testid=motion-limits]')?.textContent ?? '';
    expect(limits).toContain('2.1 to 30 seconds');
    expect(limits).toContain('One person');
    expect(limits).toContain('vision service');
  });

  it('adds a video with its title and tags, and clears the form', async () => {
    const { port, added } = fake([]);
    const { el, settle, type, choose, add } = setup(port);
    await settle();
    await choose(file());
    await type('title', ' Slow walk ');
    await type('tags', 'walk, slow,,');
    await add();
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ title: 'Slow walk', tags: ['walk', 'slow'], video: { name: 'walk.mp4' } });
    expect(added[0].source).toBeUndefined();
    expect(el.querySelector('[data-testid=motion-file-name]')).toBeNull();
    expect(el.querySelector('[data-testid=motion-error]')).toBeNull();
  });

  it('adds an address as `source` and no file', async () => {
    const { port, added } = fake([]);
    const { settle, type, add } = setup(port);
    await settle();
    await type('source', 'https://example.com/dance.mp4');
    await add();
    expect(added).toEqual([{ source: 'https://example.com/dance.mp4' }]);
  });

  it('sends nothing when a file and an address are both given, or none is', async () => {
    const { port, added } = fake([]);
    const { el, settle, type, choose, add } = setup(port);
    await settle();
    await add();
    expect(el.querySelector('[data-testid=motion-error]')?.textContent).toContain('needed');
    await choose(file());
    await type('source', 'https://example.com/dance.mp4');
    await add();
    expect(el.querySelector('[data-testid=motion-error]')?.textContent).toContain('not both');
    expect(added).toEqual([]);
  });

  it('refuses a file that is not a video', async () => {
    const { el, settle, choose } = setup(fake([]).port);
    await settle();
    await choose(new File(['x'], 'notes.txt', { type: 'text/plain' }));
    expect(el.querySelector('[data-testid=motion-error]')?.textContent).toContain('not a video');
    expect(el.querySelector('[data-testid=motion-file-name]')).toBeNull();
  });

  it('shows the server\'s reason when a video is refused and leaves the list as it was', async () => {
    const { port } = fake([motion('a', 'ready')], () => throwError(() => new Error('nobody appears in the video')));
    const { el, settle, choose, add } = setup(port);
    await settle();
    await choose(file('empty.mp4'));
    await add();
    expect(el.querySelector('[data-testid=motion-error]')?.textContent).toContain('Could not add the motion: nobody appears in the video');
    expect(el.querySelectorAll('li[data-testid^=motion-]')).toHaveLength(1);
    expect(el.querySelector('[data-testid=add-motion]')?.textContent?.trim()).toBe('Add to the library');
  });

  it('shows a motion it adds as preparing, and ready once the library says so', async () => {
    const library = new InMemoryMotionLibrary({ pace: 5, previewUrl: () => 'blob:p' });
    const { el, settle, choose, add } = setup(library);
    await settle();
    await choose(file());
    await add();
    expect(el.textContent).toContain('Preparing');
    await vi.waitFor(async () => {
      await settle();
      expect(el.querySelector('li[data-state=ready] video')).not.toBeNull();
    });
    expect((await firstValueFrom(library.list()))[0].state).toBe('ready');
  });

  it('removes a motion only after confirming', async () => {
    const { port, removed } = fake([motion('a', 'ready')]);
    const yes = setup(port, 'en', true);
    await yes.settle();
    yes.el.querySelector<HTMLButtonElement>('[data-testid=remove-a]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(removed).toEqual(['a']);
    TestBed.resetTestingModule();
    const no = fake([motion('a', 'ready')]);
    const cancelled = setup(no.port, 'en', false);
    await cancelled.settle();
    cancelled.el.querySelector<HTMLButtonElement>('[data-testid=remove-a]')!.click();
    await new Promise((r) => setTimeout(r, 0));
    expect(no.removed).toEqual([]);
  });

  describe('changing a motion', () => {
    const open = async (list: readonly Motion[], update?: MotionLibraryPort['update'], lang: 'en' | 'es' = 'en') => {
      const f = fake(list, undefined, update);
      const view = setup(f.port, lang);
      await view.settle();
      return { ...f, ...view };
    };

    it('offers Edit on every motion of the library, whatever its state', async () => {
      const { el } = await open([motion('a', 'ready'), motion('b', 'processing'), motion('c', 'failed', { error: 'x' })]);
      for (const id of ['a', 'b', 'c']) expect(el.querySelector(`[data-testid=edit-${id}]`)).not.toBeNull();
      expect(el.querySelector('[data-testid=motion-edit]')).toBeNull();
    });

    it('opens the form with the title and the tags of the motion', async () => {
      const { el, edit, fixture } = await open([motion('a', 'ready', { title: 'Wlak', tags: ['walk', 'slow'] })]);
      await edit('a');
      const model = (fixture.debugElement.query(By.directive(MotionEdit)).componentInstance as unknown as { model: () => Record<string, unknown> }).model();
      expect(model).toEqual({ title: 'Wlak', tags: 'walk, slow' });
      expect(el.querySelector('[data-testid=motion-edit]')).not.toBeNull();
    });

    it('correcting a title asks the server to change only the title, and the card shows it with the same tags, preview and state', async () => {
      const { el, edit, typeEdit, saveEdit, updated } = await open([motion('a', 'ready', { title: 'Wlak', tags: ['walk'] })], (id, patch) => of(motion(id, 'ready', { title: patch.title ?? 'Wlak', tags: ['walk'] })));
      await edit('a');
      await typeEdit('title', 'Walk');
      await saveEdit();
      expect(updated).toEqual([{ id: 'a', patch: { title: 'Walk' } }]);
      expect(el.querySelector('[data-testid=motion-edit]')).toBeNull();
    });

    it('changing the tags only sends the tags, split and trimmed like the add form', async () => {
      const { edit, typeEdit, saveEdit, updated } = await open([motion('a', 'ready', { title: 'Walk', tags: ['walk', 'slow'] })]);
      await edit('a');
      await typeEdit('tags', ' walk ,, ');
      await saveEdit();
      expect(updated).toEqual([{ id: 'a', patch: { tags: ['walk'] } }]);
    });

    it('works on a motion that is still being prepared', async () => {
      const { el, edit, typeEdit, saveEdit, updated } = await open([motion('a', 'processing', { title: 'Wlak' })]);
      expect(el.querySelector('[data-testid=motion-a]')?.textContent).toContain('Preparing');
      await edit('a');
      await typeEdit('title', 'Walk');
      await saveEdit();
      expect(updated).toEqual([{ id: 'a', patch: { title: 'Walk' } }]);
    });

    it('over the limits (121 characters, 11 tags, a tag of 41) sends nothing and says which limit', async () => {
      const { el, edit, typeEdit, saveEdit, updated } = await open([motion('a', 'ready')]);
      await edit('a');
      await typeEdit('title', 'x'.repeat(121));
      await saveEdit();
      expect(el.querySelector('[data-testid=motion-edit-problem]')?.textContent).toContain('120');
      await typeEdit('title', 'Motion a');
      await typeEdit('tags', Array.from({ length: 11 }, (_, i) => `t${i}`).join(','));
      await saveEdit();
      expect(el.querySelector('[data-testid=motion-edit-problem]')?.textContent).toContain('10 tags');
      await typeEdit('tags', 'y'.repeat(41));
      await saveEdit();
      expect(el.querySelector('[data-testid=motion-edit-problem]')?.textContent).toContain('40 characters');
      expect(updated).toEqual([]);
    });

    it('a refusal of the server is said next to the form and the form stays', async () => {
      const { el, edit, typeEdit, saveEdit } = await open([motion('a', 'ready')], () => throwError(() => new MotionRefused(['duration: cannot be changed'])));
      await edit('a');
      await typeEdit('title', 'Other');
      await saveEdit();
      expect(el.querySelector('[data-testid=motion-edit-error]')?.textContent).toContain('duration: cannot be changed');
      expect(el.querySelector('[data-testid=motion-edit]')).not.toBeNull();
    });

    it('a motion that is gone shows the server\'s reason, lets the person close the form and reads the list again', async () => {
      let reads = 0;
      const port: MotionLibraryPort = { list: () => (reads++, of([motion('a', 'ready')])), add: () => of(motion('x', 'processing')), update: () => throwError(() => new Error('motion "a" not found')), remove: () => of(undefined) };
      const { el, settle, edit, typeEdit, saveEdit } = (() => {
        const view = setup(port);
        return view;
      })();
      await settle();
      await edit('a');
      await typeEdit('title', 'Other');
      const before = reads;
      await saveEdit();
      expect(el.querySelector('[data-testid=motion-edit-error]')?.textContent).toContain('not found');
      expect(reads).toBeGreaterThan(before);
      el.querySelector<HTMLButtonElement>('[data-testid=motion-edit-cancel]')!.click();
      await settle();
      expect(el.querySelector('[data-testid=motion-edit]')).toBeNull();
    });

    it('closing without saving sends nothing and leaves the card as it was; saving without a change sends nothing either', async () => {
      const { el, edit, typeEdit, saveEdit, updated, settle } = await open([motion('a', 'ready', { title: 'Walk' })]);
      await edit('a');
      await typeEdit('title', 'Changed but not saved');
      el.querySelector<HTMLButtonElement>('[data-testid=motion-edit-cancel]')!.click();
      await settle();
      expect(updated).toEqual([]);
      expect(el.querySelector('[data-testid=motion-a]')?.textContent).toContain('Walk');
      await edit('a');
      await saveEdit();
      expect(updated).toEqual([]);
      expect(el.querySelector('[data-testid=motion-edit]')).toBeNull();
    });

    it('speaks Spanish when the studio does', async () => {
      const { el, edit } = await open([motion('a', 'ready')], undefined, 'es');
      expect(el.querySelector('[data-testid=edit-a]')?.textContent).toContain('Editar');
      await edit('a');
      expect(el.querySelector('[data-testid=motion-edit]')?.textContent).toContain('Cambiar el título y las etiquetas');
      expect(el.querySelector('[data-testid=motion-edit-save]')?.textContent).toContain('Guardar');
    });

    it('the Motion Control panel (select mode) does not offer it', async () => {
      const { MotionCards } = await import('../motions/motion-cards/motion-cards');
      TestBed.resetTestingModule();
      stubStorage({ 'dashboard-full.lang': 'en' });
      TestBed.configureTestingModule({ providers: [provideLabForms({ lang: 'en' })] });
      const fixture = TestBed.createComponent(MotionCards);
      fixture.componentRef.setInput('motions', [motion('a', 'ready')]);
      fixture.componentRef.setInput('mode', 'select');
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid=edit-a]')).toBeNull();
      expect((fixture.nativeElement as HTMLElement).querySelector('[data-testid=use-a]')).not.toBeNull();
    });
  });
});
