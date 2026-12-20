import { TestBed } from '@angular/core/testing';

import { RecipeInput } from '../../../core/api.models';
import { GivenPictures } from './place-inputs';
import { RecipeInputsComponent } from './recipe-inputs.component';

const picture = (name = 'cat.png', type = 'image/png', size = 4) => new File([new Uint8Array(size)], name, { type });

function mount(inputs: RecipeInput[]) {
  const fixture = TestBed.createComponent(RecipeInputsComponent);
  fixture.componentRef.setInput('inputs', inputs);
  let given: GivenPictures = {};
  fixture.componentInstance.pictures.subscribe((p) => (given = p));
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string, root: Element = el) => root.querySelector(`[data-testid="${id}"]`);
  /** Chooses a file in the picker of a card. */
  const choose = (index: number, file: File) => {
    const input = q('recipe-input-file', q(`recipe-input-${index}`) as Element) as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  return { fixture, el, q, choose, given: () => given };
}

describe('RecipeInputsComponent', () => {
  beforeAll(() => {
    URL.createObjectURL ??= () => 'blob:picture';
    URL.revokeObjectURL ??= () => undefined;
  });

  it('shows one card per picture with its role in words and the name the file recorded, and nothing given', () => {
    const m = mount([{ role: 'init_image', name: 'cat.png' }, { role: 'first_frame' }]);
    expect(m.q('recipe-input-0')?.textContent).toContain('Imagen de partida');
    expect(m.q('recipe-input-0')?.textContent).toContain('cat.png');
    expect(m.q('recipe-input-1')?.textContent).toContain('Primer fotograma');
    expect(m.el.querySelectorAll('[data-testid="recipe-input-zone"]')).toHaveLength(2);
    expect(m.q('recipe-inputs')?.textContent).toContain('Sin ellas');
    expect(m.given()).toEqual({});
  });

  it('keeps the picture chosen for a card, shows it, and takes it away when asked', () => {
    const m = mount([{ role: 'init_image' }, { role: 'last_frame' }]);
    const file = picture();
    m.choose(1, file);
    expect(m.given()).toEqual({ 1: file });
    const card = m.q('recipe-input-1') as Element;
    expect(m.q('recipe-input-given', card)?.textContent).toContain('cat.png');
    expect(m.q('recipe-input-zone', card)).toBeNull();
    expect(m.q('recipe-input-zone', m.q('recipe-input-0') as Element)).not.toBeNull();
    (m.q('recipe-input-remove', card) as HTMLButtonElement).click();
    m.fixture.detectChanges();
    expect(m.given()).toEqual({});
    expect(m.q('recipe-input-zone', card)).not.toBeNull();
  });

  it('does not take a file that is not a picture, nor one over 10 MB, and says why', () => {
    const m = mount([{ role: 'init_image' }]);
    m.choose(0, picture('notes.txt', 'text/plain'));
    expect(m.given()).toEqual({});
    expect(m.q('recipe-input-error')?.textContent).toContain('PNG');
    m.choose(0, picture('big.png', 'image/png', 10 * 1024 * 1024 + 1));
    expect(m.given()).toEqual({});
    expect(m.q('recipe-input-error')?.textContent).toContain('10 MB');
  });

  it('says that a role with no field in a scene is only uploaded', () => {
    const m = mount([{ role: 'reference' }]);
    expect(m.q('recipe-input-unplaced')).not.toBeNull();
    expect(mount([{ role: 'init_image' }]).q('recipe-input-unplaced')).toBeNull();
  });
});
