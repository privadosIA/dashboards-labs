import { TestBed, type ComponentFixture } from '@angular/core/testing';
import '@lab/confirm-ui/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideLabForms } from '@lab/forms-kit';
import { of, throwError } from 'rxjs';

import { MUSIC_MOTION_OPTIONS } from '../../core/options';
import { AnimationFailure, type AnimationPort, type AssistModels, type PieceDetail, type Proposal, type Reference } from '@lab/animation-core';
import { ANIMATION } from '../../animation/tokens';
import { serverDetail } from '../../animation/server.fixture';
import { toDetail } from '../../animation/server-mapping';
import { stubStorage } from '../../../testing/memory-storage';
import { ProposePanel } from './propose-panel';
import { assistTestProviders, chooseAssistant } from '../../../testing/assist';

const detail = (extra: Partial<PieceDetail> = {}): PieceDetail => ({ ...toDetail(serverDetail()), ...extra });
const proposal = (extra: Partial<Proposal> = {}): Proposal => ({ what: 'script', source: 'assistant', replacements: [], piece: detail({ scriptSource: 'assistant' }), ...extra });

const settle = async (fixture: ComponentFixture<unknown>, ms = 0) => {
  fixture.detectChanges();
  await fixture.whenStable();
  if (ms) await new Promise((r) => setTimeout(r, ms));
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
};

const MODELS: AssistModels = { default: 'qwen3:8b', models: [{ name: 'qwen3:8b', sizeBytes: 5_200_000_000, fits: true }, { name: 'gemma4:26b', sizeBytes: 17_000_000_000, fits: false }] };

interface Calls {
  propose?: () => unknown;
  proposeAll?: () => unknown;
  assistModels?: () => unknown;
  /** The features the server lists and the references it has. */
  features?: string[];
  references?: Reference[];
}

async function create(piece: PieceDetail, calls: Calls | (() => unknown) = {}, lang: 'es' | 'en' = 'en') {
  stubStorage();
  const given: Calls = typeof calls === 'function' ? { propose: calls } : calls;
  const call = vi.fn(given.propose ?? (() => of(proposal())));
  const callAll = vi.fn(given.proposeAll ?? (() => of(detail({ proposal: { state: 'waiting', what: 'all', startedAt: 1 } }))));
  const models = vi.fn(given.assistModels ?? (() => of(MODELS)));
  TestBed.configureTestingModule({
    providers: [ ...assistTestProviders(),{ provide: MUSIC_MOTION_OPTIONS, useValue: { lang, client: 'dashboard-full' } }, provideLabForms({ lang }), { provide: ANIMATION, useValue: { propose: call, proposeAll: callAll, assistModels: models, catalog: () => of({ features: given.features ?? [] }), references: () => of(given.references ?? []) } as unknown as AnimationPort }],
  });
  const fixture = TestBed.createComponent(ProposePanel);
  fixture.componentRef.setInput('piece', piece);
  const proposed = vi.fn();
  fixture.componentInstance.proposed.subscribe(proposed);
  await settle(fixture);
  const el = fixture.nativeElement as HTMLElement;
  const write = async (text: string) => {
    const area = el.querySelector('textarea')!;
    area.value = text;
    area.dispatchEvent(new Event('input'));
    await settle(fixture);
  };
  const pick = async (name: string) => {
    chooseAssistant(fixture, { provider: '', model: name });
    await settle(fixture);
  };
  return { fixture, el, call, callAll, models, proposed, write, pick, text: () => el.textContent ?? '' };
}

const button = (el: HTMLElement, testid: string) => el.querySelector<HTMLButtonElement>(`[data-testid="${testid}"]`)!;
const dialogButton = (testid: 'confirm' | 'cancel') => document.querySelector<HTMLButtonElement>(`[data-testid="${testid === 'confirm' ? 'confirm-yes' : 'confirm-no'}"]`)!;

async function ask(fixture: ComponentFixture<unknown>, testid: string, answer: 'confirm' | 'cancel' = 'confirm') {
  button(fixture.nativeElement as HTMLElement, testid).click();
  await settle(fixture);
  const text = document.body.textContent ?? '';
  dialogButton(answer).click();
  await settle(fixture, 300);
  return text;
}

describe('ProposePanel', () => {
  afterEach(() => {
    TestBed.inject(MatDialog).closeAll();
    vi.unstubAllGlobals();
  });

  it('asks before replacing, and does nothing when the person says no', async () => {
    const { fixture, call, proposed } = await create(detail());
    const shown = await ask(fixture, 'propose-script', 'cancel');
    expect(shown).toContain('Replace what is there');
    expect(shown).toContain('replaces the current script');
    expect(call).not.toHaveBeenCalled();
    expect(proposed).not.toHaveBeenCalled();
  });

  it('warns more about a design the person edited', async () => {
    const piece = detail();
    const edited = detail({ design: { ...piece.design, edited: true, source: 'user' } });
    const { fixture } = await create(edited);
    expect(await ask(fixture, 'propose-design', 'cancel')).toContain('You edited this design');
    TestBed.resetTestingModule();
    const plain = await create(detail());
    const shown = await ask(plain.fixture, 'propose-design', 'cancel');
    expect(shown).toContain('replaces the current design');
    expect(shown).not.toContain('You edited');
  });

  it('asks the server for what was chosen and hands over the piece as it is after', async () => {
    const answer = proposal({ what: 'design', source: 'assistant', piece: detail({ title: 'After' }) });
    const { fixture, el, call, proposed } = await create(detail(), { propose: () => of(answer) });
    await ask(fixture, 'propose-design');
    expect(call).toHaveBeenCalledWith('api-mm-1', { what: 'design' });
    expect(proposed).toHaveBeenCalledWith(answer.piece);
    expect(el.querySelector('[data-testid="result"]')!.textContent).toContain('Design proposed.');
    expect(el.querySelector('[data-testid="source"]')!.textContent).toContain('The assistant proposed it.');
  });

  it('says plainly that the fixed rule answered and that it is not an error', async () => {
    const { fixture, el } = await create(detail(), { propose: () => of(proposal({ source: 'fallback' })) });
    await ask(fixture, 'propose-script');
    const source = el.querySelector('[data-testid="source"]')!;
    expect(source.textContent).toContain('fixed rule');
    expect(source.textContent).toContain('not an error');
    expect(el.querySelector('[data-testid="problem"]')).toBeNull();
  });

  it('lists each piece with the part it had and the one that took its place', async () => {
    const replacements = [{ piece: 'p1', from: 'wire-sphere', to: 'toggle' }, { piece: 'p3', from: 'glitch-text', to: 'counter' }];
    const { fixture, el } = await create(detail(), { propose: () => of(proposal({ replacements })) });
    await ask(fixture, 'propose-script');
    expect([...el.querySelectorAll('[data-testid="replacements"] li')].map((li) => li.textContent)).toEqual(['p1: wire-sphere → toggle', 'p3: glitch-text → counter']);
  });

  it('lists nothing when the level replaced nothing', async () => {
    const { fixture, el } = await create(detail());
    await ask(fixture, 'propose-script');
    expect(el.querySelector('[data-testid="replacements"]')).toBeNull();
  });

  it('shows the server\'s reason when it cannot propose, and hands over nothing', async () => {
    const { fixture, el, proposed } = await create(detail(), { propose: () => throwError(() => new AnimationFailure('busy', 'piece "api-mm-1" is being drawn: wait for it to end')) });
    await ask(fixture, 'propose-script');
    expect(el.querySelector('[data-testid="problem"]')!.textContent).toContain('The piece is being drawn: piece "api-mm-1" is being drawn');
    expect(proposed).not.toHaveBeenCalled();
    expect(el.querySelector('[data-testid="result"]')).toBeNull();
  });

  it('is locked while the piece is being drawn', async () => {
    const { el, call } = await create(detail({ state: 'running', progress: 10 }));
    expect(button(el, 'propose-design').disabled).toBe(true);
    expect(button(el, 'propose-script').disabled).toBe(true);
    button(el, 'propose-script').click();
    expect(call).not.toHaveBeenCalled();
  });

  it('speaks Spanish when the language is Spanish', async () => {
    const { text } = await create(detail(), {}, 'es');
    expect(text()).toContain('Proponer diseño');
    expect(text()).toContain('Proponer guion');
  });

  it('has a prompt field with the text the piece keeps, up to 2000 characters, and says how many are written', async () => {
    const { el, write, text } = await create(detail({ prompt: 'a calm night' }));
    expect(el.querySelector('textarea')!.value).toBe('a calm night');
    expect(text()).toContain('12 of 2000 characters');
    await write('x'.repeat(2001));
    expect(text()).toContain('2001 of 2000 characters');
    expect(button(el, 'propose-all').disabled).toBe(true);
    expect(button(el, 'propose-design').disabled).toBe(true);
  });

  it('sends the text only when it is not the one the piece keeps, and the model when one is chosen', async () => {
    const { fixture, call, write, pick } = await create(detail({ prompt: 'a calm night' }));
    await ask(fixture, 'propose-design');
    expect(call).toHaveBeenLastCalledWith('api-mm-1', { what: 'design' });
    await write('a loud day');
    await pick('gemma4:26b');
    await ask(fixture, 'propose-script');
    expect(call).toHaveBeenLastCalledWith('api-mm-1', { what: 'script', prompt: 'a loud day', model: 'gemma4:26b' });
  });

  it('has the assistant field with Add provider, and sends an external provider with its model; it stays when the models cannot be read', async () => {
    const { fixture, el, call } = await create(detail());
    expect(el.querySelector('[data-testid="assistant-field"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="add-provider-open"]')).not.toBeNull();
    chooseAssistant(fixture, { provider: 'router', model: 'gpt-x' });
    await settle(fixture);
    await ask(fixture, 'propose-design');
    expect(call).toHaveBeenLastCalledWith('api-mm-1', { what: 'design', provider: 'router', model: 'gpt-x' });
    TestBed.resetTestingModule();
    const none = await create(detail(), { assistModels: () => throwError(() => new AnimationFailure('unavailable', 'no assistant')) });
    expect(none.el.querySelector('[data-testid="assistant-field"]')).not.toBeNull();
    expect(button(none.el, 'propose-design').disabled).toBe(false);
  });

  it('asks for design and script together in the background, warns that both are replaced, and hands over the piece with its proposal', async () => {
    const started = detail({ proposal: { state: 'waiting', what: 'all', startedAt: 1 } });
    const { fixture, callAll, call, proposed, write } = await create(detail(), { proposeAll: () => of(started) });
    await write('a calm night');
    const shown = await ask(fixture, 'propose-all');
    expect(shown).toContain('replaces the current design and script');
    expect(callAll).toHaveBeenCalledWith('api-mm-1', { prompt: 'a calm night' });
    expect(call).not.toHaveBeenCalled();
    expect(proposed).toHaveBeenCalledWith(started);
  });

  it('shows the model and why the fixed rule wrote a single design or script', async () => {
    const { fixture, el } = await create(detail(), { propose: () => of(proposal({ source: 'fallback', model: 'qwen3:8b', fallbackReason: 'a run holds the memory. The fixed rule does not read the prompt.' })) });
    await ask(fixture, 'propose-script');
    expect(el.querySelector('[data-testid="model-used"]')!.textContent).toContain('qwen3:8b');
    expect(el.querySelector('[data-testid="reason"]')!.textContent).toContain('Why not the assistant: a run holds the memory. The fixed rule does not read the prompt.');
  });

  it('shows the server\'s reason when asking for both is refused', async () => {
    const { fixture, el, proposed } = await create(detail(), { proposeAll: () => throwError(() => new AnimationFailure('busy', 'piece "api-mm-1" has a proposal being written')) });
    await ask(fixture, 'propose-all');
    expect(el.querySelector('[data-testid="problem"]')!.textContent).toContain('has a proposal being written');
    expect(proposed).not.toHaveBeenCalled();
  });

  it('is off, with a note, while a proposal is waiting or writing', async () => {
    for (const state of ['waiting', 'writing'] as const) {
      TestBed.resetTestingModule();
      const { el, call, callAll } = await create(detail({ proposal: { state, what: 'all', startedAt: 1 } }));
      for (const id of ['propose-design', 'propose-script', 'propose-all']) expect(button(el, id).disabled).toBe(true);
      expect((el.querySelector('[data-testid="assistant-field"]') as HTMLFieldSetElement).disabled).toBe(true);
      expect(el.querySelector('[data-testid="proposing-note"]')!.textContent).toContain('A proposal is being written');
      button(el, 'propose-all').click();
      expect(call).not.toHaveBeenCalled();
      expect(callAll).not.toHaveBeenCalled();
    }
  });

  it('is on again when the proposal is done or failed', async () => {
    for (const state of ['done', 'failed'] as const) {
      TestBed.resetTestingModule();
      const { el } = await create(detail({ proposal: { state, what: 'all', startedAt: 1 } }));
      expect(button(el, 'propose-all').disabled).toBe(false);
      expect(el.querySelector('[data-testid="proposing-note"]')).toBeNull();
    }
  });

  it('says it in Spanish: the three buttons and the model', async () => {
    const { text } = await create(detail(), {}, 'es');
    expect(text()).toContain('Proponer diseño y guion');
    expect(text()).toContain('Modelo del asistente');
    expect(text()).toContain('0 de 2000 caracteres');
  });

  describe('following a reference', () => {
    const ref = (id: string, title: string, state: Reference['state'] = 'ready'): Reference => ({ id, title, notes: '', tags: [], state, createdAt: 1 });
    const REFS = [ref('ref-1', 'Neon type'), ref('ref-2', 'Soft pop'), ref('ref-3', 'Still reading', 'analysing')];
    const select = (el: HTMLElement) => el.querySelector<HTMLSelectElement>('[data-testid="reference-select"]')!;
    const choose = async (fixture: ComponentFixture<unknown>, value: string) => {
      const el = select(fixture.nativeElement as HTMLElement);
      el.value = value;
      el.dispatchEvent(new Event('change'));
      await settle(fixture);
    };

    it('shows a select of the ready references with None next to the prompt when the server breaks references down', async () => {
      const { el } = await create(detail(), { features: ['reference-breakdown'], references: REFS });
      const options = Array.from(select(el).options).map((o) => [o.value, o.textContent!.trim()]);
      expect(options).toEqual([['', 'None'], ['ref-1', 'Neon type'], ['ref-2', 'Soft pop']]);
      expect(el.querySelector('[data-testid="reference-field"]')!.textContent).toContain('Follow a reference');
    });

    it('is absent on an older server', async () => {
      const { el } = await create(detail(), { features: ['animate'], references: REFS });
      expect(el.querySelector('[data-testid="reference-field"]')).toBeNull();
    });

    it('is in Spanish with the page in Spanish', async () => {
      const { el } = await create(detail(), { features: ['reference-breakdown'], references: REFS }, 'es');
      expect(el.querySelector('[data-testid="reference-field"]')!.textContent).toContain('Seguir una referencia');
      expect(select(el).options[0].textContent!.trim()).toBe('Ninguna');
    });

    it('sends the chosen reference with the proposal', async () => {
      const { fixture, call } = await create(detail(), { features: ['reference-breakdown'], references: REFS });
      await choose(fixture, 'ref-2');
      await ask(fixture, 'propose-script');
      expect(call).toHaveBeenCalledWith('api-mm-1', { what: 'script', referenceId: 'ref-2' });
    });

    it('sends the chosen reference with a proposal for both', async () => {
      const { fixture, callAll } = await create(detail(), { features: ['reference-breakdown'], references: REFS });
      await choose(fixture, 'ref-1');
      await ask(fixture, 'propose-all');
      expect(callAll).toHaveBeenCalledWith('api-mm-1', { referenceId: 'ref-1' });
    });

    it('has the reference of the piece chosen, sends nothing about it while it is left, and None sends an empty text that clears it', async () => {
      const { fixture, el, call } = await create(detail({ referenceId: 'ref-1' }), { features: ['reference-breakdown'], references: REFS });
      expect(select(el).value).toBe('ref-1');
      await ask(fixture, 'propose-design');
      expect(call).toHaveBeenLastCalledWith('api-mm-1', { what: 'design' });
      await choose(fixture, '');
      await ask(fixture, 'propose-design');
      expect(call).toHaveBeenLastCalledWith('api-mm-1', { what: 'design', referenceId: '' });
    });

    it('keeps a reference that is no longer among the ready ones chosen, with its id', async () => {
      const { el } = await create(detail({ referenceId: 'gone' }), { features: ['reference-breakdown'], references: REFS });
      expect(select(el).value).toBe('gone');
      expect(Array.from(select(el).options).map((o) => o.value)).toEqual(['', 'gone', 'ref-1', 'ref-2']);
    });

    it('sends nothing about a reference on an older server, even for a piece that has one', async () => {
      const { fixture, call } = await create(detail({ referenceId: 'ref-1' }), { features: [] });
      await ask(fixture, 'propose-design');
      expect(call).toHaveBeenCalledWith('api-mm-1', { what: 'design' });
    });
  });

  it('names the pieces of a fallback script in the result when the server says them, and nothing when it does not', async () => {
    const withPieces = proposal({ what: 'script', source: 'fallback', fallbackReason: 'a run holds the memory', fallbackPieces: ['p1', 'p4'], piece: detail() });
    const first = await create(detail(), { propose: () => of(withPieces) });
    await ask(first.fixture, 'propose-script');
    expect(first.el.querySelector('[data-testid="fallback-pieces"]')!.textContent).toContain('p1, p4');
    TestBed.resetTestingModule();
    const plain = await create(detail(), { propose: () => of(proposal({ what: 'script', source: 'fallback', fallbackReason: 'a run holds the memory', piece: detail() })) });
    await ask(plain.fixture, 'propose-script');
    expect(plain.el.querySelector('[data-testid="result"]')).not.toBeNull();
    expect(plain.el.querySelector('[data-testid="fallback-pieces"]')).toBeNull();
  });
});
