import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { StartedStoriesStore } from './started-stories.store';

describe('StartedStoriesStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
  });

  it('remembers the projects made with the Story button across visits', () => {
    TestBed.inject(StartedStoriesStore).add('tale');
    TestBed.resetTestingModule();
    expect(TestBed.inject(StartedStoriesStore).has('tale')).toBe(true);
    expect(TestBed.inject(StartedStoriesStore).has('other')).toBe(false);
  });

  it('forgets the ids the server now gives a kind', () => {
    const store = TestBed.inject(StartedStoriesStore);
    store.add('tale');
    store.add('gone');
    store.forget(['gone', 'x']);
    expect([...store.ids()]).toEqual(['tale']);
    expect(JSON.parse(localStorage.getItem('mo.startedStories') ?? '[]')).toEqual(['tale']);
  });

  it('starts empty when the stored value is not a list', () => {
    localStorage.setItem('mo.startedStories', '{"a":1}');
    expect(TestBed.inject(StartedStoriesStore).ids().size).toBe(0);
  });
});
