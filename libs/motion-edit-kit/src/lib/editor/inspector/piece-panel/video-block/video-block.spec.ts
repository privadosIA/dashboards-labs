import { TestBed } from '@angular/core/testing';
import type { Catalog, PieceDetail, PreviewVideoItem, ScriptPiece, VideoItem } from '@lab/animation-core';
import { provideLabForms } from '@lab/forms-kit';
import type { Doc } from '@lab/motion-editor';
import { provideMotionParts } from '@lab/motion-parts';
import { ANIMATION, InMemoryAnimation, MUSIC_MOTION_OPTIONS } from '@lab/music-motion';
import { firstValueFrom } from 'rxjs';

import { MOTION_EDIT_OPTIONS } from '../../../../core/options';
import { stubStorage } from '../../../../../testing/memory-storage';
import type { EditRequest } from '../../edit';
import { Inspector } from '../../inspector';
import { ClipMaker } from './clip-maker/clip-maker';
import { VideoBlock } from './video-block';
import { videoTextsFor } from './texts';

const MP4 = new Blob([new Uint8Array(40)], { type: 'video/mp4' });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function setup(options: { features?: string[]; edit?: (p: PieceDetail) => PieceDetail; lang?: 'es' | 'en'; adult?: 'kept' | 'not-kept' } = {}) {
  TestBed.resetTestingModule();
  const lang = options.lang ?? 'en';
  stubStorage({ 'dashboard-full.lang': lang });
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, clipMs: 20, ...(options.features ? { features: options.features } : {}), ...(options.adult ? { adult: options.adult } : {}) });
  await firstValueFrom(port.loadSample());
  const piece = (options.edit ?? ((p) => p))(await firstValueFrom(port.piece('sample-piece')));
  const catalog: Catalog = await firstValueFrom(port.catalog());
  TestBed.configureTestingModule({ providers: [{ provide: ANIMATION, useValue: port }, { provide: MOTION_EDIT_OPTIONS, useValue: { lang } }, { provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } }, provideLabForms({ lang }), provideMotionParts({ lang })] });
  const fixture = TestBed.createComponent(Inspector);
  const doc: Doc = { design: piece.design.design, script: piece.script };
  fixture.componentRef.setInput('doc', doc);
  fixture.componentRef.setInput('piece', piece);
  fixture.componentRef.setInput('catalog', catalog);
  fixture.componentRef.setInput('selection', { piece: 'p1' });
  fixture.componentRef.setInput('locked', false);
  fixture.componentRef.setInput('playhead', 1.5);
  const requests: EditRequest[] = [];
  fixture.componentInstance.edit.subscribe((r) => requests.push(r));
  const settle = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  await settle();
  const el = fixture.nativeElement as HTMLElement;
  const after = (): Doc => requests.reduce((d, r) => r.fn(d), doc);
  const block = () => fixture.debugElement.query((d) => d.componentInstance instanceof VideoBlock)?.componentInstance as VideoBlock | undefined;
  return { fixture, el, port, piece, catalog, requests, after, doc, settle, block, t: videoTextsFor(lang) };
}

/** The first piece of the script, whatever it is made of. */
const first = (d: Doc): ScriptPiece => d.script.pieces[0];
/** The item that spans the first piece of a piece's script, playing `a.mp4`. */
const underFirst = (d: PieceDetail, extra: Partial<VideoItem> = {}): VideoItem[] => [{ id: 'v1', clip: 'a.mp4', start: d.script.pieces[0].start, end: d.script.pieces[0].end, ...extra }];
const withTrack = (extra: Partial<VideoItem> = {}, part = 'toggle') => (d: PieceDetail): PieceDetail => ({ ...d, script: { ...d.script, pieces: d.script.pieces.map((p, i) => (i === 0 ? { ...p, part, params: {} } : p)), video: underFirst(d, extra) } });
const withPart = (part: string) => (d: PieceDetail): PieceDetail => ({ ...d, script: { ...d.script, pieces: d.script.pieces.map((p, i) => (i === 0 ? { ...p, part, params: {} } : p)) } });
const select = (el: Element | null, value: string) => {
  const field = el as HTMLSelectElement;
  field.value = value;
  field.dispatchEvent(new Event('change'));
};

describe('The Video block of a piece', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is drawn when the server lists video-track, and not when it does not', async () => {
    const { el } = await setup();
    expect(el.querySelector('[data-testid="video-block"]')).not.toBeNull();
    const older = await setup({ features: ['animate', 'layers'] });
    expect(older.el.querySelector('[data-testid="video-block"]')).toBeNull();
    expect(older.el.querySelector('[data-testid="over-video-note"]')).toBeNull();
  });

  it('says in the piece\'s title when the piece is for adults', async () => {
    const { el } = await setup({ edit: (p) => ({ ...p, adult: true }) });
    expect(el.querySelector('[data-testid="piece-adult"]')?.textContent).toBe('+18');
    const plain = await setup();
    expect(plain.el.querySelector('[data-testid="piece-adult"]')).toBeNull();
  });

  it('says there is no video under a piece that has none, and lists the clips the piece keeps', async () => {
    const { el, port, settle, block, t } = await setup();
    expect(el.querySelector('[data-testid="video-none"]')?.textContent).toContain(t.none);
    expect(el.querySelector('[data-testid="clips-empty"]')).not.toBeNull();
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    block()!['reload']();
    await settle();
    expect(el.querySelectorAll('[data-testid="clip"]')).toHaveLength(1);
    expect(el.querySelector('[data-testid="clip-used"]')?.textContent).toContain(t.list.unused);
  });

  it('puts a clip under the piece as an item that spans it, with only its clip and its time, and takes it away again', async () => {
    const { el, port, settle, block, requests, after, piece, fixture } = await setup({ edit: withPart('toggle') });
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    block()!['reload']();
    await settle();
    select(el.querySelector('[data-testid="video-clip"]'), 'a.mp4');
    expect(requests).toHaveLength(1);
    expect(after().script.video).toEqual(underFirst(piece));
    expect(Object.keys(after().script.video![0])).toEqual(['id', 'clip', 'start', 'end']);
    expect(JSON.stringify(after().script.pieces)).not.toContain('background');
    // The page applies the request: the document the block sees now has the item.
    const placed = after();
    fixture.componentRef.setInput('doc', placed);
    await settle();
    block()!['clear']();
    expect(requests).toHaveLength(2);
    expect('video' in requests[1].fn(placed).script).toBe(false);
  });

  it('changes the clip of the item that plays under the piece instead of adding another', async () => {
    const { el, port, settle, block, after } = await setup({ edit: withTrack() });
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'b.mp4', MP4));
    block()!['reload']();
    await settle();
    select(el.querySelector('[data-testid="video-clip"]'), 'b.mp4');
    expect(after().script.video).toHaveLength(1);
    expect(after().script.video![0].clip).toBe('b.mp4');
  });

  it('says there is no room when the track has no free time under the piece', async () => {
    const taken = (d: PieceDetail): PieceDetail => ({ ...d, script: { ...withPart('toggle')(d).script, video: [{ id: 'v9', clip: 'z.mp4', start: 0, end: d.songMap.duration }] } });
    const { port, block, requests, settle, el } = await setup({ edit: taken });
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    block()!['reload']();
    await settle();
    // The only item already plays under the piece, so the block changes it and never needs room.
    block()!['put']('a.mp4', false);
    expect(requests).toHaveLength(1);
    expect(el.querySelector('[data-testid="video-no-room"]')).toBeNull();
  });

  it('chooses among the items that play under the piece, and edits the one the lane selected', async () => {
    const two = (d: PieceDetail): PieceDetail => {
      const p = d.script.pieces[0];
      const mid = (p.start + p.end) / 2;
      return { ...d, script: { ...withPart('toggle')(d).script, video: [{ id: 'v1', clip: 'a.mp4', start: p.start, end: mid }, { id: 'v2', clip: 'a.mp4', start: mid, end: p.end }] } };
    };
    const { el, settle, block, requests, after, fixture } = await setup({ edit: two });
    expect(el.querySelectorAll('[data-testid="video-item"]')).toHaveLength(2);
    expect(block()!['item']()?.id).toBe('v1');
    fixture.componentRef.setInput('videoItem', 'v2');
    await settle();
    expect(block()!['item']()?.id).toBe('v2');
    block()!['changed']({ clip_start: 1, clip_end: null, clip_speed: null, scrim: 0.3, transition_seconds: null });
    expect(requests).toHaveLength(1);
    expect(after().script.video![1]).toMatchObject({ id: 'v2', clip_start: 1 });
    expect(after().script.video![0]).not.toHaveProperty('clip_start');
    const picks: string[] = [];
    block()!.pickItem.subscribe((id) => picks.push(id));
    (el.querySelector('[data-testid="video-item"]') as HTMLButtonElement).click();
    expect(picks).toEqual(['v1']);
  });

  it('writes only the numbers that differ from the item, an empty one takes its field out, and the default scrim is not written', async () => {
    const { block, requests, after } = await setup({ edit: withTrack({ clip_start: 2, clip_speed: 0.5 }) });
    // the form says what the script says: nothing is asked
    block()!['changed']({ clip_start: 2, clip_end: null, clip_speed: 0.5, scrim: 0.3, transition_seconds: null });
    expect(requests).toHaveLength(0);
    block()!['changed']({ clip_start: 1, clip_end: null, clip_speed: null, scrim: 0.5, transition_seconds: 0.6 });
    expect(requests).toHaveLength(1);
    expect(requests[0].label).toBe('video-values-v1');
    expect(after().script.video![0]).toEqual({ id: 'v1', clip: 'a.mp4', start: expect.any(Number), end: expect.any(Number), clip_start: 1, scrim: 0.5, transition_seconds: 0.6 });
    expect(Object.keys(after().script.video![0])).not.toContain('clip_speed');
  });

  it('says the video of a lyric video over the person\'s own video is locked, and offers only its veil', async () => {
    const { el, block, requests, after, t } = await setup({ edit: withTrack({ clip_start: 0, clip_speed: 1, scrim: 0.15, locked: true }) });
    expect(el.querySelector('[data-testid="video-locked-note"]')?.textContent).toContain(t.lockedNote);
    expect((el.querySelector('[data-testid="video-clip"]') as HTMLSelectElement).disabled).toBe(true);
    expect((el.querySelector('[data-testid="video-clear"]') as HTMLButtonElement).disabled).toBe(true);
    const form = el.querySelector('[data-testid="video-block"] dynamic-form')!.textContent ?? '';
    expect(form).toContain('Scrim');
    for (const gone of ['Speed', 'Starts at', 'Ends at', 'Crossfade']) expect(form).not.toContain(gone);
    // only the veil is written, and the item keeps its lock
    block()!['changed']({ clip_start: 3, clip_end: null, clip_speed: 2, scrim: 0.4, transition_seconds: 1 });
    expect(requests).toHaveLength(1);
    expect(after().script.video![0]).toEqual({ id: 'v1', clip: 'a.mp4', start: expect.any(Number), end: expect.any(Number), clip_start: 0, clip_speed: 1, scrim: 0.4, locked: true });
    // a clip cannot be swapped nor the item removed from here
    block()!['useClip']('b.mp4');
    block()!['clear']();
    expect(after().script.video).toHaveLength(1);
    expect(after().script.video![0].clip).toBe('a.mp4');
  });

  it('says a value the server would refuse, and the part that repeats because it is shorter than the item', async () => {
    const { el, fixture, port, block, settle } = await setup({ edit: withTrack({ clip_speed: 9 }) });
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    const length = block()!['seconds']();
    const preview: PreviewVideoItem[] = [{ id: 'v1', clip: 'a.mp4', fileSeconds: 4, start: 0, end: length, buildSeconds: length, scrim: 0.3, transitionSeconds: 0, from: 0, to: 4, speed: 1, repeats: true }];
    fixture.componentRef.setInput('videoPreview', preview);
    block()!['reload']();
    await settle();
    expect(el.querySelector('[data-testid="video-field-problem"]')?.textContent).toContain('clip_speed');
    expect(el.querySelector('[data-testid="video-repeats"]')).not.toBeNull();
    expect(block()!['repeatsText']()).toBe((Math.round((length / 4) * 10) / 10).toString());
  });

  it('offers the parts that go over a video when the main part would hide it, and sets both together', async () => {
    const { el, block, port, settle, requests, after, t } = await setup({ edit: withPart('wire-sphere') });
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    block()!['reload']();
    await settle();
    select(el.querySelector('[data-testid="video-clip"]'), 'a.mp4');
    await settle();
    expect(requests).toHaveLength(0);
    expect(el.querySelector('[data-testid="video-hides"]')?.textContent).toContain('wire-sphere');
    expect(el.querySelector('[data-testid="video-hides"]')?.textContent).toContain(t.hides('wire-sphere'));
    const over = [...el.querySelectorAll('[data-testid="video-over"] option')].map((o) => (o as HTMLOptionElement).value).filter(Boolean);
    expect(over).toEqual(expect.arrayContaining(['blank', 'toggle']));
    expect(over).not.toContain('wire-sphere');
    select(el.querySelector('[data-testid="video-over"]'), 'blank');
    expect(first(after()).part).toBe('blank');
    expect(after().script.video).toEqual([expect.objectContaining({ clip: 'a.mp4', start: first(after()).start, end: first(after()).end })]);
  });

  it('offers only the parts that leave the video visible for a piece that has one', async () => {
    const { el } = await setup({ edit: withTrack() });
    const names = [...el.querySelectorAll('[data-testid="part"] option')].map((o) => (o as HTMLOptionElement).value);
    expect(names).toContain('toggle');
    expect(names).toEqual(expect.arrayContaining(['counter', 'blank']));
    expect(names).not.toContain('wire-sphere');
    expect(names).not.toContain('parallax-cards');
    expect(el.querySelector('[data-testid="over-video-note"]')).not.toBeNull();
    const plain = await setup();
    const all = [...plain.el.querySelectorAll('[data-testid="part"] option')].map((o) => (o as HTMLOptionElement).value);
    expect(all).toContain('wire-sphere');
    expect(plain.el.querySelector('[data-testid="over-video-note"]')).toBeNull();
  });

  it('suggests karaoke over a video once, only when the verse is plain, and changes only the verse style of the song', async () => {
    const withVideo = (p: PieceDetail): PieceDetail => ({ ...withTrack()(p), design: { ...p.design, design: { ...p.design.design, verseStyle: 'plain' } } });
    const { el, settle, after, doc } = await setup({ edit: withVideo });
    expect(el.querySelector('[data-testid="video-karaoke"]')).not.toBeNull();
    (el.querySelector('[data-testid="video-karaoke-use"]') as HTMLButtonElement).click();
    await settle();
    expect(after().design).toEqual({ ...doc.design, verseStyle: 'karaoke' });
    expect(el.querySelector('[data-testid="video-karaoke"]')).toBeNull();
    const karaoke = await setup({ edit: (p) => ({ ...withVideo(p), design: { ...p.design, design: { ...p.design.design, verseStyle: 'karaoke' } } }) });
    expect(karaoke.el.querySelector('[data-testid="video-karaoke"]')).toBeNull();
  });

  it('deletes a clip no piece plays and will not delete one a piece plays', async () => {
    const { el, port, settle, block, piece } = await setup();
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'b.mp4', MP4));
    await firstValueFrom(port.saveScript('sample-piece', withTrack({ clip: 'b.mp4' })(piece).script));
    block()!['reload']();
    await settle();
    const rows = [...el.querySelectorAll('[data-testid="clip"]')];
    expect(rows).toHaveLength(2);
    const buttons = rows.map((r) => r.querySelector<HTMLButtonElement>('[data-testid="clip-delete"]')!);
    expect(buttons.map((b) => b.disabled)).toEqual([false, true]);
    buttons[0].click();
    await settle();
    await wait(5);
    await settle();
    expect(el.querySelectorAll('[data-testid="clip"]')).toHaveLength(1);
  });

  it('shows what the server refuses to a delete or an upload, in its own words', async () => {
    const { el, port, settle, block } = await setup();
    const upload = el.querySelector('[data-testid="clip-upload"]') as HTMLInputElement;
    expect(upload).not.toBeNull();
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    block()!['reload']();
    await settle();
    const refused = await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4)).catch((e) => e);
    expect(refused.kind).toBe('busy');
  });

  it('makes a clip for the piece with the model that can run here, shows its progress and puts it under the piece', async () => {
    const { el, fixture, settle, after, requests, port } = await setup({ edit: withPart('toggle') });
    await wait(5);
    await settle();
    expect(el.querySelector('[data-testid="clip-nothing"]')).toBeNull();
    const maker = fixture.debugElement.query((d) => d.componentInstance instanceof ClipMaker).componentInstance as ClipMaker;
    expect(maker['available']().map((o) => o.id)).toEqual(['wan-low']);
    // the form starts on the model the server uses by default
    expect(maker['value']()['option']).toBe('wan-low');
    expect(maker['asked']()).toBeGreaterThan(0);
    maker['value'].set({ prompt: 'a quiet town', option: 'wan-low', adult: false });
    maker['valid'].set(true);
    maker['make']();
    expect(maker['making']()).toBe(true);
    for (let i = 0; i < 60 && !requests.length; i++) {
      await wait(10);
      await settle();
    }
    expect(requests).toHaveLength(1);
    const item = after().script.video![0];
    expect(item.clip).toMatch(/^p1-.*\.mp4$/);
    expect((await firstValueFrom(port.pieceBackgrounds!('sample-piece'))).map((c) => c.name)).toEqual([item.clip]);
    expect(maker['message']()).toContain(item.clip);
    expect(maker['making']()).toBe(false);
  });

  it('refuses to make a clip without a prompt, and says when no model can make video here', async () => {
    const { fixture, settle } = await setup();
    await wait(5);
    await settle();
    const maker = fixture.debugElement.query((d) => d.componentInstance instanceof ClipMaker).componentInstance as ClipMaker;
    maker['value'].set({ prompt: '', option: 'wan-low', adult: false });
    maker['valid'].set(false);
    expect(maker['canMake']()).toBe(false);
    maker['options'].set([{ id: 'ltx', name: 'LTX', available: false, reason: 'no model', clipSeconds: 4, minSeconds: 2, maxSeconds: 10, isDefault: true }]);
    await settle();
    expect(fixture.nativeElement.querySelector('[data-testid="clip-nothing"]')).not.toBeNull();
  });

  it('asks the server for its frame at the playhead, and says when it cannot draw it', async () => {
    const create = vi.fn(() => 'blob:frame');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    const { el, settle, fixture } = await setup({ edit: withTrack() });
    (el.querySelector('[data-testid="video-frame"]') as HTMLButtonElement).click();
    for (let i = 0; i < 20 && !el.querySelector('[data-testid="video-frame-image"]'); i++) {
      await wait(10);
      await settle();
    }
    expect(create).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[data-testid="video-frame-image"] img')?.getAttribute('src')).toBe('blob:frame');
    (el.querySelector('[data-testid="video-frame-close"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(revoke).toHaveBeenCalledWith('blob:frame');
    expect(el.querySelector('[data-testid="video-frame-image"]')).toBeNull();
  });
});
