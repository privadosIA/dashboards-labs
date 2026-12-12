import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ANIMATION, InMemoryAnimation } from '@lab/music-motion';

import { MOTION_EDIT_OPTIONS } from '../../../core/options';
import { FlowStore } from '../../flow.store';
import { memoryFlowStore, settle, testPlan } from '../../flow.testing';
import { MapCard } from './map-card';

async function create(options: { libraryKey?: string | null; auto?: boolean; lang?: 'es' | 'en'; features?: string[]; planSeparate?: boolean | 'auto' } = {}) {
  const store = memoryFlowStore();
  const animation = new InMemoryAnimation({ transcribeMs: 5, ...(options.features ? { features: options.features } : {}) });
  const first = (await firstValueFrom(animation.songs()))[0];
  const plan = testPlan();
  store.start('a neon track', options.planSeparate === undefined ? plan : { ...plan, animation: { ...plan.animation, choices: { ...plan.animation.choices, separate: options.planSeparate } } });
  if (options.libraryKey !== null) store.setRefs({ songId: first.project, libraryKey: options.libraryKey ?? first.key });
  if (options.auto) store.setAuto('map', true);
  store.run('song');
  store.complete('song');
  store.continue();
  TestBed.configureTestingModule({ providers: [{ provide: MOTION_EDIT_OPTIONS, useValue: { lang: options.lang ?? 'en' } }, { provide: FlowStore, useValue: store }, { provide: ANIMATION, useValue: animation }] });
  const fixture = TestBed.createComponent(MapCard);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const get = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const click = async (id: string) => {
    get(id)!.click();
    await settle(fixture);
  };
  return { fixture, el, get, click, store, animation, first };
}

describe('MapCard', () => {
  // The test environment has no modal dialog: it is open while it has the attribute.
  beforeAll(() => {
    const proto = HTMLDialogElement.prototype as { showModal?: () => void; close?: () => void };
    proto.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    proto.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
  });

  it('makes the piece from the library song with the plan choices and the prompt, and shows what was sent and the map', async () => {
    const { get, store, animation } = await create();
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    expect(get('sent')!.textContent).toContain('typographic');
    expect(get('sent')!.textContent).toContain('1280x720');
    const pieceId = store.flow()?.refs.pieceId;
    expect(pieceId).toBeTruthy();
    expect((await firstValueFrom(animation.pieces())).map((p) => p.id)).toContain(pieceId);
    expect((await firstValueFrom(animation.piece(pieceId!))).title).toBe(store.flow()?.steps.map.result?.['title']);
  });

  it('reviews the map: duration, tempo, sections and the words count', async () => {
    const { get, fixture, store } = await create();
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    await settle(fixture);
    expect(get('summary')!.textContent).toMatch(/\d+ s · \d+ bpm · \d+ sections · \d+ words/);
  });

  it('offers Hear again while the words are estimated, asks first, and then says where the times come from, with the counts', async () => {
    const { get, click, fixture, store } = await create();
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    await settle(fixture);
    expect(get('words-note')!.textContent).toContain('Estimated');
    expect(get('transcribe')!.textContent).toContain('Hear again');
    await click('transcribe');
    expect((get('hear-dialog') as HTMLDialogElement).open).toBe(true);
    expect((get('hear-auto') as HTMLInputElement).checked).toBe(true);
    await click('hear-confirm');
    await vi.waitFor(async () => {
      await settle(fixture);
      expect(get('words-note')!.textContent).toContain('Heard on the separated voice');
    });
    expect(get('words-counts')!.textContent).toMatch(/\d+ of \d+ heard · \d+ on the attack/);
    // the server times the words: it can be asked again
    expect(get('transcribe')).not.toBeNull();
    expect(store.flow()?.steps.map.result).toMatchObject({ wordsEstimated: false, wordsSource: 'heard-voice' });
  });

  it('sends the choice of the voice with the call, and starts from the one the plan made', async () => {
    const { get, click, fixture, store, animation } = await create({ planSeparate: false });
    const transcribe = vi.spyOn(animation, 'transcribe');
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    await settle(fixture);
    await click('transcribe');
    expect((get('hear-no') as HTMLInputElement).checked).toBe(true);
    await click('hear-yes');
    await click('hear-confirm');
    await vi.waitFor(() => expect(transcribe).toHaveBeenCalledWith(store.flow()!.refs.pieceId, { separate: true }));
  });

  it('calls transcribe as before, with no dialog and no choice, on a server that does not time the words, and only while they are estimated', async () => {
    const { get, click, fixture, store, animation } = await create({ features: [] });
    const transcribe = vi.spyOn(animation, 'transcribe');
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    await settle(fixture);
    expect(get('words-note')!.textContent).toContain('estimate');
    await click('transcribe');
    expect(get('hear-dialog') === null || !(get('hear-dialog') as HTMLDialogElement).open).toBe(true);
    await vi.waitFor(async () => {
      await settle(fixture);
      expect(get('words-note')!.textContent).toContain('heard');
    });
    expect(transcribe).toHaveBeenCalledTimes(1);
    expect(transcribe.mock.calls[0]).toEqual([store.flow()!.refs.pieceId]);
    expect(get('transcribe')).toBeNull();
    expect(get('words-counts')).toBeNull();
    expect(store.flow()?.steps.map.result?.['wordsEstimated']).toBe(false);
  });

  it('can be cancelled from the dialog: nothing is heard', async () => {
    const { get, click, fixture, store, animation } = await create();
    const transcribe = vi.spyOn(animation, 'transcribe');
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    await settle(fixture);
    await click('transcribe');
    await click('hear-cancel');
    expect(transcribe).not.toHaveBeenCalled();
    expect((get('hear-dialog') as HTMLDialogElement).open).toBe(false);
  });

  it('does not send how to hear the words when the piece is made: it is for Hear again', async () => {
    const created = vi.spyOn(InMemoryAnimation.prototype, 'create');
    const { store } = await create({ planSeparate: true });
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    expect(created).toHaveBeenCalled();
    expect(created.mock.calls[0][1]).not.toHaveProperty('separate');
    created.mockRestore();
  });

  it('Continue goes on to the design', async () => {
    const { click, fixture, store } = await create();
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    await settle(fixture);
    await click('continue');
    expect(store.flow()?.current).toBe('design');
    expect(store.flow()?.steps.map.status).toBe('done');
  });

  it('does not stop when its switch is set, and the switch is on the card', async () => {
    const { get, store } = await create({ auto: true });
    await vi.waitFor(() => expect(store.flow()?.current).toBe('design'));
    expect(store.flow()?.steps.map.status).toBe('done');
    expect(get('auto')).toBeNull();
  });

  it('sets the switch from the review', async () => {
    const { get, fixture, store } = await create();
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('waiting'));
    await settle(fixture);
    (get('auto') as HTMLInputElement).click();
    expect(store.flow()?.autoContinue.map).toBe(true);
  });

  it('fails with the reason when the song is not in the library, and Retry tries again', async () => {
    const { get, store, click } = await create({ libraryKey: 'nope/track-1/0' });
    await vi.waitFor(() => expect(store.flow()?.steps.map.status).toBe('failed'));
    expect(store.flow()?.steps.map.reason).toContain('nope/track-1/0');
    await click('retry');
    expect(get('failed')).not.toBeNull();
  });

  it('fails when the flow has no song of the library', async () => {
    const { store } = await create({ libraryKey: null });
    expect(store.flow()?.steps.map).toMatchObject({ status: 'failed' });
  });

  it('speaks Spanish when the host does', async () => {
    const { get } = await create({ lang: 'es' });
    expect(get('sent')!.textContent).toContain('Enviado al servidor');
  });
});
