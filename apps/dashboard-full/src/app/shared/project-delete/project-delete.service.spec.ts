import { TestBed } from '@angular/core/testing';
import { ConfirmService } from '@lab/confirm-ui';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { ProjectsStore } from '../../core/projects.store';
import { ProjectDeleteService } from './project-delete.service';

describe('ProjectDeleteService', () => {
  let answer: boolean | undefined;
  let asked: { title: string; message: string; confirmLabel: string; destructive?: boolean } | undefined;
  const remove = vi.fn<(id: string, kind?: string) => Promise<void>>();
  const snack = vi.fn();

  function service(): ProjectDeleteService {
    TestBed.resetTestingModule();
    asked = undefined;
    remove.mockReset();
    remove.mockResolvedValue(undefined);
    snack.mockReset();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ConfirmService,
          useValue: {
            ask: (request: { question: string; detail?: string; lost?: string[]; confirmLabel: string }) => {
              asked = { title: request.question, message: [request.detail ?? '', ...(request.lost ?? [])].join(' '), confirmLabel: request.confirmLabel, destructive: true };
              return Promise.resolve({ confirmed: answer, option: false });
            },
          },
        },
        { provide: ProjectsStore, useValue: { remove } },
        { provide: MatSnackBar, useValue: { open: snack } },
      ],
    });
    return TestBed.inject(ProjectDeleteService);
  }

  it('asks first, naming the project and what goes with it, and deletes only after a yes', async () => {
    answer = true;
    const deleted = await service().confirmAndDelete({ id: 'demo' });
    expect(deleted).toBe(true);
    expect(asked?.title).toContain('demo');
    expect(asked?.message).toContain('scenes.yaml');
    expect(asked?.message).toContain('cache/');
    expect(asked?.message).toContain('out/');
    expect(asked?.destructive).toBe(true);
    expect(remove).toHaveBeenCalledWith('demo', undefined);
  });

  it('does nothing when the person cancels', async () => {
    answer = false;
    expect(await service().confirmAndDelete({ id: 'demo' })).toBe(false);
    expect(remove).not.toHaveBeenCalled();
    answer = undefined;
    expect(await service().confirmAndDelete({ id: 'demo' })).toBe(false);
    expect(remove).not.toHaveBeenCalled();
  });

  it('throws the refusal of a project again (the interceptor has told the person) and says nothing itself', async () => {
    answer = true;
    const s = service();
    remove.mockRejectedValue({ error: { error: { message: 'active run run-1' } } });
    await expect(s.confirmAndDelete({ id: 'demo' })).rejects.toMatchObject({ error: { error: { message: 'active run run-1' } } });
    expect(snack).not.toHaveBeenCalled();
  });

  it('asks about an animation with its own words, deletes it by its kind and says the server\'s reason when it refuses', async () => {
    answer = true;
    const s = service();
    await s.confirmAndDelete({ id: 'demo' });
    const projectAsk = asked!;
    expect(await s.confirmAndDelete({ id: 'sample-piece', kind: 'music_motion' })).toBe(true);
    // The words of an animation are not the project's (no scenes.yaml, tmp/ or out/), and its button says what it does.
    expect(asked?.title).toContain('sample-piece');
    expect(asked?.message).not.toContain('scenes.yaml');
    expect(asked?.confirmLabel).not.toBe(projectAsk.confirmLabel);
    expect(remove).toHaveBeenLastCalledWith('sample-piece', 'music_motion');
    remove.mockRejectedValue({ error: { error: { message: 'piece is being drawn' } } });
    expect(await s.confirmAndDelete({ id: 'sample-piece', kind: 'music_motion' })).toBe(false);
    expect(snack).toHaveBeenCalledWith('piece is being drawn', expect.any(String), expect.anything());
    remove.mockRejectedValue(new Error('no body'));
    expect(await s.confirmAndDelete({ id: 'sample-piece', kind: 'music_motion' })).toBe(false);
    const said = snack.mock.lastCall?.[0] as string;
    expect(said.length).toBeGreaterThan(0);
    expect(said).not.toBe('piece is being drawn');
  });
});
