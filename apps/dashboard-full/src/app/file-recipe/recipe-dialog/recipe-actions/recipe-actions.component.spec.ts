import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { LabWindowService } from '@lab/window-ui';
import { Router, provideRouter } from '@angular/router';
import { TicketService } from '@lab/server-connection';
import { of } from 'rxjs';

import type { FileRecipe } from '../../../core/api.models';
import { ProjectsStore } from '../../../core/projects.store';
import { ImportWizardComponent } from '../../../projects/import-wizard/import-wizard.component';
import { RecipeActionsComponent } from './recipe-actions.component';

const made: FileRecipe = { source: 'veritmo', kind: 'picture', models: [], differs: false, recipe: { project: 'gato' }, again: 'project: gato\nscenes: []\n', dataset: '[["a","b","","c"]]' };

describe('RecipeActionsComponent', () => {
  const load = vi.fn();
  const open = vi.fn();
  const left = vi.fn();

  function mount(recipe: FileRecipe) {
    load.mockReset().mockResolvedValue(undefined);
    open.mockReset();
    left.mockReset();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: TicketService, useValue: { withTicket: (u: string) => u } },
        { provide: ProjectsStore, useValue: { load } },
        { provide: LabWindowService, useValue: { open } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(RecipeActionsComponent);
    fixture.componentRef.setInput('recipe', recipe);
    fixture.componentRef.setInput('fileName', 'cat.png');
    fixture.componentInstance.leave.subscribe(left);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const q = <T extends HTMLElement>(id: string) => el.querySelector(`[data-testid=${id}]`) as T | null;
    const settle = async () => {
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, http, q, navigate, settle };
  }
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('asks for a name, suggested from the recipe, and creates the project from `again`, then opens it', async () => {
    const { fixture, http, q, navigate, settle } = mount(made);
    q('recipe-again')!.click();
    fixture.detectChanges();
    expect((q('recipe-name-input') as HTMLInputElement).value).toBe('gato');
    q('recipe-create')!.click();
    const req = http.expectOne('/api/import/confirm');
    expect(req.request.body).toEqual({ id: 'gato', yaml: made.again });
    req.flush({ id: 'gato' });
    await settle();
    expect(load).toHaveBeenCalled();
    expect(left).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/projects', 'gato', 'editor']);
  });

  it('keeps the name open and says it is taken on a 409', async () => {
    const { fixture, http, q, navigate, settle } = mount(made);
    q('recipe-again')!.click();
    fixture.detectChanges();
    q('recipe-create')!.click();
    http.expectOne('/api/import/confirm').flush({ error: { message: 'exists' } }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(q('recipe-taken')).not.toBeNull();
    expect(q('recipe-name-input')).not.toBeNull();
    expect(navigate).not.toHaveBeenCalled();
    expect(left).not.toHaveBeenCalled();
  });

  it('does not send a name the server would refuse', () => {
    const { fixture, http, q } = mount(made);
    q('recipe-again')!.click();
    fixture.detectChanges();
    const input = q<HTMLInputElement>('recipe-name-input')!;
    input.value = '../bad';
    input.dispatchEvent(new Event('input'));
    q('recipe-create')!.click();
    http.expectNone('/api/import/confirm');
  });

  it('disables making it again with the server\'s reason while the dataset entry is still offered', () => {
    const { q } = mount({ ...made, again: '', refused: 'the model needs the licence minimax-h3-community' });
    expect((q('recipe-again') as HTMLButtonElement).disabled).toBe(true);
    expect(q('recipe-refused')?.textContent).toContain('minimax-h3-community');
    expect((q('recipe-entry') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says plainly that a kind of file cannot be made again when the server gave no reason', () => {
    const { q } = mount({ ...made, again: '' });
    expect(q('recipe-refused')?.textContent).toContain('no se puede rehacer');
  });

  it('sends the dataset entry to the preview as images for a picture and opens the wizard on its report', async () => {
    const { http, q, navigate, settle } = mount(made);
    open.mockReturnValue({ afterClosed: () => of({ id: 'gato', mode: 'video' }) });
    q('recipe-entry')!.click();
    const req = http.expectOne('/api/import/preview');
    expect(req.request.body).toMatchObject({ content: made.dataset, project: 'gato', output_mode: 'images' });
    const preview = { yaml: 'y', report: '', entries: [], imported: 1, silent: 0, rejected: 0 };
    req.flush(preview);
    await settle();
    expect(open.mock.calls[0][0]).toBe(ImportWizardComponent);
    expect(open.mock.calls[0][1].data).toMatchObject({ content: made.dataset, projectId: 'gato', preview, outputMode: 'images' });
    expect(left).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/projects', 'gato', 'editor']);
  });

  it('asks for video for a clip, and does nothing more when the wizard is closed without creating', async () => {
    const { http, q, navigate, settle } = mount({ ...made, kind: 'clip' });
    open.mockReturnValue({ afterClosed: () => of(undefined) });
    q('recipe-entry')!.click();
    const req = http.expectOne('/api/import/preview');
    expect(req.request.body.output_mode).toBe('video');
    req.flush({ yaml: 'y', report: '', entries: [], imported: 1, silent: 0, rejected: 0 });
    await settle();
    expect(navigate).not.toHaveBeenCalled();
  });
});
