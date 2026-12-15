import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideLabForms } from '@lab/forms-kit';
import { firstValueFrom, throwError } from 'rxjs';

import { InMemoryVideoclip } from '../../port/in-memory.adapter';
import { VideoclipFailed } from '../../port/port';
import { VIDEOCLIP } from '../../port/tokens';
import { provideVideoclip } from '../../provide-videoclip';
import { VideoclipPage } from '../videoclip.page';
import { VideoclipStore } from '../videoclip.store';
import { pictureProblem } from './cast-step';

const SONG = { project: 'lluvia', track: 't', variant: 0 };
const q = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const all = (el: HTMLElement, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)] as HTMLElement[];
async function settle(fixture: ComponentFixture<unknown>) {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
}

async function open(prepare: (port: InMemoryVideoclip) => Promise<void>) {
  const port = new InMemoryVideoclip();
  await prepare(port);
  TestBed.configureTestingModule({ providers: [provideLabForms(), provideVideoclip({ lang: 'en', memory: true }), { provide: VIDEOCLIP, useValue: port }] });
  const fixture = TestBed.createComponent(VideoclipPage);
  for (const [k, v] of Object.entries({ project: SONG.project, track: SONG.track, variant: '0' })) fixture.componentRef.setInput(k, v);
  await settle(fixture);
  const store = fixture.debugElement.injector.get(VideoclipStore);
  store.go('cast');
  await settle(fixture);
  return { fixture, el: fixture.nativeElement as HTMLElement, store, port };
}
const withTreatment = async (port: InMemoryVideoclip) => {
  await firstValueFrom(port.chop(SONG, {}));
  await firstValueFrom(port.writeTreatment(SONG, '', {}));
};

describe('pictureProblem', () => {
  it('accepts png, jpeg and webp up to 10 MB and refuses the rest', () => {
    expect(pictureProblem({ type: 'image/png', size: 10 * 1024 * 1024 })).toBeNull();
    expect(pictureProblem({ type: 'image/webp', size: 1 })).toBeNull();
    expect(pictureProblem({ type: 'image/gif', size: 1 })).toBe('notAPicture');
    expect(pictureProblem({ type: 'image/png', size: 10 * 1024 * 1024 + 1 })).toBe('tooBig');
  });
});

describe('CastStep', () => {
  it('asks for the treatment first when there is none', async () => {
    const { el } = await open(async (port) => void (await firstValueFrom(port.chop(SONG, {}))));
    expect(q(el, 'cast-needs-treatment')).toBeTruthy();
    expect(q(el, 'step-needs')?.textContent).toContain('Write the treatment first.');
  });

  it('says no pictures are needed when the treatment has no characters, and offers nothing to draw or approve', async () => {
    const { el } = await open(async (port) => {
      await firstValueFrom(port.chop(SONG, {}));
      await firstValueFrom(port.writeTreatment(SONG, 'This video has no people and no recurring characters: show only places, objects, animals and abstract imagery.', {}));
    });
    expect(q(el, 'cast-empty')?.textContent).toContain('no pictures to draw or approve');
    expect(all(el, 'cast-card')).toHaveLength(0);
    expect(q(el, 'cast-approve')).toBeNull();
  });

  it('has a card per character with no picture, Draw and Use my picture, and cannot approve yet', async () => {
    const { el } = await open(withTreatment);
    expect(all(el, 'cast-card').map((c) => c.dataset['member'])).toEqual(['Evan', 'Mara']);
    expect(all(el, 'cast-no-picture')).toHaveLength(2);
    expect(q(el, 'cast-missing')?.textContent).toContain('Evan, Mara');
    expect((q(el, 'cast-approve') as HTMLButtonElement).disabled).toBe(true);
    expect(q(el, 'cast-state')?.textContent).toContain('To approve');
  });

  it('draws a picture, and another picture has another address so it is never cached', async () => {
    const { el, fixture } = await open(withTreatment);
    (all(el, 'cast-draw')[0]).click();
    await settle(fixture);
    const first = (q(el, 'cast-picture') as HTMLImageElement).src;
    expect(first).toContain('Evan');
    expect(q(el, 'cast-source')?.textContent).toContain('Drawn by the server');
    // What drew it is a rounded frame under the description, with all its text (no fold inside a card).
    const drawn = q(el, 'cast-drawn') as HTMLElement;
    expect(drawn.classList.contains('vc-tag')).toBe(true);
    expect(drawn.closest('details')).toBeNull();
    (all(el, 'cast-draw')[0]).click();
    await settle(fixture);
    expect((q(el, 'cast-picture') as HTMLImageElement).src).not.toBe(first);
  });

  it('lets the picture of a member be downloaded as a file named after the song and the member, with the extension of the picture', async () => {
    const { el, fixture } = await open(withTreatment);
    expect(q(el, 'cast-download')).toBeNull();
    (all(el, 'cast-draw')[0]).click();
    await settle(fixture);
    const real = globalThis.fetch;
    globalThis.fetch = (() => Promise.resolve({ blob: () => Promise.resolve(new Blob(['x'], { type: 'image/webp' })) })) as unknown as typeof fetch;
    const made: HTMLAnchorElement[] = [];
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function (this: HTMLAnchorElement) {
      made.push(this);
    };
    try {
      q(el, 'cast-download')?.click();
      await new Promise((ok) => setTimeout(ok, 20));
    } finally {
      globalThis.fetch = real;
      HTMLAnchorElement.prototype.click = click;
    }
    expect(made.length).toBe(1);
    expect(made[0].download).toBe('t-evan.webp');
    expect(made[0].href).toBe((q(el, 'cast-picture') as HTMLImageElement).src);
  });

  it('uses the persons own picture, and refuses a file that is not a picture before sending anything', async () => {
    const { el, fixture, port } = await open(withTreatment);
    const upload = vi.spyOn(port, 'uploadReference');
    const input = all(el, 'cast-upload')[1] as HTMLInputElement;
    const pick = (file: File) => {
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
    };
    pick(new File(['x'], 'a.gif', { type: 'image/gif' }));
    await settle(fixture);
    expect(q(el, 'cast-refused')?.textContent).toContain('png, jpeg or webp');
    expect(upload).not.toHaveBeenCalled();
    pick(new File(['x'], 'a.png', { type: 'image/png' }));
    await settle(fixture);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(q(el, 'cast-refused')).toBeNull();
    expect(all(el, 'cast-source')[0].textContent).toContain('Your picture');
  });

  it('approves when every character has a picture, and asks to approve again after a change', async () => {
    const { el, fixture } = await open(withTreatment);
    all(el, 'cast-draw')[0].click();
    await settle(fixture);
    expect((q(el, 'cast-approve') as HTMLButtonElement).disabled).toBe(true);
    all(el, 'cast-draw')[1].click();
    await settle(fixture);
    expect(q(el, 'cast-missing')).toBeNull();
    q(el, 'cast-approve')?.click();
    await settle(fixture);
    expect(q(el, 'cast-state')?.textContent).toContain('Cast approved');
    expect((q(el, 'cast-approve') as HTMLButtonElement).disabled).toBe(true);
    all(el, 'cast-draw')[0].click();
    await settle(fixture);
    expect(q(el, 'cast-state')?.textContent).toContain('To approve again');
    expect((q(el, 'cast-approve') as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows the words of the server when approving is refused', async () => {
    const { el, fixture, store, port } = await open(withTreatment);
    all(el, 'cast-draw')[0].click();
    await settle(fixture);
    all(el, 'cast-draw')[1].click();
    await settle(fixture);
    port.approveCast = () => throwError(() => new VideoclipFailed('refused', 422, 'the cast member "Evan" has no reference picture yet: generate it or upload yours'));
    store.approveCast();
    await settle(fixture);
    expect(q(el, 'videoclip-failure')?.textContent).toContain('the cast member "Evan" has no reference picture yet: generate it or upload yours');
  });
});

describe('CastStep: what to draw and with which model', () => {
  const card = (el: HTMLElement, name: string) => all(el, 'cast-card').find((c) => c.dataset['member'] === name)!;
  const inside = (el: HTMLElement, id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement;
  const type = async (fixture: ComponentFixture<unknown>, box: HTMLTextAreaElement, text: string) => {
    box.value = text;
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
  };
  const choose = async (fixture: ComponentFixture<unknown>, select: HTMLSelectElement, id: string) => {
    select.value = id;
    select.dispatchEvent(new Event('change'));
    await settle(fixture);
  };

  it('fills the box with the description, offers Automatic first and disables the model that is not installed with the server\'s reason', async () => {
    const { el, store } = await open(withTreatment);
    const evan = card(el, 'Evan');
    expect((inside(evan, 'cast-prompt') as HTMLTextAreaElement).value).toBe(store.treatment()!.cast[0].description);
    const options = [...(inside(evan, 'cast-model') as HTMLSelectElement).options];
    expect(options.map((o) => o.value)).toEqual(['', 'ideogram-4.6-q4', 'flux-kontext-q4', 'qwen-image-edit-q4']);
    expect(options[0].textContent).toContain('Automatic');
    expect(options[1].textContent).toContain('not for adult content');
    expect(options[3].disabled).toBe(true);
    expect(options[3].textContent).toContain('the model is not installed');
    expect(q(el, 'cast-models-note')).toBeTruthy();
  });

  it('draws with the text and the model that were chosen, shows the model that drew it and keeps it for drawing again', async () => {
    const { fixture, el, port } = await open(withTreatment);
    const draw = vi.spyOn(port, 'drawReference');
    const evan = card(el, 'Evan');
    await type(fixture, inside(evan, 'cast-prompt') as HTMLTextAreaElement, 'an octopus in a sailor hat');
    await choose(fixture, inside(evan, 'cast-model') as HTMLSelectElement, 'ideogram-4.6-q4');
    inside(evan, 'cast-draw').click();
    await settle(fixture);
    expect(draw).toHaveBeenCalledWith(SONG, 'Evan', { prompt: 'an octopus in a sailor hat', model: 'ideogram-4.6-q4' });
    expect(inside(card(el, 'Evan'), 'cast-model-badge').textContent).toContain('Drawn with Ideogram 4.6 Q4');
    expect((inside(card(el, 'Evan'), 'cast-model') as HTMLSelectElement).value).toBe('ideogram-4.6-q4');
    inside(card(el, 'Evan'), 'cast-draw').click();
    await settle(fixture);
    expect(draw).toHaveBeenLastCalledWith(SONG, 'Evan', { model: 'ideogram-4.6-q4' });
  });

  it('sends nothing new when the person only presses Draw', async () => {
    const { fixture, el, port } = await open(withTreatment);
    const draw = vi.spyOn(port, 'drawReference');
    inside(card(el, 'Mara'), 'cast-draw').click();
    await settle(fixture);
    expect(draw).toHaveBeenCalledWith(SONG, 'Mara', {});
    expect(q(el, 'cast-model-badge')).toBeTruthy();
  });

  it('says the server\'s words under the refusal of a model and keeps what was typed and the picture', async () => {
    const { fixture, el, store } = await open(withTreatment);
    inside(card(el, 'Evan'), 'cast-draw').click();
    await settle(fixture);
    const before = store.treatment()!.cast[0].reference;
    const evan = card(el, 'Evan');
    await type(fixture, inside(evan, 'cast-prompt') as HTMLTextAreaElement, 'an octopus');
    const select = inside(evan, 'cast-model') as HTMLSelectElement;
    select.value = 'qwen-image-edit-q4';
    store.setCastModel('Evan', 'qwen-image-edit-q4');
    inside(evan, 'cast-draw').click();
    await settle(fixture);
    expect(q(el, 'videoclip-failure')?.textContent).toContain('cannot draw now');
    expect((inside(card(el, 'Evan'), 'cast-prompt') as HTMLTextAreaElement).value).toBe('an octopus');
    expect(store.treatment()!.cast[0].reference).toBe(before);
  });

  it('does not take the approval back by typing, and disables the box and the select while a picture is drawn', async () => {
    const { fixture, el, store } = await open(withTreatment);
    inside(card(el, 'Evan'), 'cast-draw').click();
    inside(card(el, 'Mara'), 'cast-draw').click();
    await settle(fixture);
    inside(el, 'cast-approve').click();
    await settle(fixture);
    expect(q(el, 'cast-state')?.textContent).toContain('Cast approved');
    await type(fixture, inside(card(el, 'Evan'), 'cast-prompt') as HTMLTextAreaElement, 'an octopus');
    expect(q(el, 'cast-state')?.textContent).toContain('Cast approved');
    store.busy.set('draw:Evan');
    await settle(fixture);
    expect((inside(card(el, 'Evan'), 'cast-prompt') as HTMLTextAreaElement).disabled).toBe(true);
    expect((inside(card(el, 'Evan'), 'cast-model') as HTMLSelectElement).disabled).toBe(true);
  });

  it('has no select, and draws with the box alone, when the server lists no model', async () => {
    const { fixture, el, store } = await open(withTreatment);
    store.castModels.set([]);
    await settle(fixture);
    expect(q(el, 'cast-model')).toBeNull();
    expect(q(el, 'cast-models-note')).toBeNull();
    expect(q(el, 'cast-prompt')).toBeTruthy();
  });
});

