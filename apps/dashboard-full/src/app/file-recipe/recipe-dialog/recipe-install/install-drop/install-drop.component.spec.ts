import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TicketService } from '@lab/server-connection';

import { ImportInstallUnresolved } from '../../../../core/api.models';
import { InstallDropComponent } from './install-drop.component';

const entries: ImportInstallUnresolved[] = [
  { file: 'private-style.safetensors', role: 'lora', sha256: 'ab', reason: 'it is not in the catalog and has no address: give the file', action: 'drop' },
  { file: 'old.ckpt', role: 'lora', reason: 'a pickled file is never installed', action: 'none' },
];

function mount() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: TicketService, useValue: { withTicket: (u: string) => u } }] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(InstallDropComponent);
  fixture.componentRef.setInput('installId', 'plan-1');
  fixture.componentRef.setInput('entries', entries);
  const given = vi.fn();
  const expired = vi.fn();
  fixture.componentInstance.given.subscribe(given);
  fixture.componentInstance.expired.subscribe(expired);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { fixture, http, el, given, expired, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) };
}

const dropEvent = (type: string, files: File[] = []) => {
  const e = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
  Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files, dropEffect: 'none' } });
  return e;
};
const lora = () => new File([new Uint8Array(4)], 'private-style.safetensors');

describe('InstallDropComponent', () => {
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('gives a zone to what can be dropped and only the reason to what is refused', () => {
    const { q } = mount();
    expect(q('install-unresolved-private-style.safetensors')?.querySelector('[data-testid="install-drop-zone"]')).not.toBeNull();
    expect(q('install-unresolved-old.ckpt')?.querySelector('button')).toBeNull();
    expect(q('install-unresolved-old.ckpt')?.textContent).toContain('a pickled file is never installed');
    expect(q('install-unresolved-none')).not.toBeNull();
  });

  it('takes the drop itself so the window does not open the file as a recipe', () => {
    const { q, http } = mount();
    const zone = q('install-drop-zone') as HTMLElement;
    const over = dropEvent('dragover');
    zone.dispatchEvent(over);
    expect(over.defaultPrevented).toBe(true);
    const drop = dropEvent('drop', [lora()]);
    const reachedWindow = vi.fn();
    document.addEventListener('drop', reachedWindow);
    zone.dispatchEvent(drop);
    document.removeEventListener('drop', reachedWindow);
    expect(drop.defaultPrevented).toBe(true);
    expect(reachedWindow).not.toHaveBeenCalled();
    http.expectOne((r) => r.url === '/api/import/drop').flush({ name: 'private-style.safetensors', sha256: 'ab' });
  });

  it('sends the dropped file as an octet-stream with the plan, and asks to read the file again on success', () => {
    const { q, http, given, fixture } = mount();
    (q('install-drop-zone') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    fixture.detectChanges();
    expect(q('install-drop-progress')).not.toBeNull();
    const req = http.expectOne((r) => r.url === '/api/import/drop');
    expect(req.request.params.get('install_id')).toBe('plan-1');
    expect(req.request.headers.get('Content-Type')).toBe('application/octet-stream');
    req.flush({ name: 'private-style.safetensors', sha256: 'ab' });
    fixture.detectChanges();
    expect(given).toHaveBeenCalledTimes(1);
    expect(q('install-drop-progress')).toBeNull();
  });

  it('sends the file chosen with the button', () => {
    const { q, http, given } = mount();
    const input = q('install-drop-input') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [lora()] });
    input.dispatchEvent(new Event('change'));
    http.expectOne((r) => r.url === '/api/import/drop').flush({});
    expect(given).toHaveBeenCalled();
  });

  it('says in words that it is not the model the file was made with on a 422, and changes nothing else', () => {
    const { q, http, given, fixture } = mount();
    (q('install-drop-zone') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    http.expectOne((r) => r.url === '/api/import/drop').flush({ error: { message: 'sha mismatch' } }, { status: 422, statusText: 'x' });
    fixture.detectChanges();
    expect(q('install-drop-error')?.textContent).toContain('no es el modelo');
    expect(given).not.toHaveBeenCalled();
    expect(q('install-drop-zone')).not.toBeNull();
  });

  it('tells the parent the plan expired on a 404', () => {
    const { q, http, expired, fixture } = mount();
    (q('install-drop-zone') as HTMLElement).dispatchEvent(dropEvent('drop', [lora()]));
    http.expectOne((r) => r.url === '/api/import/drop').flush({}, { status: 404, statusText: 'x' });
    fixture.detectChanges();
    expect(expired).toHaveBeenCalledTimes(1);
    expect(q('install-drop-error')?.textContent).toContain('caducado');
  });

  it('ignores a drag that carries no file', () => {
    const { q } = mount();
    const e = new Event('dragover', { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(e, 'dataTransfer', { value: { types: ['text/plain'], files: [] } });
    (q('install-drop-zone') as HTMLElement).dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });
});
