import { VIDEOCLIP_BASE } from './core/options';
import { videoclipRoutes } from './routes';

describe('videoclipRoutes', () => {
  it('has the page of a song, with the song as the route parameters', async () => {
    const [root] = videoclipRoutes();
    const page = root.children?.[0];
    expect(page?.path).toBe('song/:project/:track/:variant');
    expect(await page?.loadComponent?.()).toBeTruthy();
  });

  it('tells the screens where the host mounted it', () => {
    const [root] = videoclipRoutes({ base: '/videoclip' });
    expect(root.providers).toEqual([{ provide: VIDEOCLIP_BASE, useValue: '/videoclip' }]);
    expect((videoclipRoutes()[0].providers as { useValue: string }[])[0].useValue).toBe('');
  });
});
