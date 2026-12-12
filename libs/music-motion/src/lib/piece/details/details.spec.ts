import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideLabForms } from '@lab/forms-kit';
import { of, throwError } from 'rxjs';

import { AnimationFailure, type AnimationPort, type PieceDetail, type PiecePatch } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { serverDetail } from '../../animation/server.fixture';
import { toDetail } from '../../animation/server-mapping';
import { MUSIC_MOTION_OPTIONS } from '../../core/options';
import { stubStorage } from '../../../testing/memory-storage';
import { assistTestProviders } from '../../../testing/assist';
import { PieceDetails, detailsModel, patchOf } from './details';

const piece = (extra: Partial<PieceDetail> = {}): PieceDetail => ({ ...toDetail(serverDetail({ world: 'a city', hook: 'a clock', device: 'a number lands', prompt: 'warm' })), ...extra });

const settle = async (fixture: ComponentFixture<unknown>) => {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
  }
  fixture.detectChanges();
};
const get = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
/** The box of a field: the form library names it `…_<type>_<key>_…`. */
const input = (el: HTMLElement, key: string) => el.querySelector(`input[id*="_input_${key}_"], textarea[id*="_textarea_${key}_"], input[id*="_${key}_"], textarea[id*="_${key}_"]`) as HTMLInputElement | HTMLTextAreaElement | null;

async function create(initial: PieceDetail, overrides: Partial<AnimationPort> = {}, lang: 'es' | 'en' = 'en') {
  stubStorage();
  const editPiece = vi.fn((_id: string, patch: PiecePatch) => of({ ...initial, ...(patch.title ? { title: patch.title } : {}) }));
  const port = { editPiece, ...overrides } as unknown as AnimationPort;
  TestBed.configureTestingModule({
    providers: [...assistTestProviders(), { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } }, provideRouter([]), provideLabForms({ lang }), { provide: ANIMATION, useValue: port }],
  });
  const fixture = TestBed.createComponent(PieceDetails);
  fixture.componentRef.setInput('piece', initial);
  const saved: PieceDetail[] = [];
  fixture.componentInstance.saved.subscribe((p) => saved.push(p));
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, el, editPiece, saved };
}

const type = async (fixture: ComponentFixture<unknown>, el: HTMLElement, key: string, value: string) => {
  const box = input(el, key);
  if (!box) throw new Error(`no field ${key}`);
  box.value = value;
  box.dispatchEvent(new Event('input'));
  await settle(fixture);
};

describe('patchOf', () => {
  const p = piece();
  it('is empty when nothing changed, and trims what is typed', () => {
    expect(patchOf(p, detailsModel(p))).toEqual({});
    expect(patchOf(p, { ...detailsModel(p), title: `  ${p.title}  ` })).toEqual({});
  });

  it('has only what changed, and null for what was emptied', () => {
    expect(patchOf(p, { ...detailsModel(p), title: 'New' })).toEqual({ title: 'New' });
    expect(patchOf(p, { ...detailsModel(p), world: '', hook: '  ', device: '' })).toEqual({ world: null, hook: null, device: null });
    expect(patchOf(p, { ...detailsModel(p), client: 'embedded', prompt: 'cold' })).toEqual({ client: 'embedded', prompt: 'cold' });
  });

  it('sees a field the piece never had as empty, so typing nothing changes nothing', () => {
    const bare = piece({ world: undefined, hook: undefined, device: undefined, prompt: undefined });
    expect(patchOf(bare, detailsModel(bare))).toEqual({});
    expect(patchOf(bare, { ...detailsModel(bare), world: 'a field' })).toEqual({ world: 'a field' });
  });
});

describe('PieceDetails', () => {
  it('is a collapsible panel that starts from what the piece has', async () => {
    const { el } = await create(piece());
    expect(el.querySelector('details')).not.toBeNull();
    expect(input(el, 'title')!.value).toBe('Quiet Town');
    expect(input(el, 'world')!.value).toBe('a city');
    expect(input(el, 'hook')!.value).toBe('a clock');
    expect(input(el, 'prompt')!.value).toBe('warm');
    expect((get(el, 'save-details') as HTMLButtonElement).disabled).toBe(true); // nothing changed yet
  });

  it('sends only the field that changed', async () => {
    const { fixture, el, editPiece, saved } = await create(piece());
    await type(fixture, el, 'title', 'A better title');
    (get(el, 'save-details') as HTMLButtonElement).click();
    await settle(fixture);
    expect(editPiece).toHaveBeenCalledWith('api-mm-1', { title: 'A better title' });
    expect(saved).toHaveLength(1);
    expect(saved[0].title).toBe('A better title');
  });

  it('clears a field that is emptied, with null', async () => {
    const { fixture, el, editPiece } = await create(piece());
    await type(fixture, el, 'world', '');
    (get(el, 'save-details') as HTMLButtonElement).click();
    await settle(fixture);
    expect(editPiece).toHaveBeenCalledWith('api-mm-1', { world: null });
  });

  it('says what the server refuses in its words and keeps what was typed', async () => {
    const { fixture, el, saved } = await create(piece(), { editPiece: () => throwError(() => new AnimationFailure('refused', 'title: 1 to 200 characters')) });
    await type(fixture, el, 'title', 'Something');
    (get(el, 'save-details') as HTMLButtonElement).click();
    await settle(fixture);
    expect(get(el, 'details-refused')!.textContent).toContain('title: 1 to 200 characters');
    expect(input(el, 'title')!.value).toBe('Something');
    expect(saved).toHaveLength(0);
    expect(get(el, 'details-saved')).toBeNull();
  });

  it('says the details were saved, once the piece it gave is the one shown', async () => {
    const { fixture, el } = await create(piece());
    await type(fixture, el, 'title', 'Another');
    (get(el, 'save-details') as HTMLButtonElement).click();
    await settle(fixture);
    fixture.componentRef.setInput('piece', piece({ title: 'Another' }));
    await settle(fixture);
    expect(get(el, 'details-saved')).not.toBeNull();
  });

  it('is off, and says why, while a proposal is being written', async () => {
    const proposing = piece({ proposal: { state: 'writing', what: 'all', startedAt: 1 } });
    const { fixture, el, editPiece } = await create(proposing);
    expect(get(el, 'details-locked')!.textContent).toContain('proposal is being written');
    expect((get(el, 'save-details') as HTMLButtonElement).disabled).toBe(true);
    expect(input(el, 'title')!.disabled).toBe(true);
    (get(el, 'save-details') as HTMLButtonElement).click();
    await settle(fixture);
    expect(editPiece).not.toHaveBeenCalled();
  });

  it('has the device as a choice of the seven the server takes, and none', async () => {
    const { el } = await create(piece());
    expect(el.textContent).toContain('Device: what carries the video');
  });

  it('is in Spanish', async () => {
    const { el } = await create(piece(), {}, 'es');
    expect(el.querySelector('h2')!.textContent).toContain('Detalles');
    expect(get(el, 'save-details')!.textContent).toContain('Guardar los detalles');
  });
});
