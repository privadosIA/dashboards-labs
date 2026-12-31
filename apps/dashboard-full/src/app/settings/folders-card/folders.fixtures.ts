import { Folder, FolderJob, FoldersResponse } from '../../core/api.models';

/** What the specs of the folders card use to say what the server answers. */
export const folder = (over: Partial<Folder> = {}): Folder => ({
  role: 'models',
  dir: '/srv/veritmo/models',
  source: 'install',
  locked: false,
  available: true,
  free_bytes: 212_000_000_000,
  total_bytes: 1_000_000_000_000,
  used_bytes: 120_000_000_000,
  ...over,
});

export const media = (over: Partial<Folder> = {}): Folder =>
  folder({ role: 'media', dir: '/srv/demo/media', source: 'default', free_bytes: 86_000_000_000, total_bytes: 500_000_000_000, used_bytes: 14_000_000_000, layout: 'links', ...over });

export const job = (over: Partial<FolderJob> = {}): FolderJob => ({
  id: 'fold-1',
  role: 'models',
  from: '/srv/veritmo/models',
  to: '/mnt/nas/models',
  mode: 'copy',
  state: 'copying',
  files_total: 1380,
  files_done: 345,
  bytes_total: 120_000_000_000,
  bytes_done: 30_000_000_000,
  rate_bytes_per_second: 10_000_000_000,
  eta_seconds: 9,
  current_file: 'sd/model-345.bin',
  verified: false,
  ...over,
});

export const answer = (over: Partial<FoldersResponse> = {}): FoldersResponse => ({
  folders: [folder(), media()],
  locked: false,
  restart: { pending: false, how: 'none' },
  ...over,
});

/** The body of a refusal (409) or a 422. */
export const refusal = (reason: string, extra: Record<string, unknown> = {}) => ({ error: { code: 'conflict', message: 'x', reason }, ...extra });
