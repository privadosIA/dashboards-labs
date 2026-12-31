import { DOCUMENT } from '@angular/common';
import { DestroyRef, EnvironmentInjector, Injectable, createComponent, inject } from '@angular/core';

import { ConnectionService } from './connection.service';
import { MediaFailed } from './media-failed/media-failed';
import { SERVER_CONNECTION_LANG } from './provide-server-connection';
import { connectionTexts } from './texts';
import { TicketService } from './ticket.service';

/** Put on a `<video>` or `<img>` whose screen says of its own that it could not be read and leaves the element in place. */
const OWN_FAILURE = 'data-own-failure';
/** A picture narrower than this is a thumbnail: words do not fit in it. */
const WORDS_FIT = 160;

type Media = HTMLImageElement | HTMLMediaElement;

interface Attempt {
  /** The address without its ticket: another one is another attempt. */
  address: string;
  /** The second try is being prepared: what fails meanwhile is the same failure. */
  preparing: boolean;
  /** Takes the text away again. */
  forget?: () => void;
}

/**
 * A ticket lives in the memory of the server: after a restart every address that carries the one in hand fails, and the
 * videos show as black boxes. When a video, a picture or a sound of the server fails to load, this asks for another ticket
 * once and tries again; a video or a picture that still fails says so in words. The screen's own `(error)` waits for that
 * second try. It listens to the whole page, so no screen has to do anything.
 */
@Injectable({ providedIn: 'root' })
export class MediaRecovery {
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(EnvironmentInjector);
  private readonly destroyed = inject(DestroyRef);
  private readonly attempts = new WeakMap<Media, Attempt>();
  private started = false;

  start(): void {
    if (this.started) return;
    this.started = true;
    // media events do not bubble: they are caught on the way down
    const listen = { capture: true };
    this.document.addEventListener('error', this.failed, listen);
    this.document.addEventListener('load', this.loaded, listen);
    this.document.addEventListener('loadeddata', this.loaded, listen);
    this.destroyed.onDestroy(() => {
      this.document.removeEventListener('error', this.failed, listen);
      this.document.removeEventListener('load', this.loaded, listen);
      this.document.removeEventListener('loadeddata', this.loaded, listen);
    });
  }

  private readonly failed = (event: Event): void => {
    const element = event.target as Element | null;
    const media = mediaOf(element);
    const source = element?.getAttribute('src');
    if (!element || !media || !source || !this.fromServer(source)) return;
    const address = this.withoutTicket(source);
    let attempt = this.attempts.get(media);
    if (attempt && attempt.address !== address) {
      attempt.forget?.();
      attempt = undefined;
    }
    if (!attempt && this.injector.get(ConnectionService).hasToken()) {
      event.stopPropagation();
      this.attempts.set(media, { address, preparing: true });
      void this.again(media, element, address);
    } else if (attempt?.preparing) {
      event.stopPropagation();
    } else {
      this.attempts.set(media, { address, preparing: false, forget: attempt?.forget ?? this.say(media, element) });
    }
  };

  private readonly loaded = (event: Event): void => {
    const media = mediaOf(event.target as Element | null);
    const attempt = media && this.attempts.get(media);
    if (!media || !attempt || attempt.preparing) return;
    attempt.forget?.();
    this.attempts.delete(media);
  };

  private async again(media: Media, element: Element, address: string): Promise<void> {
    const dead = new URL(element.getAttribute('src')!, this.document.baseURI).searchParams.get('ticket');
    const ticket = await this.injector.get(TicketService).replace(dead);
    const attempt = this.attempts.get(media);
    const source = element.getAttribute('src');
    if (attempt?.address !== address || !source) return;
    attempt.preparing = false;
    // it shows something else by now
    if (this.withoutTicket(source) !== address) {
      this.attempts.delete(media);
      return;
    }
    const at = media instanceof HTMLMediaElement ? media.currentTime : 0;
    // setting the address again loads it again, also when it has not changed
    element.setAttribute('src', ticket ? this.withTicket(source, ticket) : source);
    if (media !== element && media instanceof HTMLMediaElement) media.load();
    if (at > 0) media.addEventListener('loadedmetadata', () => ((media as HTMLMediaElement).currentTime = at), { once: true });
  }

  /** Puts the text where the video or the picture was, until it shows something else; returns how to undo it. */
  private say(media: Media, element: Element): (() => void) | undefined {
    const kind = media instanceof HTMLVideoElement ? 'video' : media instanceof HTMLImageElement ? 'image' : null;
    // a sound leaves no black box
    if (!kind || media.hasAttribute(OWN_FAILURE) || !media.parentNode) return undefined;
    // a thumbnail stays, with its own frame: the text would take the room of what is beside it (a width of 0 is one that was never laid out)
    if (kind === 'image' && media.offsetWidth > 0 && media.offsetWidth < WORDS_FIT) return undefined;
    const note = createComponent(MediaFailed, { environmentInjector: this.injector });
    note.setInput('message', connectionTexts(this.injector.get(SERVER_CONNECTION_LANG, 'en')).media[kind]);
    note.changeDetectorRef.detectChanges();
    const host = note.location.nativeElement as HTMLElement;
    const display = media.style.display;
    // it takes the whole place the video or the picture had: what is behind a player is black
    host.style.minHeight = `${media.offsetHeight}px`;
    media.after(host);
    media.style.display = 'none';
    const undo = () => {
      watch.disconnect();
      host.remove();
      note.destroy();
      media.style.display = display;
      const attempt = this.attempts.get(media);
      if (attempt) delete attempt.forget;
    };
    const watch = new MutationObserver((changes) => {
      // the screen took the element away, or gave it another address
      if (!media.isConnected || changes.some((c) => c.type === 'attributes')) undo();
    });
    watch.observe(media.parentNode, { childList: true });
    watch.observe(element, { attributes: true, attributeFilter: ['src'] });
    return undo;
  }

  private fromServer(source: string): boolean {
    const url = this.url(source);
    if (!url || !/^https?:$/.test(url.protocol)) return false;
    const server = this.injector.get(ConnectionService).server();
    const origins = [this.url(this.document.baseURI)?.origin, server ? this.url(server)?.origin : undefined];
    return url.searchParams.has('ticket') || (url.pathname.includes('/api/') && origins.includes(url.origin));
  }

  private url(address: string): URL | null {
    try {
      return new URL(address, this.document.baseURI);
    } catch {
      return null;
    }
  }

  private withoutTicket(source: string): string {
    const url = this.url(source)!;
    url.searchParams.delete('ticket');
    return url.toString();
  }

  private withTicket(source: string, ticket: string): string {
    const url = this.url(source)!;
    url.searchParams.set('ticket', ticket);
    return url.toString();
  }
}

/** The element that loads: the video or the sound of a `<source>`, else the video, sound or picture itself. */
function mediaOf(element: Element | null): Media | null {
  const media = element instanceof HTMLSourceElement ? element.parentElement : element;
  return media instanceof HTMLImageElement || media instanceof HTMLMediaElement ? media : null;
}
