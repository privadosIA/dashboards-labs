import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';

import { CONNECTION_STORES } from './connection.service';
import { DialogDrag } from './dialog-drag';
import { SERVER_CONNECTION_LANG } from './provide-server-connection';

@Component({ selector: 'lab-drag-probe', imports: [MatDialogModule], template: '<h2 mat-dialog-title>A title</h2><mat-dialog-content>text</mat-dialog-content>' })
class Probe {}

describe('DialogDrag', () => {
  afterEach(() => TestBed.inject(MatDialog).closeAll());

  it('makes the title of every Material dialog that opens the handle to move it', async () => {
    const store = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
    TestBed.configureTestingModule({ providers: [{ provide: CONNECTION_STORES, useValue: { persistent: store, session: null } }, { provide: SERVER_CONNECTION_LANG, useValue: 'en' }] });
    TestBed.inject(DialogDrag).start();
    TestBed.inject(MatDialog).open(Probe);
    await vi.waitFor(() => expect(document.querySelector('.cdk-overlay-pane h2')).toBeTruthy());
    await vi.waitFor(() => expect(document.querySelector<HTMLElement>('.cdk-overlay-pane h2')!.style.cursor).toBe('move'));
  });
});
