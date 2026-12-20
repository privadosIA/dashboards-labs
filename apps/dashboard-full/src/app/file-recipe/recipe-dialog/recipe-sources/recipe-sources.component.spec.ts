import { TestBed } from '@angular/core/testing';

import { RecipeSource } from '../../../core/api.models';
import { RecipeSourcesComponent } from './recipe-sources.component';

function mount(sources: RecipeSource[]) {
  const fixture = TestBed.createComponent(RecipeSourcesComponent);
  fixture.componentRef.setInput('sources', sources);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('RecipeSourcesComponent', () => {
  it('lists the song with its length and the start of its hash, says it cannot be downloaded and offers nothing to install', () => {
    const el = mount([{ kind: 'song', title: 'Mi canción', sha256: 'ab12cd34'.repeat(8), seconds: 31.5, state: 'bring' }]);
    const row = el.querySelector('[data-testid="recipe-source-0"]')!;
    expect(row.textContent).toContain('Mi canción');
    expect(row.textContent).toContain('31.5 s');
    expect(row.querySelector('[data-testid="recipe-source-hash"]')!.textContent).toContain('ab12cd34…');
    expect(row.querySelector('[data-testid="recipe-source-hash"]')!.getAttribute('title')).toHaveLength(64);
    expect(row.querySelector('[data-testid="recipe-source-bring"]')!.textContent).toContain('no se puede descargar');
    expect(row.querySelector('a, button')).toBeNull();
  });

  it('writes a long song as minutes and seconds, and copes with a source that says little', () => {
    const el = mount([{ kind: 'song', title: 'Larga', seconds: 125, state: 'bring' }, { kind: 'other', state: 'bring' }]);
    expect(el.querySelector('[data-testid="recipe-source-0"]')!.textContent).toContain('2:05');
    expect(el.querySelector('[data-testid="recipe-source-0"] [data-testid="recipe-source-hash"]')).toBeNull();
    expect(el.querySelector('[data-testid="recipe-source-1"]')!.textContent).toContain('no se puede descargar');
  });

  it('draws a video like a song: its own icon, its hash and the sentence that it cannot be downloaded', () => {
    const el = mount([{ kind: 'video', title: 'banda.mp4', sha256: 'ef56ab78'.repeat(8), seconds: 40, state: 'bring' }]);
    const row = el.querySelector('[data-testid="recipe-source-0"]')!;
    expect(row.querySelector('mat-icon')!.textContent).toContain('movie');
    expect(row.querySelector('[data-testid="recipe-source-hash"]')!.textContent).toContain('ef56ab78…');
    expect(row.querySelector('[data-testid="recipe-source-bring"]')!.textContent).toContain('Este vídeo no se puede descargar');
    expect(row.querySelector('a, button')).toBeNull();
  });
});
