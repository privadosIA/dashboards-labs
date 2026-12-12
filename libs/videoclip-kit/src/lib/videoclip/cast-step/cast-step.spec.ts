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
    (all(el, 'cast-draw')[0]).click();
    await settle(fixture);
    expect((q(el, 'cast-picture') as HTMLImageElement).src).not.toBe(first);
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
