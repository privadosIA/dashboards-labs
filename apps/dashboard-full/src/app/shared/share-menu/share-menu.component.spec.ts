import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { ShareService } from '../../core/share.service';
import { ShareMenuComponent } from './share-menu.component';

function mount(over: { appearance?: 'icon' | 'stroked'; name?: string } = {}) {
  const share = vi.fn(() => Promise.resolve());
  TestBed.configureTestingModule({ providers: [{ provide: ShareService, useValue: { share, busy: () => null } }] });
  const fixture = TestBed.createComponent(ShareMenuComponent);
  fixture.componentRef.setInput('url', '/api/projects/p/artifacts/out/a.png?ticket=t');
  for (const [key, value] of Object.entries(over)) fixture.componentRef.setInput(key, value);
  fixture.componentRef.setInput('testid', 'sh');
  fixture.detectChanges();
  return { fixture, share };
}

async function open(fixture: ReturnType<typeof mount>['fixture']) {
  (fixture.nativeElement.querySelector('[data-testid=sh]') as HTMLElement).click();
  fixture.detectChanges();
  await fixture.whenStable();
}

describe('ShareMenuComponent', () => {
  afterEach(() => document.querySelectorAll('.cdk-overlay-container').forEach((c) => (c.innerHTML = '')));

  it('shares without the recipe first and, on request, with it', async () => {
    const { fixture, share } = mount();
    await open(fixture);
    (document.querySelector('[data-testid=sh-plain]') as HTMLElement).click();
    expect(share).toHaveBeenLastCalledWith('/api/projects/p/artifacts/out/a.png?ticket=t', undefined);
    await open(fixture);
    (document.querySelector('[data-testid=sh-recipe]') as HTMLElement).click();
    expect(share).toHaveBeenLastCalledWith('/api/projects/p/artifacts/out/a.png?ticket=t', undefined, true);
  });

  it('says in words which of the two keeps the recipe', async () => {
    const { fixture } = mount();
    await open(fixture);
    expect(document.querySelector('[data-testid=sh-plain]')?.textContent).toContain('sin su receta');
    expect(document.querySelector('[data-testid=sh-recipe]')?.textContent).toContain('con su receta');
  });

  it('is an icon button with a name for a screen reader', () => {
    expect(mount({ appearance: 'icon' }).fixture.nativeElement.querySelector('[data-testid=sh]').getAttribute('aria-label')).toBeTruthy();
  });

  it('or a labelled one', () => {
    expect(mount().fixture.nativeElement.querySelector('[data-testid=sh]').textContent).toContain('Compartir');
  });
});
