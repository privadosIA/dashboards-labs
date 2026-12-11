import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditEngine } from '../../editor/quality-tiers';
import { EditEngineSelectComponent } from './edit-engine-select.component';

describe('EditEngineSelectComponent', () => {
  async function create(engines: EditEngine[], value: EditEngine | null = null): Promise<ComponentFixture<EditEngineSelectComponent>> {
    await TestBed.configureTestingModule({ imports: [EditEngineSelectComponent] }).compileComponents();
    const f = TestBed.createComponent(EditEngineSelectComponent);
    f.componentRef.setInput('engines', engines);
    f.componentRef.setInput('value', value);
    await f.whenStable();
    f.detectChanges();
    return f;
  }
  const q = (f: ComponentFixture<unknown>, id: string) => (f.nativeElement as HTMLElement).querySelector(`[data-testid="${id}"]`);

  it('asks which engine when both are installed, with the fast one selected and a line about each', async () => {
    const f = await create(['precise', 'fast']);
    expect(q(f, 'edit-engine-fast')).toBeTruthy();
    expect(q(f, 'edit-engine-precise')).toBeTruthy();
    expect(q(f, 'edit-engine-help')?.textContent).toContain('40 s');
    expect(q(f, 'edit-engine-fast')?.classList).toContain('mat-button-toggle-checked');
  });

  it('offers Ideogram first and selected by default when it is among the engines, saying its licence is not commercial', async () => {
    const f = await create(['fast', 'precise', 'ideogram']);
    expect(q(f, 'edit-engine-ideogram')?.classList).toContain('mat-button-toggle-checked');
    expect(q(f, 'edit-engine-fast')?.classList).not.toContain('mat-button-toggle-checked');
    const toggles = Array.from((f.nativeElement as HTMLElement).querySelectorAll('mat-button-toggle')).map((t) => t.getAttribute('data-testid'));
    expect(toggles).toEqual(['edit-engine-ideogram', 'edit-engine-fast', 'edit-engine-precise']);
    expect(q(f, 'edit-engine-help')?.textContent).toContain('no permite uso comercial');
  });

  it('shows the help of the engine in use', async () => {
    const f = await create(['fast', 'precise'], 'precise');
    expect(q(f, 'edit-engine-help')?.textContent).toContain('uso comercial');
  });

  it('only says which engine it is when there is one', async () => {
    const f = await create(['precise']);
    expect(q(f, 'edit-engine')).toBeNull();
    expect(q(f, 'edit-engine-single')?.textContent).toContain('Qwen-Image-Edit');
  });

  it('emits the engine picked', async () => {
    const f = await create(['fast', 'precise']);
    const picked: EditEngine[] = [];
    f.componentInstance.picked.subscribe((e) => picked.push(e));
    (q(f, 'edit-engine-precise')?.querySelector('button') as HTMLButtonElement).click();
    expect(picked).toEqual(['precise']);
  });

  it('says why an installed engine cannot run, with the reason as the server wrote it', async () => {
    const f = await create(['fast']);
    f.componentRef.setInput('unavailable', [{ engine: 'ideogram', reason: 'its licence (ideogram-non-commercial) is not accepted' }]);
    f.detectChanges();
    expect(q(f, 'edit-engine-unavailable-ideogram')?.textContent).toContain('its licence (ideogram-non-commercial) is not accepted');
    expect(q(f, 'edit-engine-unavailable-ideogram')?.textContent).toContain('Ideogram');
  });

  it('shows nothing about engines when none is unavailable', async () => {
    const f = await create(['fast']);
    expect((f.nativeElement as HTMLElement).querySelector('[data-testid^="edit-engine-unavailable"]')).toBeNull();
  });
});
