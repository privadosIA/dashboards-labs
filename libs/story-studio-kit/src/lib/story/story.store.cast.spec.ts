import { TestBed } from '@angular/core/testing';
import { BusyService } from '@lab/busy-ui';
import { STORY, StoryFailed, type CastMember, type Costume, type ImageModel, type Story, type StoryPort, type Treatment } from '@lab/story-kit';
import { Subject, of, throwError, type Observable } from 'rxjs';

import { STORY_STUDIO_OPTIONS } from '../core/options';
import { StoryStore } from './story.store';

const member = (name: string, reference = ''): CastMember => ({ name, description: 'a person', gender: '', reference, referenceModel: '', referenceSource: reference ? 'generated' : '', extra: {} });
const costume = (who: string, reference = ''): Costume => ({ member: who, place: '', fromBeat: 0, toBeat: 0, look: 'a coat', reference, referenceSource: reference ? 'generated' : '', extra: {} }) as Costume;
const treatment = (cast: CastMember[], costumes: Costume[] = [], over: Partial<Treatment> = {}): Treatment =>
  ({ logline: 'L', look: { palette: 'p' }, arc: 'A', cast, sets: ['a pier'], costumes, by: 'director', approved: true, castApproved: false, genders: {}, extra: {}, ...over }) as unknown as Treatment;
const story = (t: Treatment, over: Partial<Story> = {}): Story =>
  ({ input: null, treatment: t, plan: null, voices: {}, prompts: {}, missingVoices: [], score: null, shots: [], seconds: 0, faults: [], warnings: [], next: 'cast', working: null, ...over }) as unknown as Story;

/** A port with the calls of the cast: each answer is chosen by the test and every picture read is recorded with the address it made. */
function fakePort() {
  const calls: string[] = [];
  const reads: string[] = [];
  const answers: Observable<Story>[] = [];
  let loaded: Story = story(treatment([]));
  let made = 0;
  const next = () => answers.shift() ?? of(loaded);
  const port = {
    calls,
    reads,
    answers,
    set loaded(s: Story) {
      loaded = s;
    },
    load: () => of(loaded),
    drawReference: (_p: string, name: string, options: unknown) => (calls.push(`draw ${name} ${JSON.stringify(options)}`), next()),
    uploadReference: (_p: string, name: string) => (calls.push(`own ${name}`), next()),
    makeCostumes: () => (calls.push('costumes'), next()),
    approveCast: () => (calls.push('approve'), next()),
    referencePicture: (_p: string, name: string, version?: number) => (reads.push(`cast ${name} ${version}`), of(`blob:${++made}`)),
    costumePicture: (_p: string, file: string) => (reads.push(`costume ${file}`), of(`blob:${++made}`)),
    imageModels: () => (calls.push('models'), of<ImageModel[]>([{ id: 'flux', name: 'FLUX', available: true, noAdult: false }])),
    deleteStory: () => of(undefined),
  };
  return port;
}

function setup(port: ReturnType<typeof fakePort>) {
  TestBed.configureTestingModule({ providers: [StoryStore, { provide: STORY, useValue: port as unknown as StoryPort }, { provide: STORY_STUDIO_OPTIONS, useValue: { lang: 'en' } }] });
  const store = TestBed.inject(StoryStore);
  const revoked: string[] = [];
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation((u) => void revoked.push(u));
  return { store, revoked };
}

describe('StoryStore: the cast and the costumes', () => {
  afterEach(() => vi.restoreAllMocks());

  it('draws a member as a blocking job with only what was given, says which member, and replaces the story with the answer', () => {
    const port = fakePort();
    const { store } = setup(port);
    store.open('mar');
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    const answer = new Subject<Story>();
    port.answers.push(answer);
    store.drawReference('Luna', { prompt: 'in a red coat' });
    expect(run.mock.calls[0][0]).toMatchObject({ label: expect.stringMatching(/drawing/i), cancel: { kind: 'abort' } });
    expect(port.calls).toEqual(['draw Luna {"prompt":"in a red coat"}']);
    expect(store.busy()).toBe('draw');
    expect(store.drawing()).toBe('Luna');
    answer.next(story(treatment([member('Luna', 'luna.png')])));
    answer.complete();
    expect(store.busy()).toBeNull();
    expect(store.drawing()).toBeNull();
    expect(store.story()?.treatment?.cast[0].reference).toBe('luna.png');
  });

  it('keeps the refusal of a drawing as it came, forgets which member was being drawn, and reads no new picture', () => {
    const port = fakePort();
    port.loaded = story(treatment([member('Luna', 'luna.png')]));
    const { store } = setup(port);
    store.open('mar');
    expect(port.reads).toEqual(['cast Luna 0']);
    port.answers.push(throwError(() => new StoryFailed('unavailable', 503, 'cannot draw the reference picture: no image model')));
    store.drawReference('Luna');
    expect(store.failure()).toMatchObject({ kind: 'unavailable', message: 'cannot draw the reference picture: no image model' });
    expect(store.drawing()).toBeNull();
    expect(store.busy()).toBeNull();
    expect(port.reads).toEqual(['cast Luna 0']);
  });

  it('sends the own picture, makes the costumes and approves the cast as jobs of their own', () => {
    const port = fakePort();
    const { store } = setup(port);
    store.open('mar');
    const run = vi.spyOn(TestBed.inject(BusyService), 'run');
    store.useOwnPicture('Teo', new Blob(['x'], { type: 'image/png' }));
    store.makeCostumes();
    store.approveCast();
    expect(port.calls).toEqual(['own Teo', 'costumes', 'approve']);
    expect(run.mock.calls.map((c) => c[0].label)).toEqual([expect.stringMatching(/saving the picture/i), expect.stringMatching(/costumes/i), expect.stringMatching(/approving the cast/i)]);
  });

  it('reads each picture the story names once, with the token, and shows it from the address it was made into', () => {
    const port = fakePort();
    port.loaded = story(treatment([member('Luna', 'luna.png'), member('Teo')], [costume('Luna', 'c1.png'), costume('Luna')]));
    const { store } = setup(port);
    store.open('mar');
    expect(port.reads).toEqual(['cast Luna 0', 'costume c1.png']);
    expect(store.referenceSrc('Luna')).toBe('blob:1');
    expect(store.costumeSrc('c1.png')).toBe('blob:2');
    expect(store.referenceSrc('Teo')).toBeNull();
    store.reload();
    expect(port.reads).toHaveLength(2);
  });

  it('asks again for the picture of a member drawn again even when the server keeps the file name, and revokes the one it replaces', () => {
    const port = fakePort();
    const same = story(treatment([member('Luna', 'luna.png')]));
    port.loaded = same;
    const { store, revoked } = setup(port);
    store.open('mar');
    port.answers.push(of(same));
    store.drawReference('Luna');
    expect(port.reads).toEqual(['cast Luna 0', 'cast Luna 1']);
    expect(store.referenceSrc('Luna')).toBe('blob:2');
    expect(revoked).toEqual(['blob:1']);
  });

  it('revokes the picture of a costume that changes and of a member the story no longer has, and shows the ones that cannot be read as empty', () => {
    const port = fakePort();
    port.loaded = story(treatment([member('Luna', 'luna.png'), member('Teo', 'teo.png')], [costume('Luna', 'old.png')]));
    const { store, revoked } = setup(port);
    store.open('mar');
    expect(revoked).toEqual([]);
    port.answers.push(of(story(treatment([member('Luna', 'luna.png')], [costume('Luna', 'new.png')]))));
    store.approveCast();
    expect([...revoked].sort()).toEqual(['blob:2', 'blob:3']);
    expect(port.reads).toContain('costume new.png');
    expect(store.costumeSrc('old.png')).toBeNull();
    expect(store.referenceSrc('Teo')).toBeNull();
    port.referencePicture = () => throwError(() => new StoryFailed('missing', 404, 'gone'));
    port.answers.push(of(story(treatment([member('Luna', 'other.png')]))));
    store.approveCast();
    expect(store.referenceSrc('Luna')).toBe('');
  });

  it('revokes every picture when another project is opened and when the page goes away', () => {
    const port = fakePort();
    port.loaded = story(treatment([member('Luna', 'luna.png')], [costume('Luna', 'c1.png')]));
    const { store, revoked } = setup(port);
    store.open('mar');
    store.open('other');
    expect(revoked).toEqual(['blob:1', 'blob:2']);
    TestBed.resetTestingModule();
    expect(revoked).toEqual(['blob:1', 'blob:2', 'blob:3', 'blob:4']);
    expect(store.referenceSrc('Luna')).toBeNull();
  });

  it('reads the image models once', () => {
    const port = fakePort();
    const { store } = setup(port);
    store.readImageModels();
    store.readImageModels();
    expect(port.calls).toEqual(['models']);
    expect(store.imageModels().map((m) => m.id)).toEqual(['flux']);
  });
});
