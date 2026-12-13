import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { answerConfirm } from '@lab/confirm-ui/testing';
import { provideLabForms } from '@lab/forms-kit';
import { throwError } from 'rxjs';

import { InMemoryVideoclip } from '../port/in-memory.adapter';
import { VideoclipFailed } from '../port/port';
import { VIDEOCLIP } from '../port/tokens';
import { provideVideoclip } from '../provide-videoclip';
import { VideoclipPage } from './videoclip.page';
import { VideoclipStore } from './videoclip.store';

const SONG = { project: 'lluvia', track: 'lluvia-1', variant: 0 };

async function open(options: { lang?: 'en' | 'es'; port?: InMemoryVideoclip } = {}): Promise<{ fixture: ComponentFixture<VideoclipPage>; el: HTMLElement; store: VideoclipStore; port: InMemoryVideoclip }> {
  const port = options.port ?? new InMemoryVideoclip();
  TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: options.lang ?? 'en', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: String(SONG.variant) })) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const store = fixture.debugElement.injector.get(VideoclipStore);
  return { fixture, el: fixture.nativeElement as HTMLElement, store, port };
}
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

describe('VideoclipPage', () => {
  it('names the song, lists the six steps and opens the chop of a song that was not chopped', async () => {
    const { el } = await open();
    expect(el.querySelector('.videoclip__song')?.textContent).toContain('lluvia-1');
    expect([...el.querySelectorAll('.videoclip__steps li button span:first-child')].map((s) => s.textContent?.trim())).toEqual(['Chop', 'Treatment', 'Cast', 'Prompts', 'Project', 'Render']);
    expect(q(el, 'chop-step')).toBeTruthy();
    expect(q(el, 'step-chop')?.getAttribute('aria-current')).toBe('step');
  });

  it('speaks the host language', async () => {
    const { el } = await open({ lang: 'es' });
    expect(q(el, 'step-chop')?.textContent).toContain('Corte');
    expect(q(el, 'chop-run')?.textContent).toContain('Cortar la canción');
  });

  it('draws the steps by name and colour only, and a locked one says what it waits for and does not open', async () => {
    const { el, fixture } = await open();
    expect(el.querySelector('.step__state')).toBeNull();
    expect(q(el, 'step-chop')?.dataset['state']).toBe('todo');
    expect(q(el, 'step-chop')?.getAttribute('aria-disabled')).toBeNull();
    const treatment = q(el, 'step-treatment')!;
    expect(treatment.getAttribute('aria-disabled')).toBe('true');
    expect(treatment.closest('li')?.getAttribute('data-hint')).toContain('Chop the song first.');
    expect(treatment.getAttribute('title')).toBeNull();
    expect(treatment.getAttribute('aria-label')).toContain('Treatment.');
    treatment.click();
    await settle(fixture);
    expect(q(el, 'chop-step')).toBeTruthy();
    expect(q(el, 'treatment-needs-chop')).toBeNull();
    expect(treatment.getAttribute('aria-current')).toBeNull();
  });

  it('says in the host language what each colour means', async () => {
    const { el } = await open({ lang: 'es' });
    expect(q(el, 'step-chop')?.closest('li')?.getAttribute('data-hint')).toBe('Aún sin terminar.');
    expect(q(el, 'step-treatment')?.closest('li')?.getAttribute('data-hint')).toContain('Corta primero la canción.');
  });

  it('a finished step stays pressable and the project is finished once it is made', async () => {
    const port = new InMemoryVideoclip();
    await new Promise<void>((ok) => port.chop(SONG, {}).subscribe(() => ok()));
    const { el, fixture } = await open({ port });
    expect(q(el, 'step-chop')?.dataset['state']).toBe('done');
    expect(q(el, 'step-chop')?.closest('li')?.getAttribute('data-hint')).toBe('Finished.');
    q(el, 'step-chop')?.click();
    await settle(fixture);
    expect(q(el, 'step-chop')?.getAttribute('aria-current')).toBe('step');
  });

  it('chops the song and shows what was found: the length, the silent end and the pieces', async () => {
    const { el, fixture } = await open();
    q(el, 'chop-run')?.click();
    await settle(fixture);
    expect(q(el, 'chop-found')).toBeTruthy();
    expect(q(el, 'chop-length')?.textContent).toMatch(/The video lasts .* \d+ pieces?\./);
    expect(q(el, 'chop-silent-end')?.textContent).toContain('The silent end was left out of the video.');
    expect(el.querySelectorAll('[data-testid="chop-piece"]').length).toBeGreaterThan(1);
    expect(q(el, 'chop-outro')).toBeNull();
    expect(q(el, 'chop-replaces')).toBeTruthy();
  });

  it('draws the silent end as an outro, apart, when it was kept', async () => {
    const { el, fixture, store } = await open();
    store.chopSong({ tail: 'outro' });
    await settle(fixture);
    const outro = q(el, 'chop-outro');
    expect(outro?.textContent).toContain('Outro, silence');
    expect(outro?.textContent).toContain('No lines and no words.');
    expect(q(el, 'chop-silent-end')?.textContent).toContain('The silent end is the last piece.');
  });

  it('reopens a song that was already chopped and treated at the first step with something left', async () => {
    const port = new InMemoryVideoclip();
    await new Promise<void>((ok) => port.chop(SONG, {}).subscribe(() => ok()));
    const { el } = await open({ port });
    expect(q(el, 'step-chop')?.dataset['state']).toBe('done');
    expect(q(el, 'treatment-step')).toBeTruthy();
  });

  it('shows the refusal of the server in its own words, and closes it', async () => {
    const port = new InMemoryVideoclip();
    port.chop = () => throwError(() => new VideoclipFailed('refused', 422, 'size 1281x720: width and height must be even'));
    const { el, fixture } = await open({ port });
    q(el, 'chop-run')?.click();
    await settle(fixture);
    expect(q(el, 'videoclip-failure')?.textContent).toContain('size 1281x720: width and height must be even');
    q(el, 'videoclip-dismiss')?.click();
    await settle(fixture);
    expect(q(el, 'videoclip-failure')).toBeNull();
  });

  it('says so when the song cannot be read, and tries again', async () => {
    const port = new InMemoryVideoclip();
    let first = true;
    const load = port.load.bind(port);
    port.load = (song) => (first ? ((first = false), throwError(() => new VideoclipFailed('unreachable', 0, 'no answer'))) : load(song));
    const { el, fixture } = await open({ port });
    expect(q(el, 'videoclip-failed')?.textContent).toContain('no answer');
    q(el, 'videoclip-retry')?.click();
    await settle(fixture);
    expect(q(el, 'chop-step')).toBeTruthy();
  });

  it('walks the treatment: the director writes it, it is not approved, the person approves it', async () => {
    const port = new InMemoryVideoclip();
    await new Promise<void>((ok) => port.chop(SONG, {}).subscribe(() => ok()));
    const { el, fixture, store } = await open({ port });
    q(el, 'treatment-write')?.click();
    await settle(fixture);
    expect(q(el, 'treatment-state')?.textContent).toContain('Not approved yet');
    expect(el.querySelectorAll('[data-testid="cast-row"]').length).toBe(2);
    expect(q(el, 'step-prompts')?.dataset['state']).toBe('waiting');
    q(el, 'treatment-approve')?.click();
    await settle(fixture);
    expect(store.treatment()?.approved).toBe(true);
    expect(q(el, 'treatment-state')?.textContent).toContain('Approved');
    expect(q(el, 'step-prompts')?.dataset['state']).toBe('todo');
  });

  it('adds and removes a character, and will not save a character without a name', async () => {
    const port = new InMemoryVideoclip();
    await new Promise<void>((ok) => port.chop(SONG, {}).subscribe(() => ok()));
    const { el, fixture } = await open({ port });
    q(el, 'treatment-write')?.click();
    await settle(fixture);
    q(el, 'cast-add')?.click();
    await settle(fixture);
    expect(el.querySelectorAll('[data-testid="cast-row"]').length).toBe(3);
    expect((q(el, 'treatment-approve') as HTMLButtonElement).disabled).toBe(true);
    (el.querySelectorAll('[data-testid="cast-remove"]')[2] as HTMLElement).click();
    await answerConfirm('yes');
    await settle(fixture);
    expect(el.querySelectorAll('[data-testid="cast-row"]').length).toBe(2);
    expect((q(el, 'treatment-approve') as HTMLButtonElement).disabled).toBe(false);
  });
});
