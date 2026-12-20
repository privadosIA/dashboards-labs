import { Directive, ElementRef, inject } from '@angular/core';

/** The largest file saved through memory; a bigger one is left to the browser (a new tab). */
export const MAX_SAVED_BYTES = 300 * 1024 * 1024;

/**
 * Makes a download link work when the file is at another origin. A browser ignores the `download` attribute of a link to another origin and just opens the file (a picture
 * shows in the tab): that is what happens when the dashboard is served from one address and connected to a server at another (the Connection box). For such a link the
 * click fetches the file and saves it from memory. When the server does not allow it (CORS), the network fails or the file is too big to keep in memory, the link opens
 * in a new tab, which is what the browser would have done. A link to the same origin, or without `download`, is left to the browser.
 *
 * The address has to carry what the server asks (`TicketService.withTicket`): the click reads it without headers. It lives in this library so every dashboard and kit saves a file the same way.
 *
 * ```html
 * <a appSaveLink [href]="url" [attr.download]="name">Download</a>
 * ```
 */
@Directive({
  selector: 'a[appSaveLink]',
  host: { '(click)': 'onClick($event)' },
})
export class SaveLinkDirective {
  private readonly link = inject<ElementRef<HTMLAnchorElement>>(ElementRef).nativeElement;

  protected onClick(event: Event): void {
    const name = this.link.getAttribute('download');
    if (name === null || !this.otherOrigin(this.link.href)) return;
    event.preventDefault();
    void this.download(this.link.href, name);
  }

  private otherOrigin(href: string): boolean {
    try {
      return new URL(href, document.baseURI).origin !== globalThis.location.origin;
    } catch {
      return false;
    }
  }

  private async download(href: string, name: string): Promise<void> {
    try {
      const res = await fetch(href);
      if (!res.ok) throw new Error(String(res.status));
      if (Number(res.headers.get('content-length') ?? 0) > MAX_SAVED_BYTES) {
        await res.body?.cancel();
        throw new Error('too big');
      }
      const blob = await res.blob();
      this.saveBlob(blob, this.fileName(href, name));
    } catch {
      const opening = document.createElement('a');
      opening.href = href;
      opening.target = '_blank';
      opening.rel = 'noopener';
      opening.click();
    }
  }

  /** The name asked for, with the extension of the address when it has none; the last part of the address when no name was asked for. */
  private fileName(href: string, name: string): string {
    const last = decodeURIComponent(new URL(href, document.baseURI).pathname.split('/').pop() ?? '');
    const extension = /\.[A-Za-z0-9]{1,5}$/.exec(last)?.[0] ?? '';
    return name ? (/\.[A-Za-z0-9]{1,5}$/.test(name) ? name : name + extension) : last || 'download';
  }

  private saveBlob(blob: Blob, fileName: string): void {
    const objectUrl = URL.createObjectURL(blob);
    const saving = document.createElement('a');
    saving.href = objectUrl;
    saving.download = fileName;
    saving.click();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 10_000);
  }
}
