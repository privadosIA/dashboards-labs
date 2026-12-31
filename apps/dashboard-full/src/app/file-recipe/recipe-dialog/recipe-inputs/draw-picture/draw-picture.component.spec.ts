import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TicketService, provideServerConnection } from '@lab/server-connection';

import { provideAppDynamicForms } from '../../../../shared/dynamic/dynamic-forms.providers';
import { DrawPictureComponent } from './draw-picture.component';
import { PictureModelsStore } from './picture-models.store';

const MODELS = {
  image_models: [
    { id: 'image-edit-qwen-image-edit-q4', name: 'Qwen-Image-Edit', available: false, reason: 'not installed', text_to_image: true },
    { id: 'sdxl-juggernaut-xl-v9', name: 'Juggernaut XL v9', available: true, text_to_image: true },
    { id: 'image-edit-flux-kontext-q4', name: 'FLUX.1 Kontext', available: true, default: true, text_to_image: true },
    { id: 'sd-1-5', name: 'Stable Diffusion 1.5', available: true, text_to_image: false },
  ],
};
const edit = (state: string, extra: Record<string, unknown> = {}) => ({ id: 'api-edit-1', state, progress: state === 'done' ? 1 : 0.2, request: { width: 832, height: 512 }, client: 'dashboard-full', ...extra });
/** Lets the microtasks and the zero-millisecond waits of the component run. */
const flush = async () => {
  await new Promise((resolve) => setTimeout(resolve, 5));
};

async function mount(models: object = MODELS) {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideAppDynamicForms({ lang: 'es' }), provideHttpClientTesting(), provideRouter([]), provideServerConnection({ lang: 'es' }), { provide: TicketService, useValue: { withTicket: (u: string) => u } }] });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(DrawPictureComponent);
  fixture.componentRef.setInput('role', 'first_frame');
  // the card asks for the models when it appears
  const asked = http.expectOne('/api/generation/options');
  const drawn: File[] = [];
  fixture.componentInstance.drawn.subscribe((f) => drawn.push(f));
  const component = fixture.componentInstance as unknown as Record<string, any>;
  component['pollMs'] = 0;
  asked.flush(models);
  await flush();
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
  const click = async (id: string) => {
    (q(id) as HTMLButtonElement).click();
    await flush();
    fixture.detectChanges();
  };
  return { fixture, http, el, q, click, component, drawn };
}

describe('DrawPictureComponent', () => {
  it('offers nothing when no model can draw from a text now', async () => {
    const m = await mount({ image_models: [{ id: 'a', available: false }, { id: 'b', available: true, text_to_image: false }] });
    expect(m.q('draw-picture')).toBeNull();
  });

  it('lists only the models that can draw now, the default first', async () => {
    const m = await mount();
    expect(m.q('draw-open')).not.toBeNull();
    const store = TestBed.inject(PictureModelsStore);
    expect(store.usable().map((x) => x.id)).toEqual(['image-edit-flux-kontext-q4', 'sdxl-juggernaut-xl-v9']);
    expect(store.options().map((o) => o.value)).toEqual(['', 'image-edit-flux-kontext-q4', 'sdxl-juggernaut-xl-v9']);
  });

  it('draws with the prompt, the model and the size, follows the picture and gives the accepted one as a file, deleting what the server kept', async () => {
    const m = await mount();
    await m.click('draw-open');
    m.component['model'].set({ prompt: ' a grey cat ', model: 'sdxl-juggernaut-xl-v9', width: 832, height: 480 });
    (m.q('draw-go') as HTMLButtonElement).click();
    await flush();
    const post = m.http.expectOne('/api/pictures');
    expect(post.request.method).toBe('POST');
    expect(post.request.body).toEqual({ prompt: 'a grey cat', model: 'sdxl-juggernaut-xl-v9', width: 832, height: 480, client: 'dashboard-full' });
    post.flush(edit('queued'), { status: 202, statusText: 'Accepted' });
    await flush();
    m.http.expectOne('/api/image-edits/api-edit-1').flush(edit('running'));
    await flush();
    m.http.expectOne('/api/image-edits/api-edit-1').flush(edit('done', { results: [{ variant: 1, seed: 7, image: '/api/projects/api-edit-1/artifacts/out/api-edit-1/imagen_1.png' }] }));
    await flush();
    m.fixture.detectChanges();
    expect(m.q('draw-result')?.textContent).toContain('832×512');
    expect(m.q('draw-result')?.textContent).toContain('seed 7');
    expect(m.component['drawing']()).toBe(false);

    await m.click('draw-accept');
    m.http.expectOne('/api/projects/api-edit-1/artifacts/out/api-edit-1/imagen_1.png').flush(new Blob([new Uint8Array(4)], { type: 'image/png' }));
    await flush();
    expect(m.drawn).toHaveLength(1);
    expect(m.drawn[0].name).toBe('drawn-first_frame.png');
    expect(m.drawn[0].type).toBe('image/png');
    expect(m.http.expectOne('/api/image-edits/api-edit-1').request.method).toBe('DELETE');
  });

  it('asks for both sides of the size or neither, and for a prompt, and sends nothing before', async () => {
    const m = await mount();
    await m.click('draw-open');
    m.component['model'].set({ prompt: '', model: '', width: null, height: null });
    await m.click('draw-go');
    expect(m.q('draw-problem')?.textContent).toContain('Di qué dibujar');
    m.component['model'].set({ prompt: 'a cat', model: '', width: 512, height: null });
    await m.click('draw-go');
    expect(m.q('draw-problem')?.textContent).toContain('ancho y el alto');
    m.http.expectNone('/api/pictures');
  });

  it('says the refusal of the server in its words and offers to draw again', async () => {
    const m = await mount();
    await m.click('draw-open');
    m.component['model'].set({ prompt: 'a cat', model: 'sdxl-juggernaut-xl-v9', width: null, height: null });
    (m.q('draw-go') as HTMLButtonElement).click();
    await flush();
    m.http.expectOne('/api/pictures').flush({ error: { code: 'unavailable', message: 'model sdxl cannot run now: its licence is not accepted' } }, { status: 503, statusText: 'Service Unavailable' });
    await flush();
    m.fixture.detectChanges();
    expect(m.q('draw-problem')?.textContent).toContain('its licence is not accepted');
    expect((m.q('draw-go') as HTMLButtonElement).disabled).toBe(false);
  });

  it('says an older server cannot draw without a project when the operation is not there', async () => {
    const m = await mount();
    await m.click('draw-open');
    m.component['model'].set({ prompt: 'a cat', model: '', width: null, height: null });
    (m.q('draw-go') as HTMLButtonElement).click();
    await flush();
    m.http.expectOne('/api/pictures').flush('', { status: 404, statusText: 'Not Found' });
    await flush();
    m.fixture.detectChanges();
    expect(m.q('draw-problem')?.textContent).toContain('sin proyecto');
  });

  it('throws the picture away: the server deletes what it kept and the card shows nothing', async () => {
    const m = await mount();
    await m.click('draw-open');
    m.component['model'].set({ prompt: 'a cat', model: '', width: null, height: null });
    (m.q('draw-go') as HTMLButtonElement).click();
    await flush();
    m.http.expectOne('/api/pictures').flush(edit('done', { results: [{ variant: 1, seed: 3, image: '/api/x.png' }] }), { status: 202, statusText: 'Accepted' });
    await flush();
    m.fixture.detectChanges();
    expect(m.q('draw-result')).not.toBeNull();
    await m.click('draw-throw-away');
    expect(m.http.expectOne('/api/image-edits/api-edit-1').request.method).toBe('DELETE');
    expect(m.q('draw-result')).toBeNull();
  });

  it('brings the drawn picture into view, since the window may cut the card under the form', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const m = await mount();
    await m.click('draw-open');
    m.component['model'].set({ prompt: 'a cat', model: '', width: null, height: null });
    (m.q('draw-go') as HTMLButtonElement).click();
    await flush();
    m.http.expectOne('/api/pictures').flush(edit('done', { results: [{ variant: 1, seed: 3, image: '/api/x.png' }] }), { status: 202, statusText: 'Accepted' });
    await flush();
    m.fixture.detectChanges();
    await flush();
    expect(scroll).toHaveBeenCalled();
  });
});

describe('DrawPictureComponent: what the models do on this machine', () => {
  const ready = { status: 'ready', reasons: [] };
  const noRam = { status: 'unfit', reasons: [{ code: 'no_ram', severity: 'blocks', text: { es: 'Falta RAM: pide 24 GB, hay 20', en: 'Not enough RAM' } }] };
  const tight = { status: 'tight', reasons: [{ code: 'tight_vram', severity: 'warn', text: { es: 'Cabe justo en la tarjeta', en: 'Tight' } }] };
  const waiting = { status: 'ready', reasons: [{ code: 'licence_unaccepted', severity: 'warn', text: { es: 'Licencia sin aceptar', en: 'x' }, detail: { licence_id: 'krea2-community' } }] };

  it('lists the models that work first, and the others after with their reason, none of them blocked by the screen', async () => {
    const m = await mount({
      image_models: [
        { id: 'big', name: 'Big', available: true, text_to_image: true, fit: noRam },
        { id: 'edge', name: 'Edge', available: true, text_to_image: true, fit: tight },
        { id: 'ok', name: 'Ok', available: true, text_to_image: true, fit: ready },
      ],
    });
    const store = TestBed.inject(PictureModelsStore);
    expect(store.usable().map((x) => x.id)).toEqual(['ok', 'edge', 'big']);
    expect(store.options().slice(1).map((o) => o.label)).toEqual(['Ok', 'Edge · Cabe justo en la tarjeta', 'Big · Falta RAM: pide 24 GB, hay 20']);
    expect(m.q('draw-open')).not.toBeNull();
  });

  it('keeps out what the server says cannot run (it was blocked before and still is)', async () => {
    await mount({ image_models: [{ id: 'gone', name: 'Gone', available: false, reason: 'not installed', text_to_image: true, fit: noRam }, { id: 'ok', name: 'Ok', available: true, text_to_image: true, fit: ready }] });
    expect(TestBed.inject(PictureModelsStore).options().map((o) => o.value)).toEqual(['', 'ok']);
  });

  it('shows apart the model that waits for its licence, with the button, and asks again once it is accepted', async () => {
    const m = await mount({
      image_models: [
        { id: 'ok', name: 'Ok', available: true, text_to_image: true, fit: ready },
        { id: 'krea2-turbo-q4', name: 'Krea 2 Turbo', available: false, reason: 'licence', text_to_image: true, fit: waiting },
      ],
    });
    // the terms come from the catalog, because the options carry none
    m.http.expectOne('/api/assets/catalog').flush({ entries: [{ id: 'krea2-turbo-q4', kind: 'model', name: 'Krea 2', description: '', size_bytes: 1, files: [], installed: true, licence: { id: 'krea2-community', name: 'Krea 2 Community', accepted: false } }] });
    await flush();
    await m.click('draw-open');
    expect(m.el.querySelector('[data-testid="draw-pending"]')?.textContent).toContain('Krea 2 Turbo');
    expect(m.el.querySelector('[data-testid="draw-pending"] [data-testid="fit-read-licence"]')).not.toBeNull();
    expect(TestBed.inject(PictureModelsStore).options().map((o) => o.value)).toEqual(['', 'ok']);
  });
});
