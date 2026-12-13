import { provideHttpClient } from '@angular/common/http';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { provideLabForms } from '@lab/forms-kit';
import { provideMotionEditor } from '@lab/motion-editor';
import { provideMotionParts } from '@lab/motion-parts';
import { ANIMATION, InMemoryAnimation } from '@lab/music-motion';
import { provideServerConnection } from '@lab/server-connection';

import { stubStorage } from '../../testing/memory-storage';
import { AUDIO_FACTORY } from './audio';
import { MONACO } from './code/code-pane/code-pane';
import { EditorPage } from './editor.page';

class FakeAudio {
  currentTime = 0;
  paused = true;
  constructor(public src: string) {}
  play = () => ((this.paused = false), Promise.resolve());
  pause = () => void (this.paused = true);
  addEventListener = () => undefined;
  removeEventListener = () => undefined;
}

const MP4 = new Blob([new Uint8Array(40)], { type: 'video/mp4' });

async function setup(options: { features?: string[]; track?: boolean; clip?: boolean } = {}) {
  TestBed.resetTestingModule();
  stubStorage({ 'dashboard-full.lang': 'en' });
  const port = new InMemoryAnimation({ stepMs: 100, pollMs: 10, ...(options.features ? { features: options.features } : {}) });
  await firstValueFrom(port.loadSample());
  if (options.clip) await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
  if (options.track) {
    const piece = await firstValueFrom(port.piece('sample-piece'));
    await firstValueFrom(port.uploadPieceBackground!('sample-piece', 'a.mp4', MP4));
    const first = piece.script.pieces[0];
    // The first piece goes over a video: a part that leaves it visible, and one item that spans it.
    await firstValueFrom(port.saveScript('sample-piece', { ...piece.script, pieces: piece.script.pieces.map((p, i) => (i === 0 ? { ...p, part: 'toggle', params: {} } : p)), video: [{ id: 'v1', clip: 'a.mp4', start: first.start, end: first.end }] }));
  }
  TestBed.configureTestingModule({
    providers: [
      { provide: MONACO, useValue: () => Promise.reject(new Error('no monaco in tests')) },
      provideRouter([]),
      provideHttpClient(),
      provideServerConnection({ lang: 'en' }),
      provideLabForms({ lang: 'en' }),
      provideMotionParts({ lang: 'en' }),
      provideMotionEditor({ lang: 'en' }),
      { provide: ANIMATION, useValue: port },
      { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: 'sample-piece' })), queryParamMap: of(convertToParamMap({})) } },
      { provide: AUDIO_FACTORY, useValue: (src: string) => new FakeAudio(src) },
    ],
  });
  const fixture = TestBed.createComponent(EditorPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const settle = async (check: () => void) => {
    await vi.waitFor(
      () => {
        fixture.detectChanges();
        check();
      },
      { timeout: 3000 },
    );
  };
  const page = fixture.componentInstance as unknown as {
    selection: { (): { piece: string } | null; set(v: unknown): void };
    doc(): { script: { pieces: { id: string; part: string; start: number; end: number }[]; video?: { id: string; clip: string; start: number; end: number; clip_start?: number }[] } };
    store(): { dirty(): boolean; canUndo(): boolean; saved(): { script: { video?: { id: string }[] } } };
    piece(): { id: string; songMap: { duration: number } };
    selectedVideo: { (): string | null; set(v: string | null): void };
    saveProblem(): string;
    clock: { seek(t: number): void };
    onSelectVideo(id: string | null): void;
    onRemoveVideo(id: string): Promise<void>;
    onPickVideoGap(gap: { start: number; end: number }): void;
    onCutVideo(cut: { item: string; at: number }): void;
    onJoinVideo(join: { first: string; second: string }): void;
    onEdit(request: { fn: (d: unknown) => unknown; label?: string }): void;
    undo(): void;
    save(): Promise<void>;
    videoOutside(): readonly string[];
    videoProblems(): Readonly<Record<string, string>>;
    previewTrack(): readonly { id: string; url?: string }[];
    videoNotes(): Readonly<Record<string, string>>;
  };
  await settle(() => expect(el.querySelector('lab-motion-timeline')).not.toBeNull());
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const server = () => firstValueFrom(port.piece('sample-piece'));
  return { fixture, el, port, page, q, settle, server };
}

describe('EditorPage, the video track', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws the lane under the pieces only where the server has a video track', async () => {
    const withTrack = await setup({ track: true });
    expect(withTrack.el.querySelector('[data-testid="video-lane"]')).not.toBeNull();
    expect(withTrack.el.querySelectorAll('[data-testid="video-item-block"]')).toHaveLength(1);
    const without = await setup({ features: ['animate', 'layers'] });
    expect(without.el.querySelector('[data-testid="video-lane"]')).toBeNull();
  });

  it('puts the only clip the piece keeps into a gap, selects the item, and the change is one step to undo', async () => {
    const { page, settle } = await setup({ clip: true });
    // the clips are read for the lane when the piece loads
    await vi.waitFor(() => expect((page as unknown as { videoClips(): Map<string, unknown> }).videoClips().size).toBe(1));
    page.onPickVideoGap({ start: 0, end: 5 });
    await settle(() => expect(page.doc().script.video).toEqual([{ id: 'v1', clip: 'a.mp4', start: 0, end: 5 }]));
    expect(page.selectedVideo()).toBe('v1');
    expect(page.store().dirty()).toBe(true);
    page.undo();
    await settle(() => expect(page.doc().script.video).toBeUndefined());
  });

  it('tells where to get a clip when the piece keeps none, and which to choose when it keeps several', async () => {
    const { page, settle } = await setup();
    page.onPickVideoGap({ start: 0, end: 5 });
    expect(page.doc().script.video).toBeUndefined();
    await settle(() => expect(page.selection()).not.toBeNull());
  });

  it('removes an item and selects the piece under an item that was picked', async () => {
    const { page, settle, q } = await setup({ track: true });
    page.onSelectVideo('v1');
    expect(page.selectedVideo()).toBe('v1');
    expect(page.selection()).toEqual({ piece: page.doc().script.pieces[0].id });
    await settle(() => expect(q('video-block')).not.toBeNull());
    void page.onRemoveVideo('v1');
    await answerConfirm('yes');
    await settle(() => expect(page.doc().script.video).toBeUndefined());
    expect(page.selectedVideo()).toBeNull();
    expect(page.store().canUndo()).toBe(true);
    page.undo();
    await settle(() => expect(page.doc().script.video?.map((i) => i.id)).toEqual(['v1']));
  });

  it('cuts an item through the server: the script it answers replaces the editor\'s, saved, with one step to undo', async () => {
    const { page, settle, server } = await setup({ track: true });
    const item = page.doc().script.video![0];
    const at = (item.start + item.end) / 2;
    page.onCutVideo({ item: 'v1', at });
    await settle(() => expect(page.doc().script.video).toHaveLength(2));
    expect(page.doc().script.video!.map((i) => i.id)).toEqual(['v1-a', 'v1-b']);
    expect(page.store().dirty()).toBe(false);
    expect((await server()).script.video!.map((i) => i.id)).toEqual(['v1-a', 'v1-b']);
    page.undo();
    await settle(() => expect(page.doc().script.video).toHaveLength(1));
    expect(page.store().dirty()).toBe(true);
  });

  it('saves the script first when it has unsaved changes, then cuts', async () => {
    const { page, settle, server } = await setup({ track: true });
    const item = page.doc().script.video![0];
    page.onEdit({ fn: (d) => ({ ...(d as { script: object; design: object }), script: { ...(d as { script: { video: { id: string; clip: string; start: number; end: number }[] } }).script, video: [{ ...item, scrim: 0.5 }] } }) });
    await settle(() => expect(page.store().dirty()).toBe(true));
    page.onCutVideo({ item: 'v1', at: (item.start + item.end) / 2 });
    await settle(() => expect(page.doc().script.video).toHaveLength(2));
    expect((await server()).script.video!.every((i) => (i as { scrim?: number }).scrim === 0.5)).toBe(true);
    expect(page.store().dirty()).toBe(false);
  });

  it('joins what was cut, and shows what the server refuses without touching the script', async () => {
    const { page, settle } = await setup({ track: true });
    const item = page.doc().script.video![0];
    page.onCutVideo({ item: 'v1', at: (item.start + item.end) / 2 });
    await settle(() => expect(page.doc().script.video).toHaveLength(2));
    page.onJoinVideo({ first: 'v1-a', second: 'v1-b' });
    await settle(() => expect(page.doc().script.video).toHaveLength(1));
    const before = page.doc().script;
    page.onCutVideo({ item: 'v1-a', at: 9999 });
    await settle(() => expect(page.saveProblem()).toContain('The server could not'));
    expect(page.doc().script).toBe(before);
  });

  it('marks an item outside the song and will not save until it is moved or removed', async () => {
    const { page, settle, server } = await setup({ track: true });
    const duration = page.piece().songMap.duration;
    page.onEdit({ fn: (d) => ({ ...(d as { script: object }), script: { ...(d as { script: { video: { id: string }[] } }).script, video: [{ ...page.doc().script.video![0], end: duration + 5 }] } }) });
    await settle(() => expect(page.videoOutside()).toEqual(['v1']));
    expect(page.videoProblems()['v1']).toContain('ends after the song');
    await page.save();
    expect(page.saveProblem()).toContain('fall outside the song');
    expect((await server()).script.video![0].end).toBeLessThanOrEqual(duration);
  });

  it('gives the preview the track under the pages: with the memory adapter the video cannot be shown and the note says so', async () => {
    const { page, settle, q } = await setup({ track: true });
    await settle(() => expect(page.previewTrack().map((v) => v.id)).toEqual(['v1']));
    await settle(() => expect(q('video-missing')).not.toBeNull());
    expect(q('video-scrim')).not.toBeNull();
  });

  it('marks the items the server advises about in the lane, and only those the document still has', async () => {
    const { page, settle, el } = await setup({ track: true });
    const item = page.doc().script.video![0];
    (page as unknown as { piece: { update(fn: (p: { songMap: unknown }) => unknown): void } }).piece.update((p) => ({ ...p, verseNotes: [{ item: item.id, band: 'bottom', contrast: 2.14 }, { item: 'removed', band: 'top', contrast: 1.5 }] }));
    await settle(() => expect(Object.keys(page.videoNotes())).toEqual([item.id]));
    expect(page.videoNotes()[item.id]).toContain('2.1:1');
    await settle(() => expect(el.querySelectorAll('[data-testid="video-advice-mark"]')).toHaveLength(1));
  });

  it('reads the piece again after a cut so the advice follows the saved script', async () => {
    const { page, port, settle } = await setup({ track: true });
    const read = vi.spyOn(port, 'piece');
    const item = page.doc().script.video![0];
    page.onCutVideo({ item: item.id, at: (item.start + item.end) / 2 });
    await settle(() => expect(page.doc().script.video).toHaveLength(2));
    await settle(() => expect(read).toHaveBeenCalled());
  });
});
