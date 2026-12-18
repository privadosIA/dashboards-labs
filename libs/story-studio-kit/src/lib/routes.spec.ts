import { storyRoutes } from './routes';
import { STORY_BASE } from './core/options';

describe('storyRoutes', () => {
  it('opens the page of a project at :project, under the base the host gave', () => {
    const [root] = storyRoutes({ base: '/story' });
    expect(root.providers).toEqual([{ provide: STORY_BASE, useValue: '/story' }]);
    expect(root.children?.map((r) => r.path)).toEqual([':project']);
  });

  it('is mounted at the root of the host when no base is given', () => {
    expect(storyRoutes()[0].providers).toEqual([{ provide: STORY_BASE, useValue: '' }]);
  });
});
