import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideApiClient } from '@lab/api-client';

import { CONNECTION_STORES } from './connection.service';
import { MediaRecovery } from './media-recovery.service';
import { SERVER_CONNECTION_LANG } from './provide-server-connection';
import { TicketService } from './ticket.service';

const TICKET = 'http://host:4666/api/auth/ticket';
const VIDEO = 'http://host:4666/api/projects/x/artifacts/v.mp4';

async function setup(token = 'abc') {
  const saved = JSON.stringify({ server: 'http://host:4666', token });
  const store = { getItem: () => saved, setItem: () => undefined, removeItem: () => undefined };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      provideApiClient({ baseUrl: 'http://host:4666', token }),
      { provide: CONNECTION_STORES, useValue: { persistent: store, session: null } },
      { provide: SERVER_CONNECTION_LANG, useValue: 'es' },
    ],
  });
  const http = TestBed.inject(HttpTestingController);
  const give = async (ticket: string) => {
    http.expectOne(TICKET).flush({ ticket, expiresAt: new Date(Date.now() + 600_000).toISOString() });
    await vi.advanceTimersByTimeAsync(0);
  };
  TestBed.inject(MediaRecovery).start();
  const tickets = TestBed.inject(TicketService);
  if (token) await give('t1');
  const box = document.createElement('div');
  document.body.append(box);
  const element = (tag: 'video' | 'img' | 'audio', src: string) => {
    const el = document.createElement(tag);
    el.setAttribute('src', src);
    box.append(el);
    const own = vi.fn();
    el.addEventListener('error', own);
    const fail = async () => {
      el.dispatchEvent(new Event('error'));
      await vi.advanceTimersByTimeAsync(0);
    };
    return { el, own, fail };
  };
  const said = () => [...box.querySelectorAll('lab-media-failed')].map((n) => n.textContent?.trim());
  return { http, give, tickets, box, element, said };
}

describe('MediaRecovery', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('asks for another ticket once and tries again, without telling the screen yet', async () => {
    const { element, give, said } = await setup();
    await vi.advanceTimersByTimeAsync(10_000);
    const { el, own, fail } = element('video', `${VIDEO}?ticket=t1#t=0.1`);
    await fail();
    expect(own).not.toHaveBeenCalled();
    await give('t2');
    expect(el.getAttribute('src')).toBe(`${VIDEO}?ticket=t2#t=0.1`);
    expect(said()).toEqual([]);
  });

  it('says it in words, never a black box, when the second try fails too', async () => {
    const { element, give, said } = await setup();
    await vi.advanceTimersByTimeAsync(10_000);
    const { el, own, fail } = element('video', `${VIDEO}?ticket=t1`);
    await fail();
    await give('t2');
    await fail();
    expect(said()).toEqual(['No se pudo cargar el vídeo.']);
    expect(el.style.display).toBe('none');
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('asks for one ticket when many fail at once', async () => {
    const { element, give } = await setup();
    await vi.advanceTimersByTimeAsync(10_000);
    const all = [element('img', `${VIDEO}.1.png?ticket=t1`), element('img', `${VIDEO}.2.png?ticket=t1`)];
    for (const one of all) await one.fail();
    await give('t2');
    expect(all.map((o) => o.el.getAttribute('src'))).toEqual([`${VIDEO}.1.png?ticket=t2`, `${VIDEO}.2.png?ticket=t2`]);
    // a late one with the dead ticket takes the new one without asking
    const late = element('img', `${VIDEO}.3.png?ticket=t1`);
    await late.fail();
    expect(late.el.getAttribute('src')).toBe(`${VIDEO}.3.png?ticket=t2`);
  });

  it('does not ask again for a ticket just given: the file is what is wrong', async () => {
    const { element, said } = await setup();
    const { el, fail } = element('img', `${VIDEO}.png?ticket=t1`);
    await fail();
    await fail();
    expect(said()).toEqual(['No se pudo cargar la imagen.']);
    expect(el.style.display).toBe('none');
  });

  it('takes the text away when the screen shows something else, or takes the element away', async () => {
    const { element, said } = await setup();
    const one = element('img', `${VIDEO}.png?ticket=t1`);
    await one.fail();
    await one.fail();
    one.el.setAttribute('src', `${VIDEO}.other.png?ticket=t1`);
    await vi.advanceTimersByTimeAsync(0);
    expect(said()).toEqual([]);
    expect(one.el.style.display).toBe('');
    await one.fail();
    await one.fail();
    one.el.remove();
    await vi.advanceTimersByTimeAsync(0);
    expect(said()).toEqual([]);
  });

  it('only retries a sound: it leaves no black box', async () => {
    const { element, said } = await setup();
    const { own, fail } = element('audio', `${VIDEO}.mp3?ticket=t1`);
    await fail();
    await fail();
    expect(said()).toEqual([]);
    expect(own).toHaveBeenCalledTimes(1);
  });

  it('leaves a thumbnail where it is: there is no room for words, and they would push aside what is beside it', async () => {
    const { element, said } = await setup('');
    const { el, fail } = element('img', `${VIDEO}.png`);
    Object.defineProperty(el, 'offsetWidth', { value: 64 });
    await fail();
    expect(said()).toEqual([]);
    expect(el.style.display).toBe('');
  });

  it('leaves alone what is not of the server', async () => {
    const { element, said } = await setup();
    const { own, fail } = element('img', 'https://elsewhere.example/a.png');
    await fail();
    expect(own).toHaveBeenCalledTimes(1);
    expect(said()).toEqual([]);
  });

  it('says it at once without a token: there is no ticket to renew', async () => {
    const { element, said } = await setup('');
    const { own, fail } = element('video', VIDEO);
    await fail();
    expect(said()).toEqual(['No se pudo cargar el vídeo.']);
    expect(own).toHaveBeenCalledTimes(1);
  });
});
