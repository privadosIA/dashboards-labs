import { TestBed } from '@angular/core/testing';

import { FileDropService } from './file-drop.service';

describe('FileDropService', () => {
  let drop: FileDropService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    drop = TestBed.inject(FileDropService);
    drop.start();
    drop.start(); // starting twice listens once
  });

  const event = (type: string, files: File[] | null, target: EventTarget = window) => {
    const transfer = { types: files ? ['Files'] : ['text/plain'], files, dropEffect: 'copy' } as unknown as DataTransfer;
    const e = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(e, 'dataTransfer', { value: transfer });
    target.dispatchEvent(e);
    return e;
  };
  const picture = new File([new Uint8Array([1])], 'cat.png', { type: 'image/png' });

  it('a file dropped on the window opens nothing: the browser is kept from showing it and the pointer says it cannot be dropped', () => {
    const over = event('dragover', [picture]);
    expect([over.defaultPrevented, over.dataTransfer?.dropEffect]).toEqual([true, 'none']);
    expect(event('drop', [picture]).defaultPrevented).toBe(true);
  });

  it('ignores a drag that carries no file', () => {
    expect(event('dragover', null).defaultPrevented).toBe(false);
    expect(event('drop', null).defaultPrevented).toBe(false);
  });

  it('leaves a drop to the zone that took it, with the effect the zone chose', () => {
    const zone = document.createElement('div');
    zone.addEventListener('dragover', (e) => e.preventDefault());
    document.body.appendChild(zone);
    expect(event('dragover', [picture], zone).dataTransfer?.dropEffect).toBe('copy');
    zone.remove();
  });

  it('leaves a drop on a file input to the input', () => {
    const input = document.createElement('input');
    input.type = 'file';
    document.body.appendChild(input);
    expect(event('drop', [picture], input).defaultPrevented).toBe(false);
    input.remove();
  });

  it('stops listening when it is destroyed', () => {
    drop.ngOnDestroy();
    expect(event('drop', [picture]).defaultPrevented).toBe(false);
  });
});
