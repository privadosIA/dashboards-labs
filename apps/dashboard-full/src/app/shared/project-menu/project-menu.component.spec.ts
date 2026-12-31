import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { ProjectsStore } from '../../core/projects.store';
import { ProjectDeleteService } from '../project-delete/project-delete.service';
import { ProjectMenuComponent } from './project-menu.component';

@Component({ imports: [ProjectMenuComponent], template: '<app-project-menu projectId="demo" />' })
class HostComponent {}

describe('ProjectMenuComponent', () => {
  const confirmAndDelete = vi.fn<(p: { id: string; kind?: string }) => Promise<boolean>>();
  const open = vi.fn();
  let navigate: ReturnType<typeof vi.spyOn>;
  let projects: { id: string; kind?: string }[];

  async function create() {
    projects = [];
    confirmAndDelete.mockReset();
    open.mockReset();
    TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [
        provideRouter([]),
        { provide: ProjectDeleteService, useValue: { confirmAndDelete } },
        { provide: ProjectsStore, useValue: { projects: () => projects } },
        { provide: MatSnackBar, useValue: { open } },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  }

  const button = (f: { nativeElement: unknown }) => (f.nativeElement as HTMLElement).querySelector('[data-testid="project-delete"]') as HTMLButtonElement;

  afterEach(() => {
    document.querySelectorAll('.cdk-overlay-container > *').forEach((e) => e.remove());
  });

  it('is a plain Delete button, with its word and its icon, that asks nothing until it is pressed', async () => {
    const f = await create();
    expect(button(f).tagName).toBe('BUTTON');
    expect(button(f).textContent).toContain('Borrar');
    expect(button(f).querySelector('mat-icon')?.textContent).toContain('delete');
    expect(document.querySelector('.mat-mdc-menu-item')).toBeNull();
    expect(confirmAndDelete).not.toHaveBeenCalled();
  });

  it('deletes through the shared operation, goes to the list and says the project was deleted', async () => {
    const f = await create();
    confirmAndDelete.mockResolvedValue(true);
    button(f).click();
    await f.whenStable();
    expect(confirmAndDelete).toHaveBeenCalledWith({ id: 'demo', kind: undefined });
    expect(navigate).toHaveBeenCalledWith(['/projects']);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][0]).toContain('demo');
    expect(navigate.mock.invocationCallOrder[0]).toBeLessThan(open.mock.invocationCallOrder[0]);
  });

  it('passes the kind of the project when the list was read', async () => {
    const f = await create();
    projects = [{ id: 'demo', kind: 'generation' }];
    confirmAndDelete.mockResolvedValue(false);
    button(f).click();
    await f.whenStable();
    expect(confirmAndDelete).toHaveBeenCalledWith({ id: 'demo', kind: 'generation' });
  });

  it('stays where it is when the person cancels', async () => {
    const f = await create();
    confirmAndDelete.mockResolvedValue(false);
    button(f).click();
    await f.whenStable();
    expect(navigate).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it('stays where it is when the server refuses, and leaves the saying of the reason to the notice that already shows it', async () => {
    const f = await create();
    confirmAndDelete.mockRejectedValue({ error: { error: { message: 'active run run-1' } } });
    button(f).click();
    await f.whenStable();
    expect(navigate).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });
});
