import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { answerConfirm, confirmIsOpen } from '../testing';
import { ConfirmDelete } from './confirm-delete.directive';
import type { ConfirmRequest } from './confirm.model';
import { ConfirmService } from './confirm.service';
import { provideConfirmUi } from './provide-confirm-ui';

const q = (id: string): HTMLElement | null => document.querySelector(`[data-testid="${id}"]`);
const text = (id: string): string => q(id)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('ConfirmService', () => {
  let service: ConfirmService;

  function setup(lang: 'en' | 'es' = 'en') {
    TestBed.configureTestingModule({ providers: [provideConfirmUi({ lang })] });
    service = TestBed.inject(ConfirmService);
  }

  afterEach(() => document.querySelectorAll('lab-confirm-modal').forEach((m) => m.remove()));

  it('asks a question that names the thing, and answers yes only when the button says so', async () => {
    setup();
    const asked = service.ask({ thing: 'Warm ballad', noun: 'song' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(text('confirm-title')).toBe('Are you sure you want to delete “Warm ballad”?');
    expect(text('confirm-yes')).toBe('Delete song');
    await answerConfirm('yes');
    expect(await asked).toEqual({ confirmed: true, option: false });
    expect(confirmIsOpen()).toBe(false);
  });

  it('with a typed phrase, the button works only when the phrase is typed exactly', async () => {
    setup();
    const asked = service.ask({ question: 'Delete the old folder?', confirmLabel: 'Delete', typed: '/srv/old' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(text('confirm-typed').length).toBe(0);
    expect(document.body.textContent).toContain('Type “/srv/old” to confirm:');
    const yes = q('confirm-yes') as HTMLButtonElement;
    expect(yes.disabled).toBe(true);
    const input = q('confirm-typed') as HTMLInputElement;
    input.value = '/srv/ol';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(yes.disabled).toBe(true);
    yes.click();
    expect(confirmIsOpen()).toBe(true);
    await answerConfirm('yes', { typed: '/srv/old' });
    expect(await asked).toEqual({ confirmed: true, option: false });
  });

  it('with a typed phrase, Cancel still answers no and the phrase is asked in Spanish too', async () => {
    setup('es');
    const asked = service.ask({ question: '¿Borrar?', confirmLabel: 'Borrar', typed: '/srv/viejo' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(document.body.textContent).toContain('Escribe «/srv/viejo» para confirmar:');
    await answerConfirm('no');
    expect(await asked).toEqual({ confirmed: false, option: false });
  });

  it('without a typed phrase the button works at once and no field is drawn', async () => {
    setup();
    const asked = service.ask({ thing: 'x', noun: 'song' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(q('confirm-typed')).toBeNull();
    expect((q('confirm-yes') as HTMLButtonElement).disabled).toBe(false);
    await answerConfirm('yes');
    expect(await asked).toEqual({ confirmed: true, option: false });
  });

  it('answers no for Cancel', async () => {
    setup();
    const asked = service.ask({ thing: 'x', noun: 'song' });
    await answerConfirm('no');
    expect(await asked).toEqual({ confirmed: false, option: false });
    expect(confirmIsOpen()).toBe(false);
  });

  it('answers no for Escape and for a press and release on the dark area, and not for a press that began inside', async () => {
    setup();
    let asked = service.ask({ thing: 'x', noun: 'song' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    const dialog = q('confirm-modal') as HTMLDialogElement;
    // the native Escape closes the dialog
    dialog.close();
    expect(await asked).toEqual({ confirmed: false, option: false });

    asked = service.ask({ thing: 'x', noun: 'song' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    const modal = q('confirm-modal') as HTMLDialogElement;
    vi.spyOn(modal, 'getBoundingClientRect').mockReturnValue({ left: 100, top: 100, right: 400, bottom: 300, width: 300, height: 200, x: 100, y: 100, toJSON: () => ({}) });
    // a press inside and a release outside (the end of a drag) does not close it
    modal.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 200, clientY: 200 }));
    modal.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 10, clientY: 10 }));
    expect(confirmIsOpen()).toBe(true);
    // a press and a release on the dark area close it
    modal.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 }));
    modal.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 10, clientY: 10 }));
    expect(await asked).toEqual({ confirmed: false, option: false });
  });

  it('puts Cancel first and gives it the focus (autofocus), and draws the confirm button as the colour of danger, apart', async () => {
    setup();
    void service.ask({ thing: 'x', noun: 'song' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    const no = q('confirm-no')!;
    const yes = q('confirm-yes')!;
    expect(no.hasAttribute('autofocus')).toBe(true);
    expect(yes.hasAttribute('autofocus')).toBe(false);
    expect(yes.classList.contains('button--danger')).toBe(true);
    expect(no.classList.contains('button--danger')).toBe(false);
    expect(no.compareDocumentPosition(yes) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('is a dialog named by its question and described by its message', async () => {
    setup();
    void service.ask({ thing: 'x', noun: 'song', lost: ['its covers'] });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    const dialog = q('confirm-modal')!;
    expect(dialog.tagName).toBe('DIALOG');
    expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toContain('x');
    expect(document.getElementById(dialog.getAttribute('aria-describedby')!)?.textContent).toContain('its covers');
  });

  describe('the message', () => {
    const ask = async (request: ConfirmRequest, lang: 'en' | 'es' = 'en') => {
      setup(lang);
      void service.ask(request);
      await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    };

    it('lists, one by one, everything that goes with the thing, and says it cannot be undone', async () => {
      await ask({ thing: 'demo', noun: 'project', lost: ['its scenes', 'every video, picture, song and 3D model it made', 'its cache'] });
      expect([...document.querySelectorAll('[data-testid="confirm-lost"] li')].map((li) => li.textContent)).toEqual(['its scenes', 'every video, picture, song and 3D model it made', 'its cache']);
      expect(document.querySelectorAll('[data-testid="confirm-lost"] li')).toHaveLength(3);
      expect(q('confirm-lost')!.previousElementSibling?.textContent).toBe('This will also delete:');
      expect(text('confirm-last')).toBe('This cannot be undone.');
    });

    it('leads the list with the words the caller gives when nothing was named before it, so «also» has nothing to refer to', async () => {
      await ask({ question: 'Delete the old folder for good?', lost: ['its files'], lostLead: 'This will delete:' });
      expect(q('confirm-lost')!.previousElementSibling?.textContent).toBe('This will delete:');
    });

    it('says what is NOT deleted when the person might think it is', async () => {
      await ask({ thing: 'Evening', noun: 'list', kept: ['the songs in it'] });
      expect(q('confirm-kept')!.previousElementSibling?.textContent).toBe('This will not delete:');
      expect(text('confirm-kept')).toBe('the songs in it');
      expect(q('confirm-lost')).toBeNull();
    });

    it('says it can be undone with Undo when the dashboard keeps one', async () => {
      await ask({ thing: 'Line 3', noun: 'line', undo: true });
      expect(text('confirm-last')).toBe('You can undo it with Undo.');
    });

    it('is in Spanish when the dashboard is', async () => {
      await ask({ thing: 'Balada', noun: 'canción', lost: ['sus portadas'], undo: false }, 'es');
      expect(text('confirm-title')).toBe('¿Seguro que quieres borrar «Balada»?');
      expect(text('confirm-yes')).toBe('Borrar canción');
      expect(text('confirm-no')).toBe('Cancelar');
      expect(text('confirm-last')).toBe('No se puede deshacer.');
    });

    it('takes a question, a button and a detail of its own for a destructive ask that is not a deletion', async () => {
      await ask({ question: 'Start again without your corrections?', confirmLabel: 'Throw them away and start', detail: 'You corrected 3 lines by hand.' });
      expect(text('confirm-title')).toBe('Start again without your corrections?');
      expect(text('confirm-yes')).toBe('Throw them away and start');
      expect(text('confirm-detail')).toBe('You corrected 3 lines by hand.');
    });
  });

  describe('the optional box', () => {
    it('is unchecked and answers false when the person confirms without touching it', async () => {
      setup();
      const asked = service.ask({ thing: 'run-1', noun: 'run', option: 'Also delete the files it made' });
      await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
      expect((q('confirm-option') as HTMLInputElement).checked).toBe(false);
      await answerConfirm('yes');
      expect(await asked).toEqual({ confirmed: true, option: false });
    });

    it('answers true when it was checked, and never true for a no', async () => {
      setup();
      let asked = service.ask({ thing: 'run-1', noun: 'run', option: 'Also delete the files it made' });
      await answerConfirm('yes', { option: true });
      expect(await asked).toEqual({ confirmed: true, option: true });
      asked = service.ask({ thing: 'run-1', noun: 'run', option: 'Also delete the files it made' });
      await answerConfirm('no', { option: true });
      expect(await asked).toEqual({ confirmed: false, option: false });
    });

    it('is not drawn when the deletion has no optional part', async () => {
      setup();
      void service.ask({ thing: 'x', noun: 'song' });
      await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
      expect(q('confirm-option')).toBeNull();
    });
  });

  it('opens the modal in the top layer with showModal, not as a plain element', async () => {
    setup();
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    void service.ask({ thing: 'x', noun: 'song' });
    await vi.waitFor(() => expect(showModal).toHaveBeenCalledTimes(1));
    showModal.mockRestore();
  });

  it('is appended to the body, so it can come out from inside any other dialog', async () => {
    setup();
    const host = document.createElement('dialog');
    host.setAttribute('open', '');
    document.body.appendChild(host);
    void service.ask({ thing: 'x', noun: 'song' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(q('confirm-modal')!.closest('lab-confirm-modal')!.parentElement).toBe(document.body);
    host.remove();
  });

  it('gives the focus to the nearest control of the container when the control that opened it is gone', async () => {
    setup();
    const section = document.createElement('section');
    const doomed = document.createElement('button');
    const other = document.createElement('button');
    section.append(doomed, other);
    document.body.appendChild(section);
    doomed.focus();
    const asked = service.ask({ thing: 'x', noun: 'song' });
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    doomed.remove();
    await answerConfirm('yes');
    await asked;
    await Promise.resolve();
    expect(document.activeElement).toBe(other);
    section.remove();
  });
});

@Component({
  imports: [ConfirmDelete],
  template: `<button type="button" data-testid="host-delete" [labConfirmDelete]="{ thing: 'Warm ballad', noun: 'song', option: 'Also the cover' }" (confirmed)="deleted.push($event.option)" (click)="clicked = clicked + 1">Delete</button>`,
})
class Host {
  deleted: boolean[] = [];
  clicked = 0;
}

describe('the labConfirmDelete directive', () => {
  function mount() {
    TestBed.configureTestingModule({ providers: [provideConfirmUi({ lang: 'en' })] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { fixture, button: fixture.nativeElement.querySelector('[data-testid="host-delete"]') as HTMLButtonElement };
  }

  afterEach(() => document.querySelectorAll('lab-confirm-modal').forEach((m) => m.remove()));

  it('asks when pressed and does nothing until the person confirms', async () => {
    const { fixture, button } = mount();
    button.click();
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(fixture.componentInstance.deleted).toEqual([]);
    await answerConfirm('no');
    expect(fixture.componentInstance.deleted).toEqual([]);
  });

  it('emits confirmed, with the optional box, only on a yes', async () => {
    const { fixture, button } = mount();
    button.click();
    await answerConfirm('yes', { option: true });
    expect(fixture.componentInstance.deleted).toEqual([true]);
  });

  it('stops the click, so a (click) on the same element does not run before the answer', async () => {
    const { fixture, button } = mount();
    button.click();
    await vi.waitFor(() => expect(confirmIsOpen()).toBe(true));
    expect(fixture.componentInstance.clicked).toBe(0);
    await answerConfirm('no');
  });
});
