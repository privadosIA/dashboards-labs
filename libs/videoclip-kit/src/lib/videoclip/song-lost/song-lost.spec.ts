import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { of } from 'rxjs';

import { InMemoryVideoclip } from '../../port/in-memory.adapter';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { provideVideoclip } from '../../provide-videoclip';
import { VideoclipPage } from '../videoclip.page';
import { VideoclipStore } from '../videoclip.store';

const SONG = { project: 'lluvia', track: 'lluvia-1', variant: 0 };
const WORDS = 'the piece no longer has its song (song.mp3): lluvia/lluvia-1';
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;

async function settle(fixture: ComponentFixture<unknown>): Promise<void> {
  for (let i = 0; i < 3; i++) {
    fixture.detectChanges();
    await fixture.whenStable();
    await new Promise((r) => setTimeout(r, 0));
  }
  fixture.detectChanges();
}

async function open() {
  const port = new InMemoryVideoclip();
  TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: 'en', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: String(SONG.variant) })) fixture.componentRef.setInput(k, v);
  await settle(fixture);
  const store = fixture.debugElement.injector.get(VideoclipStore);
  return { fixture, el: fixture.nativeElement as HTMLElement, store, port };
}

describe('a piece that lost its song', () => {
  it('shows the sentence of the server as it came, with both ways out', async () => {
    const { fixture, el, store } = await open();
    store.failure.set(new VideoclipFailed('songLost', 409, WORDS, 'old'));
    await settle(fixture);
    expect(q(el, 'videoclip-failure')?.querySelector('.failure__words')?.textContent?.trim()).toBe(WORDS);
    expect(q(el, 'lost-delete')?.textContent).toContain('Delete the piece');
    expect(q(el, 'lost-make')?.textContent).toContain('Make a new one from the song');
  });

  it('shows neither button for a plain 409 of a busy project', async () => {
    const { fixture, el, store } = await open();
    store.failure.set(new VideoclipFailed('busy', 409, 'the project is busy'));
    await settle(fixture);
    expect(q(el, 'videoclip-failure')).toBeTruthy();
    expect(q(el, 'song-lost')).toBeNull();
  });

  it('deletes the piece only after asking, and says it was deleted', async () => {
    const { fixture, el, store, port } = await open();
    const deleted: string[] = [];
    port.deleteVideoclip = (id) => {
      deleted.push(id);
      return of(undefined);
    };
    store.wordsPiece.set('old');
    store.failure.set(new VideoclipFailed('songLost', 409, WORDS, 'old'));
    await settle(fixture);
    q(el, 'lost-delete')!.click();
    await answerConfirm('no');
    expect(deleted).toEqual([]);
    expect(q(el, 'song-lost')).toBeTruthy();
    q(el, 'lost-delete')!.click();
    await answerConfirm('yes');
    await settle(fixture);
    expect(deleted).toEqual(['old']);
    expect(store.wordsPiece()).toBeNull();
    expect(q(el, 'song-lost')).toBeNull();
    expect(q(el, 'song-lost-note')?.textContent).toContain('The piece was deleted.');
  });

  it('makes a new piece from the song, keeps the old one, and hears the words from the new one next', async () => {
    const { fixture, el, store, port } = await open();
    const deleted: string[] = [];
    const real = port.deleteVideoclip.bind(port);
    port.deleteVideoclip = (id) => {
      deleted.push(id);
      return real(id);
    };
    store.wordsPiece.set('old');
    store.failure.set(new VideoclipFailed('songLost', 409, WORDS, 'old'));
    await settle(fixture);
    q(el, 'lost-make')!.click();
    await settle(fixture);
    expect(deleted).toEqual([]);
    expect(store.wordsPiece()).not.toBe('old');
    expect(store.wordsPiece()).toMatch(/^piece-/);
    expect(q(el, 'song-lost')).toBeNull();
    expect(q(el, 'song-lost-note')?.textContent).toContain('A new piece was made from the song.');
  });
});
