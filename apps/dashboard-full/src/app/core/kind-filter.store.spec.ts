import { TestBed } from '@angular/core/testing';

import { ProjectSummary } from './api.models';
import { KIND_CHOICES, KindFilterStore, NO_KINDS, byKinds, inKinds } from './kind-filter.store';
import { hiddenByKinds, hiddenRunsByKinds, visibleProjects, visibleRuns } from './mode-filter.store';

const P = (id: string, kind?: ProjectSummary['kind'], extra: Partial<ProjectSummary> = {}): ProjectSummary => ({ id, name: id, mode: 'video', scene_count: 1, ...(kind ? { kind } : {}), ...extra });
const MODES = new Set(['video'] as const);
const ORIGINS = new Set<'desktop' | 'mobile'>(['desktop', 'mobile']);
const LIST = [P('plain'), P('film', 'story'), P('film2', 'story', { client: 'dashboard-full' }), P('clip', 'videoclip', { song: { project: 'pop', track: 'pista_1', variant: 0 } }), P('api-gen-1', 'generation'), P('api-edit-1', 'image_edit', { mode: 'images' }), P('api-mm-1', 'music_motion'), P('broken', undefined, { mode: '' })];

/** A storage the test controls (the test environment has none). */
function fakeStorage(initial: Record<string, string> = {}, broken = false) {
  const data = new Map(Object.entries(initial));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => {
      if (broken) throw new Error('blocked');
      return data.get(k) ?? null;
    },
    setItem: (k: string, v: string) => {
      if (broken) throw new Error('blocked');
      data.set(k, v);
    },
    removeItem: (k: string) => void data.delete(k),
  });
  return data;
}

describe('inKinds and byKinds', () => {
  it('narrow nothing when no kind is chosen, a kind this dashboard does not know included', () => {
    expect(byKinds([P('a'), P('b', 'story'), { id: 'c', kind: 'something_new' }], NO_KINDS)).toHaveLength(3);
    expect(inKinds('something_new', NO_KINDS)).toBe(true);
  });

  it('keep only the stories, or only the ordinary projects (the rows with no kind), or both', () => {
    expect(byKinds(LIST, new Set(['story'])).map((p) => p.id)).toEqual(['film', 'film2']);
    expect(byKinds(LIST, new Set(['ordinary'])).map((p) => p.id)).toEqual(['plain', 'broken']);
    expect(byKinds(LIST, new Set(['ordinary', 'story'])).map((p) => p.id)).toEqual(['plain', 'film', 'film2', 'broken']);
  });

  it('keep only the videoclips when they are chosen, and the ordinary projects leave them out', () => {
    expect(byKinds(LIST, new Set(['videoclip'])).map((p) => p.id)).toEqual(['clip']);
    expect(byKinds(LIST, new Set(['ordinary'])).map((p) => p.id)).not.toContain('clip');
    expect(byKinds(LIST, new Set(['story', 'videoclip'])).map((p) => p.id)).toEqual(['film', 'film2', 'clip']);
  });

  it('hide a kind this dashboard does not know as soon as some kind is chosen', () => {
    expect(inKinds('something_new', new Set(['story']))).toBe(false);
  });
});

describe('KindFilterStore', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('has no kind chosen by default', () => {
    fakeStorage();
    expect(TestBed.inject(KindFilterStore).chosen().size).toBe(0);
  });

  it('remembers what was chosen, reads it back, and clears', () => {
    const data = fakeStorage();
    TestBed.inject(KindFilterStore).set(['video_edit', 'story']);
    expect(JSON.parse(data.get('mo.kinds') ?? '[]')).toEqual(['story', 'video_edit']);
    TestBed.resetTestingModule();
    const again = TestBed.inject(KindFilterStore);
    expect([...again.chosen()]).toEqual(['story', 'video_edit']);
    again.clear();
    expect(again.chosen().size).toBe(0);
    expect(data.get('mo.kinds')).toBe('[]');
  });

  it('ignores what is stored when it is not a list of kinds, and what is not a kind', () => {
    fakeStorage({ 'mo.kinds': '{"not":"a list"}' });
    expect(TestBed.inject(KindFilterStore).chosen().size).toBe(0);
    TestBed.resetTestingModule();
    fakeStorage({ 'mo.kinds': '["story","banana",7]' });
    const store = TestBed.inject(KindFilterStore);
    expect([...store.chosen()]).toEqual(['story']);
    store.set(['banana', 'generation']);
    expect([...store.chosen()]).toEqual(['generation']);
  });

  it('reads a choice made before the videoclips were offered as it was, and lets them be added', () => {
    fakeStorage({ 'mo.kinds': '["ordinary"]' });
    const store = TestBed.inject(KindFilterStore);
    expect([...store.chosen()]).toEqual(['ordinary']);
    store.set(['ordinary', 'videoclip']);
    expect([...store.chosen()]).toEqual(['ordinary', 'videoclip']);
  });

  it('holds for the visit when the browser refuses storage', () => {
    fakeStorage({}, true);
    const store = TestBed.inject(KindFilterStore);
    expect(store.chosen().size).toBe(0);
    store.set(['story']);
    expect([...store.chosen()]).toEqual(['story']);
  });

  it('offers every kind the contract has for a project row but the animations', () => {
    expect([...KIND_CHOICES]).toEqual(['ordinary', 'story', 'videoclip', 'generation', 'image_edit', 'video_edit', 'model_generation']);
  });
});

describe('the kinds applied to the projects and the runs', () => {
  const seen = (kinds: Set<(typeof KIND_CHOICES)[number]>, animations = false) => visibleProjects(LIST, new Set(['video', 'images']), ORIGINS, animations, kinds).map((p) => p.id);

  it('change nothing with none chosen: the same rows as before the selector existed', () => {
    expect(seen(new Set())).toEqual(visibleProjects(LIST, new Set(['video', 'images']), ORIGINS).map((p) => p.id));
    expect(seen(new Set())).toEqual(['plain', 'film', 'film2', 'clip', 'api-gen-1', 'api-edit-1', 'broken']);
  });

  it('list only the stories, which still obey the modes: a story of a mode that is not shown is not listed', () => {
    expect(seen(new Set(['story']))).toEqual(['film', 'film2']);
    expect(visibleProjects([P('film', 'story'), P('pics', 'story', { mode: 'images' })], new Set(['video']), ORIGINS, false, new Set(['story'])).map((p) => p.id)).toEqual(['film']);
  });

  it('keep the animations out whenever a kind is chosen, and under their own switch when none is', () => {
    expect(seen(new Set(), true)).toContain('api-mm-1');
    expect(seen(new Set(['story']), true)).not.toContain('api-mm-1');
    expect(seen(new Set(), false)).not.toContain('api-mm-1');
  });

  it('count what the kinds hide among what the modes and origins show', () => {
    expect(hiddenByKinds(LIST, new Set(['video', 'images']), ORIGINS, false, new Set(['story']))).toBe(5);
    expect(hiddenByKinds(LIST, new Set(['video', 'images']), ORIGINS, false, NO_KINDS)).toBe(0);
    expect(hiddenByKinds(LIST, new Set(['video']), ORIGINS, false, new Set(['story']))).toBe(4);
  });

  it('give a run the kind of its project, and keep a run whose project is gone', () => {
    const runs = [{ project: 'film' }, { project: 'plain' }, { project: 'gone' }, { project: 'api-gen-1' }];
    expect(visibleRuns(runs, LIST, new Set(['video', 'images']), ORIGINS, false, new Set(['story'])).map((r) => r.project)).toEqual(['film', 'gone']);
    expect(visibleRuns(runs, LIST, new Set(['video', 'images']), ORIGINS, false, NO_KINDS)).toHaveLength(4);
    expect(hiddenRunsByKinds(runs, LIST, new Set(['video', 'images']), ORIGINS, false, new Set(['story']))).toBe(2);
  });

  it('keep the runs of animations only with none chosen and the switch on', () => {
    const runs = [{ project: 'api-mm-1', mode: 'animation' }, { project: 'film' }];
    expect(visibleRuns(runs, LIST, new Set(['video']), ORIGINS, true, new Set(['story'])).map((r) => r.project)).toEqual(['film']);
    expect(visibleRuns(runs, LIST, new Set(['video']), ORIGINS, true).map((r) => r.project)).toEqual(['api-mm-1', 'film']);
  });
});
