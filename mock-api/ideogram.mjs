// Ideogram 4.6, the third engine of Retouch, simulated: its two catalog entries (Q4 and Q8, with the non-commercial licence the person must
// accept), the download that is refused until `accept_licence` carries the licence's id, and the state the videoclip project reads to know
// whether it is ready (installed, licence accepted). State: `db.ideogram` = `{ accepted, installed: [entry ids] }`; `MOCK_IDEOGRAM=ready`
// starts with Q4 installed and its licence accepted.
const GB = 1024 ** 3;
export const IDEOGRAM_LICENCE_ID = 'ideogram-non-commercial';

const LICENCE = {
  id: IDEOGRAM_LICENCE_ID,
  name: 'Ideogram 4.6 non-commercial licence',
  commercial: 'no',
  summary: 'Free for personal and research use; commercial use is not allowed.',
  url: 'https://example.invalid/ideogram-4-6-licence',
};

const entry = (id, name, description, bytes, quant, over = {}) => ({
  id,
  kind: 'model',
  edit: true,
  family: 'ideogram4',
  name,
  description,
  size_bytes: bytes,
  vram_mb: 10240,
  files: [
    { name: `ideogram_4.6-${quant}.gguf`, role: 'model', url: 'https://example.invalid/ideogram' },
    { name: 'Qwen3-VL-8B-Instruct-Q4_K_M.gguf', role: 'llm', url: 'https://example.invalid/qwen3-vl-8b' },
    { name: 'flux2-vae.safetensors', role: 'vae', url: 'https://example.invalid/flux2-vae' },
  ],
  commercial: 'no',
  preset: { steps: 12, cfg_scale: 1, resolution: '1024x576' },
  licence_id: IDEOGRAM_LICENCE_ID,
  ...over,
});

const ENTRIES = [
  entry('ideogram-4-6-q4', 'Ideogram 4.6 (Q4)', 'Keeps the face, the hair and the clothes of each person; up to four reference pictures. Not for commercial use.', Math.round(9.5 * GB), 'Q4_K_M'),
  entry('ideogram-4-6-q8', 'Ideogram 4.6 (Q8)', 'The same, bigger and no better.', Math.round(15 * GB), 'Q8_0'),
];

export const ideogramState = (db) => (db.ideogram ??= process.env.MOCK_IDEOGRAM === 'ready' ? { accepted: true, installed: ['ideogram-4-6-q4'] } : { accepted: false, installed: [] });
export const ideogramInstalled = (db) => ideogramState(db).installed.length > 0;
export const ideogramReady = (db) => ideogramInstalled(db) && ideogramState(db).accepted;

/** The catalog with the Ideogram entries, each as installed and accepted as the state says. */
export const withIdeogram = (db, catalog) => ({
  ...catalog,
  entries: [...catalog.entries, ...ENTRIES.map((e) => ({ ...e, installed: ideogramState(db).installed.includes(e.id), licence: { ...LICENCE, accepted: ideogramState(db).accepted } }))],
});

export function ideogramHandlers({ db, save, ts }) {
  return {
    handlers: {
      // A download: an Ideogram entry is refused (422) until the request carries the licence's id; any other entry is a download that already finished.
      'POST /api/downloads': ({ body }) => {
        const id = body?.id;
        if (typeof id !== 'string' || !id) return [400, { error: { code: 'invalid_request', message: 'id (a catalog entry) is required' } }];
        const found = ENTRIES.find((e) => e.id === id);
        const state = ideogramState(db);
        if (found && !state.accepted && body.accept_licence !== IDEOGRAM_LICENCE_ID) {
          return [422, { error: { code: 'licence_not_accepted', message: `the licence "${IDEOGRAM_LICENCE_ID}" is not accepted: the download needs accept_licence "${IDEOGRAM_LICENCE_ID}"` } }];
        }
        if (found) {
          state.accepted = true;
          if (!state.installed.includes(id)) state.installed.push(id);
        }
        const at = ts();
        const download = { id: `dl-${db.downloads.length + 1}`, state: 'succeeded', kind: 'model', name: found?.name ?? id, files: (found?.files ?? []).map((f) => f.name), source: `catalog:${id}`, bytes: found?.size_bytes ?? 0, total: found?.size_bytes ?? 0, created_at: at, finished_at: at };
        db.downloads.unshift(download);
        save();
        return [202, { download }];
      },
    },
  };
}

/** The id of the model in the options is the id of its catalog entry (the real server's is `image-edit-ideogram-4-6-q4`). */
export const IDEOGRAM_MODEL_ID = 'image-edit-ideogram-4-6-q4';

/** The Ideogram model of `GET /api/generation/options`: listed first, and the default only when it is ready (installed and its licence accepted). */
export const ideogramImageModel = (db) => {
  const installed = ideogramInstalled(db);
  const accepted = ideogramState(db).accepted;
  const reason = !installed ? 'Ideogram 4.6 is not installed' : !accepted ? 'its licence is not accepted on this server' : undefined;
  return {
    id: IDEOGRAM_MODEL_ID,
    name: 'Ideogram 4.6',
    description: 'Changes the picture by its prompt and keeps the face, the hair and the clothes; up to four references. Not for commercial use.',
    kind: 'instruction',
    family: 'ideogram4',
    no_adult: true,
    text_to_image: true,
    available: !reason,
    ...(reason ? { reason } : {}),
    ...(!installed ? { model_missing: true, hint: 'Download Ideogram 4.6 in Models and try again.' } : {}),
    strength: false,
    negative_prompt: false,
    max_variants: 1,
    default: !reason,
  };
};

/** The image models as the server lists them: Ideogram first, and the Kontext default only while Ideogram is not the one taken. */
export const imageModelsOf = (db, models) => {
  const ideogram = ideogramImageModel(db);
  return [ideogram, ...models.map((m) => (ideogram.default ? { ...m, default: false } : m))];
};
