import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { NEVER, firstValueFrom, map, throwError } from 'rxjs';

import { InMemoryVideoclip } from '../../port/in-memory.adapter';
import type { ChopPiece } from '../../port/model';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { provideVideoclip } from '../../provide-videoclip';
import { VideoclipPage } from '../videoclip.page';
import { VideoclipStore } from '../videoclip.store';
import { DEFAULT_BASE, ProjectStep, choiceOf, choicesOf, completedByServer, setYamlPath, startingRow, unsetYamlPath } from './project-step';

const SONG = { project: 'lluvia', track: 't', variant: 0 };
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[];
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}
/** The dry run answers a moment after the last change. */
async function checked(fixture: ComponentFixture<unknown>) {
  await settle(fixture);
  await wait(300);
  await settle(fixture);
}

async function open(prepare: (port: InMemoryVideoclip) => Promise<void>, tweak: (port: InMemoryVideoclip) => void = () => undefined) {
  const port = new InMemoryVideoclip();
  await prepare(port);
  tweak(port);
  TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: 'en', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: '0' })) fixture.componentRef.setInput(k, v);
  await settle(fixture);
  const store = fixture.debugElement.injector.get(VideoclipStore);
  store.go('project');
  await checked(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, store, port };
}
const chopped = async (port: InMemoryVideoclip) => void (await firstValueFrom(port.chop(SONG, {})));
const withCast = async (port: InMemoryVideoclip) => {
  await firstValueFrom(port.chop(SONG, {}));
  await firstValueFrom(port.writeTreatment(SONG, '', {}));
  await firstValueFrom(port.drawReference(SONG, 'Evan'));
  await firstValueFrom(port.drawReference(SONG, 'Mara'));
  await firstValueFrom(port.approveCast(SONG));
};
const piece = (n: number, outro = false): ChopPiece => ({ n, start: 0, end: 4, seconds: 4, frames: 100, outro, doubtful: false, lines: [] });

describe('completedByServer', () => {
  it('takes the warnings of the form "<field> was not set: <value>" apart from the rest', () => {
    const out = completedByServer(['output.file was not set: out/lluvia.mp4', 'the treatment is not approved: the pieces were made from the fallback']);
    expect(out.completed).toEqual([{ field: 'output.file', value: 'out/lluvia.mp4' }]);
    expect(out.others).toEqual(['the treatment is not approved: the pieces were made from the fallback']);
  });

  it('reads several, and a value that has colons and spaces whole', () => {
    const out = completedByServer(['defaults.animate.ltx_2_3.model was not set: C:\\models\\ltx 2.3: dev', 'output.mode was not set: video']);
    expect(out.completed).toEqual([
      { field: 'defaults.animate.ltx_2_3.model', value: 'C:\\models\\ltx 2.3: dev' },
      { field: 'output.mode', value: 'video' },
    ]);
    expect(out.others).toEqual([]);
  });

  it('leaves a warning that is not of that form where it is, and an empty list is empty', () => {
    expect(completedByServer(['the size was not set to even numbers']).completed).toEqual([]);
    expect(completedByServer(['the size was not set to even numbers']).others).toHaveLength(1);
    expect(completedByServer([])).toEqual({ completed: [], others: [] });
  });
});

describe('choicesOf', () => {
  const pieces = [piece(1), piece(2), piece(3, true)];
  const rows = Object.fromEntries(pieces.map((p) => [p.n, startingRow(p)]));

  it('sends nothing per piece while every piece is what the server would make anyway', () => {
    expect(choicesOf({ id: ' clip ', yaml: 'y', lyrics: 'none', continuity: 'look' }, rows, pieces, true)).toEqual({ id: 'clip', yaml: 'y', lyrics: 'none', continuity: 'look' });
  });

  it('sends the choices that differ: a clip with its start and its sound, a lyric, a picture', () => {
    const changed = { ...rows, 1: { kind: 'clip', lyrics: 'karaoke', clip: ' a.mp4 ', clipStart: 2, clipAudio: true }, 2: { kind: 'picture', lyrics: '' } };
    const out = choicesOf({ yaml: 'y', crossfade: 0.5, maxClipSeconds: '', provider: ' p ', continuity: 'continuous' }, changed, pieces, false);
    expect(out.pieces).toEqual({ 1: { kind: 'clip', lyrics: 'karaoke', clip: 'a.mp4', clipStart: 2, clipAudio: true }, 2: { kind: 'picture' } });
    expect(out).toMatchObject({ crossfade: 0.5, provider: 'p', continuity: 'continuous' });
    expect(out.maxClipSeconds).toBeUndefined();
    expect(out.id).toBeUndefined();
  });

  it('with the cast approved, key frames shows its cost and trade-off, hides the chain field and shows where each piece ends', async () => {
    const { el, fixture } = await open(withCast);
    const radio = el.querySelector('input[type="radio"][value="keyframes"]') as HTMLInputElement;
    expect(radio.disabled).toBe(false);
    radio.click();
    await checked(fixture);
    const note = q(el, 'project-keyframes-note')?.textContent ?? '';
    expect(note).toContain('one editing-model picture for each clip');
    expect(note).toContain('cut-free shot');
    expect(note).toContain('dissolves from one to the other in mid-clip');
    expect(note).toContain('Kontext and Qwen redraw only the first; Ideogram 4.6 redraws them all');
    expect(q(el, 'project-continuous-note')).toBeNull();
    expect(Array.from(el.querySelectorAll('input[type="number"]')).some((n) => (n.closest('mat-form-field')?.textContent ?? '').includes('chain'))).toBe(false);
    expect(all(el, 'project-chain')).toHaveLength(0);
    expect(all(el, 'project-ends-on').length).toBeGreaterThan(0);
    expect(all(el, 'project-ends-on')[0].textContent).toMatch(/Ends on p\d{3}[a-z]/);
    expect(all(el, 'project-continues')[0].textContent).toMatch(/Its first picture closes p\d{3}[a-z]/);
  });

  it('sends chain_clips only with continuity continuous and a number above zero', () => {
    const rows = Object.fromEntries(pieces.map((q) => [q.n, startingRow(q)]));
    expect(choicesOf({ yaml: 'y', continuity: 'continuous', chainClips: '3' }, rows, pieces, false).chainClips).toBe(3);
    expect(choicesOf({ yaml: 'y', continuity: 'continuous', chainClips: 0 }, rows, pieces, false).chainClips).toBeUndefined();
    expect(choicesOf({ yaml: 'y', continuity: 'cast', chainClips: 3 }, rows, pieces, false).chainClips).toBeUndefined();
    expect(choicesOf({ yaml: 'y', continuity: 'keyframes', chainClips: 3 }, rows, pieces, false)).toMatchObject({ continuity: 'keyframes' });
    expect(choicesOf({ yaml: 'y', continuity: 'keyframes', chainClips: 3 }, rows, pieces, false).chainClips).toBeUndefined();
  });

  it('sends retouch_engine only with a continuity other than look and an engine chosen', () => {
    const rows = Object.fromEntries(pieces.map((q) => [q.n, startingRow(q)]));
    expect(choicesOf({ yaml: 'y', continuity: 'cast', retouchEngine: 'ideogram' }, rows, pieces, false).retouchEngine).toBe('ideogram');
    expect(choicesOf({ yaml: 'y', continuity: 'continuous', retouchEngine: 'kontext' }, rows, pieces, false).retouchEngine).toBe('kontext');
    expect(choicesOf({ yaml: 'y', continuity: 'cast', retouchEngine: '' }, rows, pieces, false).retouchEngine).toBeUndefined();
    expect(choicesOf({ yaml: 'y', continuity: 'look', retouchEngine: 'ideogram' }, rows, pieces, false).retouchEngine).toBeUndefined();
  });

  it('offers the Retouch engine with the cast approved: Automatic by default, its note says what each engine does, and Look has no such field', async () => {
    const { el, fixture } = await open(withCast);
    expect(q(el, 'project-retouch-note')).toBeNull();
    (el.querySelector('input[type="radio"][value="cast"]') as HTMLInputElement).click();
    await checked(fixture);
    expect(q(el, 'project-retouch-note')?.textContent).toContain('The server takes Ideogram 4.6 when it is ready');
    const select = () => Array.from(el.querySelectorAll('mat-select')).find((m) => (m.closest('mat-form-field')?.textContent ?? '').includes('Retouch engine')) as HTMLElement;
    expect(select()).toBeTruthy();
    select().click();
    await settle(fixture);
    const options = Array.from(document.querySelectorAll('mat-option')).map((o) => o.textContent?.trim());
    expect(options).toEqual(expect.arrayContaining(['Automatic', 'Ideogram 4.6', 'Kontext or Qwen']));
    (Array.from(document.querySelectorAll('mat-option')).find((o) => o.textContent?.includes('Ideogram 4.6')) as HTMLElement).click();
    await checked(fixture);
    expect(q(el, 'project-retouch-note')?.textContent).toContain('licence does not allow commercial use');
    (el.querySelector('input[type="radio"][value="continuous"]') as HTMLInputElement).click();
    await checked(fixture);
    expect(q(el, 'project-retouch-note')?.textContent).toContain('does not refresh the first frame of the chained clips');
  });

  it('starts an outro as black, and sends the clip sound only for a clip', () => {
    expect(startingRow(piece(3, true))['kind']).toBe('black');
    expect(choiceOf({ kind: 'picture', clipAudio: true }, piece(1))).toEqual({ kind: 'picture' });
  });
});

describe('ProjectStep', () => {
  it('asks for the chop first when the song was not chopped', async () => {
    const { el } = await open(async () => undefined);
    expect(q(el, 'project-needs-chop')).toBeTruthy();
  });

  it('checks the project by itself and enables Make the project only when the dry run answers 200 and the name is valid', async () => {
    const { el, fixture } = await open(chopped);
    expect(q(el, 'project-ok')).toBeTruthy();
    const make = q(el, 'project-make') as HTMLButtonElement;
    expect(make.disabled).toBe(true);
    const id = el.querySelector('input[type="text"]') as HTMLInputElement;
    id.value = 'my-clip';
    id.dispatchEvent(new Event('input'));
    await checked(fixture);
    expect(make.disabled).toBe(false);
  });

  it('shows the words of the server when the dry run is refused, and keeps the button off', async () => {
    const { el } = await open(chopped, (p) => {
      p.project = () => throwError(() => new VideoclipFailed('refused', 422, 'size 1281x720: width and height must be even'));
    });
    expect(q(el, 'project-refused')?.textContent).toContain('size 1281x720: width and height must be even');
    expect((q(el, 'project-make') as HTMLButtonElement).disabled).toBe(true);
    expect(q(el, 'project-ok')).toBeNull();
  });

  it('lists each piece with its scenes and its shots, with a mark where the singer is on camera', async () => {
    const { el, store } = await open(chopped);
    expect(all(el, 'project-piece')).toHaveLength(store.chop()?.pieces.length ?? -1);
    expect(all(el, 'project-shot').length).toBeGreaterThan(all(el, 'project-piece').length - 1);
    expect(q(el, 'project-picture-note')).toBeNull();
  });

  it('turns Cast and Continuous off until the cast is approved, and says where to approve it', async () => {
    const { el, fixture, store } = await open(chopped);
    const radio = (v: string) => el.querySelector(`input[type="radio"][value="${v}"]`) as HTMLInputElement;
    expect(radio('look').disabled).toBe(false);
    expect(radio('cast').disabled).toBe(true);
    expect(radio('continuous').disabled).toBe(true);
    expect(radio('keyframes').disabled).toBe(true);
    expect(q(el, 'project-needs-cast')).toBeTruthy();
    expect(q(el, 'project-no-cast')).toBeNull();
    q(el, 'project-go-cast')?.click();
    await settle(fixture);
    expect(store.step()).toBe('cast');
  });

  it('with no characters, says why the continuities that keep a face are off and draws every picture from its prompt', async () => {
    const { el, fixture } = await open(async (port) => {
      await firstValueFrom(port.chop(SONG, {}));
      await firstValueFrom(port.writeTreatment(SONG, 'This video has no people and no recurring characters: show only places, objects, animals and abstract imagery.', {}));
    });
    await settle(fixture);
    const radio = (v: string) => el.querySelector(`input[type="radio"][value="${v}"]`) as HTMLInputElement;
    expect(radio('look').disabled).toBe(false);
    expect(radio('look').checked).toBe(true);
    expect(['cast', 'continuous', 'keyframes'].map((v) => radio(v).disabled)).toEqual([true, true, true]);
    expect(q(el, 'project-no-cast')?.textContent).toContain('no characters');
    expect(q(el, 'project-needs-cast')).toBeNull();
    expect(q(el, 'project-go-cast')).toBeNull();
  });

  it('with the cast approved, continuous shows who each piece redraws and what it goes on from', async () => {
    const { el, fixture } = await open(withCast);
    const radio = el.querySelector('input[type="radio"][value="continuous"]') as HTMLInputElement;
    expect(radio.disabled).toBe(false);
    radio.click();
    await checked(fixture);
    expect(q(el, 'project-continuous-note')?.textContent).toContain('until the chain has the clips');
    expect(q(el, 'project-continuous-note')?.textContent).toContain('4 by default');
    expect(q(el, 'project-continuous-note')?.textContent).toContain('one extra editing-model picture');
    // with the default of 4 clips the first chain is already full: the pieces go on from each other only when the person lets the chain grow
    const numbers = Array.from(el.querySelectorAll('input[type="number"]')) as HTMLInputElement[];
    const field = numbers.find((n) => (n.closest('mat-form-field')?.textContent ?? '').includes('chain'))!;
    field.value = '20';
    field.dispatchEvent(new Event('input'));
    await checked(fixture);
    expect(all(el, 'project-cast')[0].textContent).toContain('Shows Evan');
    expect(all(el, 'project-continues')[0].textContent).toMatch(/Goes on from p\d{3}[a-z]/);
    expect(all(el, 'project-chain')[0].textContent).toMatch(/Chain of \d+ clips?/);
  });

  it('shows the warnings as they come, and makes the project, then leads to the render', async () => {
    const { el, fixture, store } = await open(chopped);
    expect(q(el, 'project-warnings')?.textContent).toContain('the treatment is not approved');
    const id = el.querySelector('input[type="text"]') as HTMLInputElement;
    id.value = 'my-clip';
    id.dispatchEvent(new Event('input'));
    await checked(fixture);
    q(el, 'project-make')?.click();
    await settle(fixture);
    expect(store.made()?.id).toBe('my-clip');
    expect(q(el, 'project-made')?.textContent).toContain('my-clip');
    q(el, 'project-go-render')?.click();
    await settle(fixture);
    expect(store.step()).toBe('render');
  });

  it('offers Black only for the outro, and starts a motion piece with no lyrics on top', async () => {
    const { fixture, el, store } = await open(async (port) => void (await firstValueFrom(port.chop(SONG, { tail: 'outro' }))));
    const step = fixture.debugElement.query(By.directive(ProjectStep)).componentInstance as unknown as { schemaFor(p: ChopPiece): { fields: { key?: string; options?: { value: string }[] }[] }; changeRow(p: ChopPiece, m: Record<string, unknown>): void; rowOf(p: ChopPiece): Record<string, unknown> };
    const kinds = (p: ChopPiece) => step.schemaFor(p).fields.find((f) => f.key === 'kind')?.options?.map((o) => o.value);
    const pieces = store.chop()?.pieces ?? [];
    expect(kinds(pieces[0])).not.toContain('black');
    expect(kinds(pieces.at(-1) as ChopPiece)).toContain('black');
    expect(step.rowOf(pieces.at(-1) as ChopPiece)['kind']).toBe('black');
    step.changeRow(pieces[0], { ...step.rowOf(pieces[0]), kind: 'motion' });
    await settle(fixture);
    expect(step.rowOf(pieces[0])['lyrics']).toBe('none');
    expect(q(el, 'project-motion-note')).toBeTruthy();
    expect(DEFAULT_BASE).toContain('engine: ltx-2.3');
  });

  it('shows what the server completed in its own block, apart from the warnings, and nothing when it completed nothing', async () => {
    const { el } = await open(chopped, (p) => {
      const plan = p.project.bind(p);
      p.project = (song, choices, dryRun) =>
        plan(song, choices, dryRun).pipe(map((r) => ({ ...r, warnings: ['output.file was not set: out/lluvia.mp4', 'defaults.animate.llm was not set: models/video/gemma.gguf', 'the treatment is not approved: the pieces were made from the fallback'] })));
    });
    expect(q(el, 'project-completed')?.querySelector('summary')?.textContent).toContain('Completed by the server');
    expect((q(el, 'project-completed') as HTMLDetailsElement).open).toBe(false);
    // `output.file` is the project's own name and is not listed; the files it will use are, to be read.
    expect(all(el, 'project-completed-field').map((f) => f.textContent?.trim())).toEqual(['defaults.animate.llm: models/video/gemma.gguf']);
    expect(q(el, 'project-completed')?.querySelector('input')).toBeNull();
    expect(q(el, 'project-warnings')?.textContent).toContain('the treatment is not approved');
    expect(q(el, 'project-warnings')?.textContent).not.toContain('output.file');
    TestBed.resetTestingModule();
    const plain = await open(chopped, (p) => {
      const plan = p.project.bind(p);
      p.project = (song, choices, dryRun) => plan(song, choices, dryRun).pipe(map((r) => ({ ...r, warnings: [] })));
    });
    expect(q(plain.el, 'project-completed')).toBeNull();
    expect(q(plain.el, 'project-warnings')).toBeNull();
  });

  it('says it in Spanish too', async () => {
    TestBed.resetTestingModule();
    const port = new InMemoryVideoclip();
    await chopped(port);
    const plan = port.project.bind(port);
    port.project = (song, choices, dryRun) => plan(song, choices, dryRun).pipe(map((r) => ({ ...r, warnings: ['defaults.animate.llm was not set: x'] })));
    TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: 'es', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
    const fixture = TestBed.createComponent(VideoclipPage);
    for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: '0' })) fixture.componentRef.setInput(k, v);
    await settle(fixture);
    fixture.debugElement.injector.get(VideoclipStore).go('project');
    await checked(fixture);
    expect(q(fixture.nativeElement, 'project-completed')?.textContent).toContain('Completado por el servidor');
  });

  it('keeps the base YAML in a closed Advanced block that starts from the default base, and sends it as written', async () => {
    const { el, fixture, store, port } = await open(chopped);
    const advanced = q(el, 'project-advanced') as HTMLDetailsElement;
    expect(advanced.open).toBe(false);
    const yaml = q(el, 'project-yaml') as HTMLTextAreaElement;
    expect(yaml.value).toBe(DEFAULT_BASE);
    const seen: string[] = [];
    const plan = port.project.bind(port);
    port.project = (song, choices, dryRun) => {
      seen.push(choices.yaml);
      return plan(song, choices, dryRun);
    };
    yaml.value = 'project: mine\noutput:\n  mode: video\n';
    yaml.dispatchEvent(new Event('input'));
    await checked(fixture);
    expect(seen.at(-1)).toBe('project: mine\noutput:\n  mode: video\n');
    const id = el.querySelector('input[type="text"]') as HTMLInputElement;
    id.value = 'my-clip';
    id.dispatchEvent(new Event('input'));
    await checked(fixture);
    q(el, 'project-make')?.click();
    await settle(fixture);
    expect(store.made()?.id).toBe('my-clip');
  });

  it('does not let an empty base through and says so, and shows the refusal of the server about it with its single line', async () => {
    const { el, fixture } = await open(chopped, (p) => {
      p.project = () => throwError(() => new VideoclipFailed('refused', 422, 'defaults.resolution: not a size'));
    });
    expect(q(el, 'project-refused')?.textContent).toContain('defaults.resolution: not a size');
    const yaml = q(el, 'project-yaml') as HTMLTextAreaElement;
    yaml.value = '  ';
    yaml.dispatchEvent(new Event('input'));
    await checked(fixture);
    expect(q(el, 'project-yaml-empty')?.textContent).toContain('The base project cannot be empty.');
    expect((q(el, 'project-make') as HTMLButtonElement).disabled).toBe(true);
  });
  it('veils what the check fills in while the server takes long, leaves the name free, and Stop waiting says so and lets the next change check again', async () => {
    let slow = true;
    const { el, fixture } = await open(chopped, (p) => {
      const plan = p.project.bind(p);
      p.project = (song, choices, dryRun) => (dryRun && slow ? NEVER : plan(song, choices, dryRun));
    });
    await wait(400);
    await settle(fixture);
    const veil = q(el, 'busy-veil');
    expect(veil?.textContent).toContain('Checking the project with the server…');
    expect(q(el, 'project-checking')).not.toBeNull();
    // The form with the name is outside the veiled part.
    expect(el.querySelector('input[type="text"]')?.closest('lab-busy-scope')).toBeNull();
    (veil!.querySelector('[data-testid="busy-cancel"]') as HTMLElement).click();
    await settle(fixture);
    expect(q(el, 'project-stopped')?.textContent).toContain('You stopped waiting for the check');
    await wait(300);
    await settle(fixture);
    expect(q(el, 'busy-veil')).toBeNull();
    slow = false;
    const id = el.querySelector('input[type="text"]') as HTMLInputElement;
    id.value = 'my-clip';
    id.dispatchEvent(new Event('input'));
    await checked(fixture);
    expect(q(el, 'project-ok')).not.toBeNull();
  });

  it('deletes the project it made, after asking, and goes back to make another from the same song', async () => {
    const { el, fixture, store, port } = await open(chopped);
    const id = el.querySelector('input[type="text"]') as HTMLInputElement;
    id.value = 'my-clip';
    id.dispatchEvent(new Event('input'));
    await checked(fixture);
    q(el, 'project-make')?.click();
    await settle(fixture);
    expect(store.made()?.id).toBe('my-clip');
    const deleted: string[] = [];
    const remove = port.deleteProject.bind(port);
    port.deleteProject = (project) => {
      deleted.push(project);
      return remove(project);
    };
    q(el, 'project-delete')?.click();
    await answerConfirm('no');
    await settle(fixture);
    expect(deleted).toEqual([]);
    expect(store.made()?.id).toBe('my-clip');
    q(el, 'project-delete')?.click();
    await answerConfirm('yes');
    await wait(50);
    await settle(fixture);
    expect(deleted).toEqual(['my-clip']);
    expect(store.made()).toBeNull();
    expect(q(el, 'project-made')).toBeNull();
    expect(q(el, 'project-make')).not.toBeNull();
  });

  it('offers the installed models that draw, says what choosing one means, cannot choose one that does not fit and sends the one chosen', async () => {
    const { el, fixture, port } = await open(chopped);
    const select = () => Array.from(el.querySelectorAll('mat-select')).find((m) => (m.closest('mat-form-field')?.textContent ?? '').includes('Image model')) as HTMLElement;
    expect(select()).toBeTruthy();
    expect(q(el, 'project-image-model-info')?.textContent).toContain('It draws with 8 steps.');
    expect(q(el, 'project-image-model-info')?.textContent).toContain('measured on this model');
    select().click();
    await settle(fixture);
    const options = Array.from(document.querySelectorAll('mat-option'));
    const krea = options.find((o) => o.textContent?.includes('Krea 2 turbo')) as HTMLElement;
    const flux = options.find((o) => o.textContent?.includes('FLUX.1 dev Q8')) as HTMLElement;
    expect(krea.textContent).toContain('7 s per picture');
    expect(krea.textContent).toContain('8 steps');
    expect(flux.textContent).toContain('does not fit');
    expect(flux.getAttribute('aria-disabled')).toBe('true');
    const seen: (string | undefined)[] = [];
    const plan = port.project.bind(port);
    port.project = (song, choices, dryRun) => {
      seen.push(choices.imageModel);
      return plan(song, choices, dryRun);
    };
    krea.click();
    await checked(fixture);
    expect(seen.at(-1)).toBe('krea-2-turbo');
  });

  it('writes a value of the base project at its dotted path and takes it out again, keeping the rest', () => {
    const base = 'project: videoclip\ndefaults:\n  resolution: 768x416\n  animate:\n    engine: ltx-2.3\n';
    const set = setYamlPath(base, 'defaults.animate.llm', 'models/video/mine.gguf');
    expect(set).toContain('llm: models/video/mine.gguf');
    expect(set).toContain('engine: ltx-2.3');
    expect(set).toContain('resolution: 768x416');
    expect(setYamlPath('', 'output.file', 'out/x.mp4')).toContain('file: out/x.mp4');
    const back = unsetYamlPath(set, 'defaults.animate.llm');
    expect(back).not.toContain('llm');
    expect(back).toContain('engine: ltx-2.3');
    expect(unsetYamlPath(setYamlPath('project: p\n', 'output.file', 'a'), 'output.file')).not.toContain('output');
    expect(() => setYamlPath('- a\n- b\n', 'output.file', 'x')).toThrow();
    // A number stays a number (`song_source.variant` is an integer for the server).
    const song = setYamlPath(setYamlPath('project: p\n', 'song_source.track', 'pista_1'), 'song_source.variant', 0);
    expect(song).toContain('variant: 0');
    expect(song).not.toContain("'0'");
  });

  it('chooses the animation engine in a combo with what a clip takes on this machine, writes it in the base project and checks again', async () => {
    const { el, fixture, port } = await open(chopped);
    const select = () => Array.from(el.querySelectorAll('mat-select')).find((m) => (m.closest('mat-form-field')?.textContent ?? '').includes('Animation engine')) as HTMLElement;
    expect(select()).toBeTruthy();
    expect(q(el, 'project-engine-info')?.textContent).toContain('about 3 min');
    expect(q(el, 'project-engine-info')?.textContent).toContain('makes its own sound');
    const seen: string[] = [];
    const plan = port.project.bind(port);
    port.project = (song, choices, dryRun) => {
      seen.push(choices.yaml);
      return plan(song, choices, dryRun);
    };
    select().click();
    await settle(fixture);
    const options = Array.from(document.querySelectorAll('mat-option'));
    const minimax = options.find((o) => o.textContent?.includes('MiniMax H3')) as HTMLElement;
    const wan = options.find((o) => o.textContent?.includes('Wan')) as HTMLElement;
    expect(minimax.textContent).toContain('2 min to 6 min per clip');
    expect(minimax.textContent).toContain('with sound');
    // Wan is not completed by the server: its files are written in Advanced, so it cannot be chosen from here.
    expect(wan.textContent).toContain('written in Advanced');
    expect(wan.getAttribute('aria-disabled')).toBe('true');
    minimax.click();
    await checked(fixture);
    expect(seen.at(-1)).toContain('engine: minimax-h3');
    expect((q(el, 'project-yaml') as HTMLTextAreaElement).value).toContain('engine: minimax-h3');
    expect(q(el, 'project-engine-info')?.textContent).toContain('(draft)');
    // A base written by hand moves the combo with it.
    const yaml = q(el, 'project-yaml') as HTMLTextAreaElement;
    yaml.value = yaml.value.replace('minimax-h3', 'ltx-2.3');
    yaml.dispatchEvent(new Event('input'));
    await checked(fixture);
    expect(q(el, 'project-engine-info')?.textContent).toContain('about 3 min');
  });

  it('puts the answer of the check right after the button, in the same row', async () => {
    const { el } = await open(chopped);
    const make = q(el, 'project-make')!;
    expect(make.parentElement?.contains(q(el, 'project-ok'))).toBe(true);
    TestBed.resetTestingModule();
    const refused = await open(chopped, (p) => {
      p.project = () => throwError(() => new VideoclipFailed('refused', 422, 'defaults.resolution: not a size'));
    });
    expect(q(refused.el, 'project-make')?.parentElement?.contains(q(refused.el, 'project-refused'))).toBe(true);
  });

  it('says what the project costs in time with the models chosen, and what each model would make it cost, and puts what the server completed above Advanced', async () => {
    const { el } = await open(chopped, (p) => {
      const plan = p.project.bind(p);
      p.project = (song, choices, dryRun) => plan(song, choices, dryRun).pipe(map((r) => ({ ...r, warnings: ['defaults.animate.llm was not set: models/video/gemma.gguf'] })));
    });
    const line = q(el, 'project-time')?.textContent ?? '';
    expect(line).toMatch(/About .* for the \d+ pictures and .* for the \d+ clips/);
    expect(q(el, 'project-image-model-info')?.textContent).toMatch(/The \d+ pictures of this project take about/);
    expect(q(el, 'project-engine-info')?.textContent).toMatch(/The \d+ clips of this project take about/);
    const completed = q(el, 'project-completed')!;
    const advanced = q(el, 'project-advanced')!;
    expect(completed.compareDocumentPosition(advanced) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
