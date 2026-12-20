import { TestBed } from '@angular/core/testing';

import { FileDropService } from './file-drop.service';
import { FileRecipeService } from './file-recipe.service';

describe('FileDropService', () => {
  const open = vi.fn();
  let drop: FileDropService;

  beforeEach(() => {
    open.mockClear();
    TestBed.configureTestingModule({ providers: [{ provide: FileRecipeService, useValue: { open } }] });
    drop = TestBed.inject(FileDropService);
    drop.start();
    drop.start(); // starting twice listens once
  });

  const event = (type: string, files: File[] | null, target: EventTarget = window) => {
    const transfer = { types: files ? ['Files'] : ['text/plain'], files, dropEffect: 'none' } as unknown as DataTransfer;
    const e = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(e, 'dataTransfer', { value: transfer });
    target.dispatchEvent(e);
    return e;
  };
  const picture = new File([new Uint8Array([1])], 'cat.png', { type: 'image/png' });

  it('shows the overlay while a file is dragged over the window, and opens the first file that is dropped', () => {
    const over = event('dragover', [picture]);
    expect(over.defaultPrevented).toBe(true);
    expect(drop.dragging()).toBe(true);
    const second = new File([new Uint8Array([2])], 'dog.png');
    event('drop', [picture, second]);
    expect(drop.dragging()).toBe(false);
    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(picture, 1);
  });

  it('opens a ComfyUI workflow .json dropped on the window like any other file', () => {
    const workflow = new File(['{}'], 'workflow.json', { type: 'application/json' });
    event('drop', [workflow]);
    expect(open).toHaveBeenCalledWith(workflow, 0);
  });

  it('ignores a drag that carries no file', () => {
    const over = event('dragover', null);
    expect(over.defaultPrevented).toBe(false);
    expect(drop.dragging()).toBe(false);
    event('drop', null);
    expect(open).not.toHaveBeenCalled();
  });

  it('leaves a drop to the zone that took it', () => {
    const zone = document.createElement('div');
    zone.addEventListener('dragover', (e) => e.preventDefault());
    zone.addEventListener('drop', (e) => e.preventDefault());
    document.body.appendChild(zone);
    event('dragover', [picture], zone);
    expect(drop.dragging()).toBe(false);
    event('drop', [picture], zone);
    expect(open).not.toHaveBeenCalled();
    zone.remove();
  });

  it('leaves a drop on a file input to the input', () => {
    const input = document.createElement('input');
    input.type = 'file';
    document.body.appendChild(input);
    event('drop', [picture], input);
    expect(open).not.toHaveBeenCalled();
    input.remove();
  });

  it('hides the overlay when the pointer leaves the window', () => {
    event('dragover', [picture]);
    expect(drop.dragging()).toBe(true);
    const leave = new Event('dragleave') as DragEvent;
    Object.defineProperty(leave, 'relatedTarget', { value: null });
    window.dispatchEvent(leave);
    expect(drop.dragging()).toBe(false);
  });
});
