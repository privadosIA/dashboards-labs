// The licences that are accepted whole before a download (MiniMax H3, Krea 2, FLUX.1 Kontext), simulated like the server does: their catalog entries with the
// terms of the licence (version, territory, acceptable-use policy and the request sentence), the download that is refused until `accept_licence` carries the
// licence's id, and the options that list the installed model as unavailable, with the reason, until the acceptance is recorded.
// State: `db.licences` = `{ accepted: [licence ids], installed: [entry ids] }`; `MOCK_LICENCES=pending` starts with the five entries installed and nothing
// accepted, to see the reasons; without it nothing is installed, so the options stay as they were.

const GB = 1024 ** 3;

export const H3_LICENCE_ID = 'minimax-h3-community';
export const KREA2_LICENCE_ID = 'krea2-community';
export const KONTEXT_LICENCE_ID = 'flux-dev-non-commercial';
export const KREA2_MODEL_ID = 'krea2-turbo-q4';

export const TERMS = {
  [H3_LICENCE_ID]: {
    id: H3_LICENCE_ID,
    name: 'MiniMax H3 Community License',
    version: '2026-08-02',
    url: 'https://example.invalid/minimax-h3-licence',
    summary: 'Free to use and change under the conditions of the licence and its acceptable-use policy.',
    commercial: 'conditions',
    territory: 'It applies in the world except the European Union, the United Kingdom, South Korea and the United States.',
    policy: 'You may not use H3 to break the law, to harm people or to make deceptive content.',
    policy_url: 'https://example.invalid/minimax-h3-policy',
    request: 'To use H3 in one of those places, ask MiniMax for a licence with the form at https://platform.minimax.io/h3-license.',
  },
  [KREA2_LICENCE_ID]: {
    id: KREA2_LICENCE_ID,
    name: 'Krea 2 Community License',
    version: '2026-06-01',
    url: 'https://example.invalid/krea2-licence',
    summary: 'Free for research and small businesses; its acceptable-use policy applies.',
    commercial: 'conditions',
    policy: 'Its acceptable-use policy bars obscene content and makes whoever deploys the model filter what is generated.',
    policy_url: 'https://example.invalid/krea2-policy',
  },
  [KONTEXT_LICENCE_ID]: {
    id: KONTEXT_LICENCE_ID,
    name: 'FLUX.1 [dev] Non-Commercial License',
    version: '2024-08-01',
    url: 'https://example.invalid/flux-dev-licence',
    summary: 'Non-commercial use only; its acceptable-use policy applies.',
    commercial: 'no',
    policy: 'You may not use the model to break the law or to make harmful content.',
    policy_url: 'https://example.invalid/flux-dev-policy',
  },
};

const entry = (id, over) => ({ description: 'A model the mock asks the licence of before it is downloaded.', size_bytes: 9 * GB, ...over, id });
const files = (...names) => names.map(([name, role]) => ({ name, role, url: `https://example.invalid/${name}` }));

export const ENTRIES = [
  entry('video-minimax-h3-ref2va-q4', { kind: 'video', name: 'MiniMax H3 (references)', vram_mb: 14336, licence_id: H3_LICENCE_ID, files: files(['h3-ref2va-q4.gguf', 'model'], ['h3-te.safetensors', 'text_encoder'], ['h3-vae.safetensors', 'vae']) }),
  entry('video-minimax-h3-fl2va-q4', { kind: 'video', name: 'MiniMax H3 (first and last frame)', vram_mb: 14336, licence_id: H3_LICENCE_ID, files: files(['h3-fl2va-q4.gguf', 'model'], ['h3-te.safetensors', 'text_encoder'], ['h3-vae.safetensors', 'vae']) }),
  entry('video-minimax-h3-anime2realism-lora', { kind: 'lora', name: 'MiniMax H3 Anime2Realism', size_bytes: GB, licence_id: H3_LICENCE_ID, files: files(['h3-anime2realism.safetensors', 'lora']) }),
  entry(KREA2_MODEL_ID, { kind: 'model', name: 'Krea 2 Turbo (Q4)', no_adult: true, styles: ['photo'], style_rank: 1, vram_mb: 10240, licence_id: KREA2_LICENCE_ID, files: files(['krea2_turbo-Q4_K_M.gguf', 'model'], ['krea2-te.safetensors', 'text_encoder'], ['krea2-vae.safetensors', 'vae']) }),
  entry('image-edit-flux-kontext-q4', { kind: 'model', edit: true, name: 'FLUX.1 Kontext (Q4)', vram_mb: 12288, commercial: 'no', licence_id: KONTEXT_LICENCE_ID, files: files(['flux1-kontext-dev-Q4.gguf', 'model'], ['clip_l.safetensors', 'clip_l'], ['t5xxl.safetensors', 't5xxl'], ['ae.safetensors', 'vae']) }),
];

export const licencesState = (db) =>
  (db.licences ??= process.env.MOCK_LICENCES === 'pending' ? { accepted: [], installed: ENTRIES.map((e) => e.id) } : { accepted: [], installed: [] });

const accepted = (db, licenceId) => licencesState(db).accepted.includes(licenceId);
const installed = (db, id) => licencesState(db).installed.includes(id);

/** The catalog with these entries, each as installed and accepted as the state says. */
export const withLicences = (db, catalog) => ({
  ...catalog,
  entries: [...catalog.entries, ...ENTRIES.map((e) => ({ ...e, installed: installed(db, e.id), licence: { ...TERMS[e.licence_id], accepted: accepted(db, e.licence_id) } }))],
});

/** What the person is told when an entry cannot be downloaded without the acceptance: the whole terms, as the server's message has them. */
const refusal = (licence) =>
  `the licence "${licence.id}" (${licence.name}, version ${licence.version}, ${licence.url}) has to be accepted before the download: ` +
  [licence.territory, licence.policy && `Acceptable-use policy: ${licence.policy} (${licence.policy_url})`, licence.request].filter(Boolean).join(' ') +
  ` Send accept_licence "${licence.id}" after the person agreed.`;

/**
 * `POST /api/downloads` of one of these entries: refused (400, `licence_acceptance_required`) until the request carries the licence's id; with it the
 * acceptance is recorded and the entry installs. Any other entry goes on to `next` (the handler that was there before).
 */
export function licenceHandlers({ db, save, ts, next }) {
  return {
    handlers: {
      // The acceptance without an install, for a model that is already on disk: the id of the path has to be the licence of a catalog entry and the body
      // has to repeat it (the person read it); repeating it keeps the first record.
      'POST /api/licences/{id}/accept': ({ params, body }) => {
        const licence = TERMS[params.id];
        if (!licence) return [404, { error: { code: 'not_found', message: `no catalog entry asks to accept the licence "${params.id}"` } }];
        if (body?.accept_licence !== params.id) {
          return [400, { error: { code: 'invalid_request', message: refusal(licence), reason: 'licence_acceptance_required' } }];
        }
        const state = licencesState(db);
        state.acceptances ??= {};
        if (!state.accepted.includes(licence.id)) state.accepted.push(licence.id);
        state.acceptances[licence.id] ??= { at: ts(), version: licence.version, ...(typeof body.client === 'string' && body.client ? { client: body.client } : {}) };
        save();
        return [200, { licence: { id: licence.id, accepted: true, acceptance: state.acceptances[licence.id] } }];
      },
      'POST /api/downloads': (ctx) => {
        const found = ENTRIES.find((e) => e.id === ctx.body?.id);
        if (!found) return next(ctx);
        const licence = TERMS[found.licence_id];
        if (!accepted(db, licence.id) && ctx.body.accept_licence !== licence.id) {
          return [400, { error: { code: 'invalid_request', message: refusal(licence), reason: 'licence_acceptance_required' } }];
        }
        const state = licencesState(db);
        if (!state.accepted.includes(licence.id)) state.accepted.push(licence.id);
        if (!state.installed.includes(found.id)) state.installed.push(found.id);
        const at = ts();
        const download = { id: `dl-${db.downloads.length + 1}`, state: 'succeeded', kind: 'model', name: found.name, files: found.files.map((f) => f.name), source: `catalog:${found.id}`, bytes: found.size_bytes, total: found.size_bytes, created_at: at, finished_at: at };
        db.downloads.unshift(download);
        save();
        return [202, { download }];
      },
    },
  };
}

const notAccepted = (licenceId, what) => {
  const licence = TERMS[licenceId];
  if (licenceId === H3_LICENCE_ID) {
    return `${what} is installed but its licence is not accepted on this server: it does not apply in the European Union, the United Kingdom, South Korea or the United States; accept the licence (${licenceId}) when you install it, or ask MiniMax for one at https://platform.minimax.io/h3-license`;
  }
  return `${what} is installed but its licence (${licence.id}) is not accepted on this server: accept it when you install it`;
};

/** The video options: the MiniMax H3 ones are unavailable, with the reason, while H3 is installed and its licence is not accepted. H3 is never the default. */
export const videoOptionsOf = (db, options) => {
  const h3 = ENTRIES.filter((e) => e.licence_id === H3_LICENCE_ID && e.kind === 'video').some((e) => installed(db, e.id));
  const pending = h3 && !accepted(db, H3_LICENCE_ID);
  return options.map((o) => {
    if (o.engine !== 'minimax-h3') return o;
    const { default: _d, ...rest } = o;
    return { ...rest, default: false, ...(pending ? { available: false, reason: notAccepted(H3_LICENCE_ID, 'MiniMax H3') } : {}) };
  });
};

/**
 * The image models: Kontext and Krea 2 are unavailable, with the reason, while installed and not accepted; Krea 2 is listed only once installed. A model that
 * stops being available is not the default any more: the first available one is.
 */
export const imageModelsWithLicences = (db, models) => {
  const out = models.map((m) => {
    if (m.id !== 'image-edit-flux-kontext-q4') return m;
    return installed(db, m.id) && !accepted(db, KONTEXT_LICENCE_ID) ? { ...m, available: false, default: false, reason: notAccepted(KONTEXT_LICENCE_ID, 'FLUX.1 Kontext') } : m;
  });
  if (installed(db, KREA2_MODEL_ID)) {
    const ok = accepted(db, KREA2_LICENCE_ID);
    out.push({ id: KREA2_MODEL_ID, name: 'Krea 2 Turbo', description: 'A fast generation model; never used for anything labelled for adults.', kind: 'img2img', no_adult: true, text_to_image: true, available: ok, ...(ok ? {} : { reason: notAccepted(KREA2_LICENCE_ID, 'Krea 2') }), strength: true, negative_prompt: true, max_variants: 4, default: false });
  }
  if (!out.some((m) => m.default && m.available)) {
    const first = out.find((m) => m.available);
    if (first) return out.map((m) => ({ ...m, default: m === first }));
  }
  return out;
};

/** The ids of the models that are never used for something labelled for adults (the catalog's `no_adult`; Ideogram is by its family). */
export const NO_ADULT_MODEL_IDS = [KREA2_MODEL_ID];
