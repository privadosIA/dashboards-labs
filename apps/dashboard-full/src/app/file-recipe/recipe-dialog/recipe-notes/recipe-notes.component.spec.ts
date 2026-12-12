import { TestBed } from '@angular/core/testing';

import type { FileRecipe } from '../../../core/api.models';
import { RecipeNotesComponent } from './recipe-notes.component';

function mount(recipe: Partial<FileRecipe>) {
  const fixture = TestBed.createComponent(RecipeNotesComponent);
  fixture.componentRef.setInput('recipe', { source: 'veritmo', kind: 'picture', models: [], differs: false, ...recipe });
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return (testid: string) => el.querySelector(`[data-testid=${testid}]`);
}

describe('RecipeNotesComponent', () => {
  it('lists what will differ and the pictures to give for a ComfyUI file', () => {
    const q = mount({ source: 'comfyui', differs: true, report: ['ControlNet is left out', 'Upscale is left out', 'Scheduler is the default'], inputs: [{ role: 'init_image', name: 'cat.png' }] });
    expect(q('recipe-differs')?.textContent).toContain('ComfyUI');
    expect(q('recipe-report')?.querySelectorAll('li').length).toBe(3);
    expect(q('recipe-inputs')?.textContent).toContain('cat.png');
    expect(q('recipe-inputs')?.textContent).toContain('init_image');
  });

  it('says only the notice when it differs and there is no report', () => {
    const q = mount({ differs: true });
    expect(q('recipe-differs')).not.toBeNull();
    expect(q('recipe-report')).toBeNull();
  });

  it('says that a Veritmo file made from a picture needs it', () => {
    const q = mount({ kind: 'clip', differs: true, inputs: [{ role: 'first_frame' }] });
    expect(q('recipe-inputs')?.textContent).toContain('first_frame');
    expect(q('recipe-inputs')?.textContent).toContain('Sin ellas');
  });

  it('draws nothing for a clean Veritmo file', () => {
    const q = mount({});
    expect(q('recipe-notes')).toBeNull();
  });
});
