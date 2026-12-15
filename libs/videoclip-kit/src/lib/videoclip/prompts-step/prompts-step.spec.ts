import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideLabForms } from '@lab/forms-kit';
import { firstValueFrom, map, throwError } from 'rxjs';
import { vi } from 'vitest';

import { InMemoryVideoclip } from '../../port/in-memory.adapter';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { provideVideoclip } from '../../provide-videoclip';
import { VideoclipPage } from '../videoclip.page';
import { VideoclipStore } from '../videoclip.store';
import { toPromptsEdit } from './prompts-step';

const SONG = { project: 'lluvia', track: 't', variant: 0 };
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[];
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

async function open(approved: boolean, tweak: (port: InMemoryVideoclip) => void = () => undefined) {
  const port = new InMemoryVideoclip();
  await firstValueFrom(port.chop(SONG, {}));
  await firstValueFrom(port.writeTreatment(SONG, '', {}));
  if (approved) await firstValueFrom(port.saveTreatment(SONG, { logline: 'l', look: { palette: 'p' }, arc: 'a', cast: [{ name: 'Evan', description: 'd', singer: true }], approved: true }));
  tweak(port);
  TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: 'en', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: '0' })) fixture.componentRef.setInput(k, v);
  await settle(fixture);
  const store = fixture.debugElement.injector.get(VideoclipStore);
  store.go('prompts');
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, store, port };
}

describe('toPromptsEdit', () => {
  it('trims the texts and keeps the singer mark', () => {
    expect(toPromptsEdit({ imagePrompt: ' a ', videoPrompt: ' b ', camera: ' c ', continuityNote: ' d ', singerOnCamera: true })).toEqual({ imagePrompt: 'a', videoPrompt: 'b', camera: 'c', continuityNote: 'd', singerOnCamera: true });
    expect(toPromptsEdit({}).singerOnCamera).toBe(false);
  });
});

describe('PromptsStep', () => {
  it('waits for the treatment to be approved', async () => {
    const { el } = await open(false);
    expect(q(el, 'prompts-needs-approved')).toBeTruthy();
    expect((q(el, 'prompts-write') as HTMLButtonElement).disabled).toBe(true);
  });

  it('writes the prompts of every piece and shows each with who wrote it', async () => {
    const { el, fixture, store } = await open(true);
    expect(q(el, 'prompts-none')).toBeTruthy();
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    expect(all(el, 'prompts-piece')).toHaveLength(store.chop()?.pieces.length ?? -1);
    expect(all(el, 'prompts-by')[0].textContent).toContain('Written by director');
    expect(q(el, 'step-prompts')?.dataset['state']).toBe('done');
  });

  it('opens on the piece it was sent to, once: the launch summary goes to the first piece that needs a look', async () => {
    const scroll = vi.fn();
    (Element.prototype as unknown as { scrollIntoView: unknown }).scrollIntoView = scroll;
    const { el, fixture, store } = await open(true);
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    store.go('chop');
    await settle(fixture);
    store.goToPiece('prompts', 2);
    await settle(fixture);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect((scroll.mock.contexts[0] as HTMLElement).dataset['piece']).toBe('2');
    expect(store.focusPiece()).toBeNull();
  });

  it('edits the prompts of one piece, and the others are not touched', async () => {
    const { el, fixture } = await open(true);
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    const others = all(el, 'prompts-image').map((e) => e.textContent);
    all(el, 'prompts-edit')[1].click();
    await settle(fixture);
    const area = el.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'A brand new picture';
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    q(el, 'prompts-save')?.click();
    await settle(fixture);
    const now = all(el, 'prompts-image').map((e) => e.textContent);
    expect(now[1]).toContain('A brand new picture');
    expect(now[0]).toBe(others[0]);
    expect(all(el, 'prompts-by')[1].textContent).toContain('user');
  });

  it('asks for one piece again with an instruction', async () => {
    const { el, fixture } = await open(true);
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    all(el, 'prompts-rewrite')[0].click();
    await settle(fixture);
    const area = el.querySelector('textarea') as HTMLTextAreaElement;
    area.value = 'darker';
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
    q(el, 'prompts-rewrite-send')?.click();
    await settle(fixture);
    expect(all(el, 'prompts-image')[0].textContent).toContain('darker');
  });

  it('says the piece kept what it had when the model could not write it again', async () => {
    const { el, fixture, port } = await open(true);
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    port.rewritePrompts = () => throwError(() => new VideoclipFailed('unavailable', 502, 'the model could not write the piece'));
    all(el, 'prompts-rewrite')[0].click();
    await settle(fixture);
    q(el, 'prompts-rewrite-send')?.click();
    await settle(fixture);
    expect(q(el, 'videoclip-failure')?.textContent).toContain('the model could not write the piece');
    expect(q(el, 'prompts-kept')?.textContent).toContain('keeps what it had');
  });

  it('marks the pieces the fallback wrote and shows the suggestion as it came', async () => {
    const { el, fixture } = await open(true, (p) => {
      const write = p.writePrompts.bind(p);
      p.writePrompts = (...a) =>
        write(...a).pipe(map((d) => ({ ...d, prompts: d.prompts.map((x, i) => (i === 1 ? { ...x, by: 'fallback', note: 'the model did not answer' } : x)), fallback: 1, review: 2, suggestion: 'Route the assistant task to a larger model.' })));
    });
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    expect(q(el, 'prompts-fallback')?.textContent).toContain('1 piece was written by the fallback');
    expect(q(el, 'prompts-review')?.textContent).toContain('2 pieces have faults');
    expect(q(el, 'prompts-suggestion')?.textContent).toContain('larger model');
    expect(all(el, 'prompts-by')[1].textContent).toContain('fallback');
  });

  it('writes with what the person chooses in two combos (the provider, then its models with their size and cost), from the start, and holds back the one that sends the words away without leave', async () => {
    const sent: { provider?: string; model?: string }[] = [];
    const { el, fixture } = await open(true, (p) => {
      const write = p.writePrompts.bind(p);
      p.writePrompts = (song, only, writer) => {
        sent.push(writer);
        return write(song, only, writer);
      };
    });
    const provider = q(el, 'prompts-writer-provider') as HTMLSelectElement;
    const model = () => q(el, 'prompts-writer-model') as HTMLSelectElement;
    // Before any write the combos already list what the server has.
    expect([...provider.options].map((o) => o.value)).toEqual(['', 'ollama', 'openai-compat']);
    expect([...provider.options].map((o) => o.textContent?.trim())).toContain('Ollama');
    expect(model().disabled).toBe(true);
    provider.value = 'ollama';
    provider.dispatchEvent(new Event('change'));
    await settle(fixture);
    // The second combo shows the models of that provider, not its name again: model, size and what writing with it costs.
    expect([...model().options].map((o) => o.value)).toEqual(['qwen3:8b', 'qwen3:32b']);
    expect(model().value).toBe('qwen3:8b');
    expect(model().options[0].textContent).toContain('qwen3:8b');
    expect(model().options[0].textContent).toContain('5.2 GB');
    expect(model().options[0].textContent).toContain('used when none is named');
    expect(model().options[1].textContent).toContain('20.0 GB');
    expect(model().options[1].textContent).toContain('may not fit');
    expect(model().options[1].textContent).toContain('20 times slower on the CPU');
    provider.value = 'openai-compat';
    provider.dispatchEvent(new Event('change'));
    await settle(fixture);
    expect(model().options[0].disabled).toBe(true);
    expect(model().options[0].textContent).toContain('needs your leave');
    provider.value = 'ollama';
    provider.dispatchEvent(new Event('change'));
    await settle(fixture);
    model().value = 'qwen3:32b';
    model().dispatchEvent(new Event('change'));
    await settle(fixture);
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    expect(sent.at(-1)).toEqual({ provider: 'ollama', model: 'qwen3:32b' });
    // The writing, the choice and the selection are in one card.
    const card = q(el, 'prompts-writers')!;
    expect(card.contains(q(el, 'prompts-write'))).toBe(true);
    expect(card.contains(q(el, 'prompts-select-bar'))).toBe(true);
    expect(el.querySelectorAll('[data-testid="prompts-writers"]').length).toBe(1);
  });

  it('marks the pieces that need another look, selects them with one button or by ticks, and writes exactly the selected ones', async () => {
    const written: (readonly number[])[] = [];
    const { el, fixture, store } = await open(true, (p) => {
      const write = p.writePrompts.bind(p);
      p.writePrompts = (...a) => write(...a).pipe(map((d) => ({ ...d, review: 2, reviewPieces: [2, 4], prompts: d.prompts.map((x) => (x.n === 2 ? { ...x, review: ['the same camera three times in a row'] } : x)) })));
      const of = p.writePromptsOf.bind(p);
      p.writePromptsOf = (song, pieces, writer) => {
        written.push(pieces);
        return of(song, pieces, writer);
      };
    });
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    expect(all(el, 'prompts-needs-look').length).toBe(2);
    expect(q(el, 'prompts-faults')?.textContent).toContain('the same camera three times in a row');
    expect((q(el, 'prompts-write-selected') as HTMLButtonElement).disabled).toBe(true);
    q(el, 'prompts-select-review')?.click();
    await settle(fixture);
    expect((q(el, 'prompts-write-selected') as HTMLButtonElement).textContent).toContain('(2)');
    // A third piece is ticked by hand: the person can choose one with no faults too.
    (all(el, 'prompts-pick')[0] as HTMLInputElement).click();
    await settle(fixture);
    expect(all(el, 'prompts-piece')[0].classList.contains('piece--selected')).toBe(true);
    expect(all(el, 'prompts-piece')[1].classList.contains('piece--selected')).toBe(true);
    expect((q(el, 'prompts-write-selected') as HTMLButtonElement).textContent).toContain('(3)');
    q(el, 'prompts-write-selected')?.click();
    await settle(fixture);
    expect(written).toEqual([[1, 2, 4]]);
    expect((q(el, 'prompts-write-selected') as HTMLButtonElement).disabled).toBe(true);
    expect(store.busy()).toBeNull();
  });

  it('offers to write only the pieces that have none when some are missing', async () => {
    const { el, fixture, store } = await open(true);
    q(el, 'prompts-write')?.click();
    await settle(fixture);
    expect(q(el, 'prompts-write-missing')).toBeNull();
    store.clip.update((c) => ({ ...c, direction: { ...c.direction, prompts: c.direction.prompts.slice(0, 2) } }));
    await settle(fixture);
    expect(q(el, 'prompts-write-missing')).toBeTruthy();
    q(el, 'prompts-write-missing')?.click();
    await settle(fixture);
    expect(all(el, 'prompts-piece')).toHaveLength(store.chop()?.pieces.length ?? -1);
  });
});
