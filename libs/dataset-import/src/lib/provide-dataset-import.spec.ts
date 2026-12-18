import { TestBed } from '@angular/core/testing';
import { ApiClient } from '@lab/api-client';
import { firstValueFrom, of } from 'rxjs';

import { provideDatasetImport } from './provide-dataset-import';
import { DATASET_PORT } from './tokens';

/** An API client that records what is posted and answers an id. */
function fakeClient() {
  const bodies: unknown[] = [];
  return { bodies, client: { post: (_path: string, options: { body: unknown }) => (bodies.push(options.body), of({ id: 'x' })) } };
}

describe('provideDatasetImport', () => {
  it('gives the port the client of the dashboard, so what it imports is not listed as embedded', async () => {
    const { bodies, client } = fakeClient();
    TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: client }, provideDatasetImport({ lang: 'en', mode: 'video', client: 'example-name' })] });
    await firstValueFrom(TestBed.inject(DATASET_PORT).confirm('x', 'project: x'));
    expect(bodies).toEqual([{ id: 'x', yaml: 'project: x', client: 'example-name' }]);
  });

  it('sends none when the dashboard gives none', async () => {
    const { bodies, client } = fakeClient();
    TestBed.configureTestingModule({ providers: [{ provide: ApiClient, useValue: client }, provideDatasetImport({ lang: 'en', mode: 'video' })] });
    await firstValueFrom(TestBed.inject(DATASET_PORT).confirm('x', 'project: x'));
    expect(bodies).toEqual([{ id: 'x', yaml: 'project: x' }]);
  });
});
