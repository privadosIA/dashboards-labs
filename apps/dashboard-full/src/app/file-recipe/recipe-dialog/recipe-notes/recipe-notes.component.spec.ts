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
  it('lists what will differ for a ComfyUI file, and leaves the pictures to their cards', () => {
    const q = mount({ source: 'comfyui', differs: true, report: ['ControlNet is left out', 'Upscale is left out', 'Scheduler is the default'], inputs: [{ role: 'init_image', name: 'cat.png' }] });
    expect(q('recipe-differs')?.textContent).toContain('ComfyUI');
    expect(q('recipe-report')?.querySelectorAll('li').length).toBe(3);
    // the pictures have their own cards (recipe-inputs/)
    expect(q('recipe-inputs')).toBeNull();
  });

  it('says only the notice when it differs and there is no report', () => {
    const q = mount({ differs: true });
    expect(q('recipe-differs')).not.toBeNull();
    expect(q('recipe-report')).toBeNull();
  });

  it('draws nothing for a clean Veritmo file', () => {
    const q = mount({});
    expect(q('recipe-notes')).toBeNull();
  });

  it('lists the notes of the server as it wrote them, and nothing when it wrote none', () => {
    const q = mount({ notes: ['gave the path of 2 models', 'the LTX 2.3 engine is not installed'] });
    expect(Array.from(q('recipe-plan-notes')!.querySelectorAll('li')).map((li) => li.textContent)).toEqual(['gave the path of 2 models', 'the LTX 2.3 engine is not installed']);
    expect(mount({})('recipe-plan-notes')).toBeNull();
  });
});

