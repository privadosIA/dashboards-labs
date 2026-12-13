import { TestBed } from '@angular/core/testing';
import { BusyService, type BusyActive, type BusyScopeRef } from '@lab/busy-ui';
import { Observable, Subject, of } from 'rxjs';

import { BLOCKING_CALLS, blockingPort } from './blocking-port';

class Scope implements BusyScopeRef {
  readonly jobs: BusyActive[] = [];
  page = (): boolean => true;
  attach(job: BusyActive): void {
    this.jobs.push(job);
  }
  detach(job: BusyActive): void {
    this.jobs.splice(this.jobs.indexOf(job), 1);
  }
}

class FakePort {
  readonly answer = new Subject<string>();
  private readonly secret = 'kept';
  saveScript(): Subject<string> {
    return this.answer;
  }
  remove(): Subject<string> {
    return this.answer;
  }
  pieces(): Observable<number[]> {
    return of([1, 2]);
  }
  render(): Subject<string> {
    return this.answer;
  }
  reveal(): string {
    return this.secret;
  }
  readonly name = 'fake';
}

describe('the blocking calls of the animation port', () => {
  function setup(lang: 'en' | 'es' = 'en') {
    TestBed.configureTestingModule({});
    const busy = TestBed.inject(BusyService);
    const scope = new Scope();
    busy.register(scope);
    const real = new FakePort();
    return { busy, scope, real, port: blockingPort(real, busy, lang) };
  }

  it('declares a save or a delete as a blocking job that says what it does, and ends it with the answer', () => {
    const { busy, scope, real, port } = setup();
    const values: string[] = [];
    port.saveScript().subscribe((v) => values.push(v));
    expect(busy.running()).toBe(1);
    expect(scope.jobs[0].label()).toBe('Saving the script…');
    expect(scope.jobs[0].cancel?.kind).toBe('abort');
    real.answer.next('saved');
    real.answer.complete();
    expect(values).toEqual(['saved']);
    expect(busy.running()).toBe(0);
  });

  it('says it in Spanish when the dashboard is in Spanish', () => {
    const { scope, port } = setup('es');
    port.remove().subscribe();
    expect(scope.jobs[0].label()).toBe('Borrando la pieza…');
  });

  it('gives an error to the screen when the wait is stopped, so a deletion is not taken for done', () => {
    const { busy, scope, port } = setup();
    let failure: unknown;
    port.remove().subscribe({ error: (e) => (failure = e) });
    scope.jobs[0].requestCancel();
    expect(failure).toBeInstanceOf(Error);
    expect((failure as Error).name).toBe('BusyAbandoned');
    expect(busy.running()).toBe(0);
  });

  it('leaves reads, renders and everything else of the port as it is, with its own state', () => {
    const { busy, port } = setup();
    port.pieces().subscribe();
    port.render().subscribe();
    expect(busy.running()).toBe(0);
    expect(port.reveal()).toBe('kept');
    expect(port.name).toBe('fake');
  });

  it('lists as blocking only calls that change something, never a read or a run', () => {
    for (const read of ['songs', 'catalog', 'pieces', 'piece', 'references', 'drafts', 'presets', 'libraryItems', 'render', 'follow', 'followProposal', 'followScenes', 'propose', 'proposeAll', 'writeScenes']) {
      expect(BLOCKING_CALLS).not.toContain(read);
    }
    expect(BLOCKING_CALLS).toEqual(expect.arrayContaining(['saveScript', 'remove', 'removeReference', 'removeLibraryItem']));
  });
});
