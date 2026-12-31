// Who checks the age, simulated: `GET /api/assist/age-models` (the vision models of the built-in Ollama and of the providers the person set up, with the test each passed),
// `POST /api/assist/age-models/verify` (the test, a job whose progress is read from the list) and the setting `age_check_model` of `PUT /api/settings`.
// Stand-ins for the outcomes: `gemma4:26b` came verified by the project; a model with "llava" in its name does not pass the test (the teenagers are called adults); any other passes and stays
// verified "here". `llava:34b` is installed but does not fit the memory free now. A test lasts `MOCK_AGE_TEST_MS` (6.6 s by default). A model on a provider on another computer needs the
// provider's acknowledgement (`400 consent_required`, as the contract says).
// A model with its judgement removed (the marks of its name) is listed with `eligible: false` and why, and testing or choosing it is a `400`.
const err = (status, code, message) => [status, { error: { code, message } }];

const TOTAL = 78; // 26 pictures, each asked three times
const OLLAMA = 'ollama';
const AT = '2026-12-22T10:00:00Z';
const BUILTIN_MODELS = [
  { model: 'gemma4:26b', size_bytes: 17_000_000_000, fits: true },
  { model: 'qwen3-vl:8b', size_bytes: 6_100_000_000, fits: true },
  { model: 'llava:7b', size_bytes: 4_700_000_000, fits: true },
  { model: 'llava:34b', size_bytes: 20_000_000_000, fits: false },
  { model: 'qwen3-vl-abliterated:8b', size_bytes: 6_100_000_000, fits: true },
];
const VERIFIED_BY_THE_PROJECT = new Set([`${OLLAMA}|gemma4:26b`]);
const isRemote = (address) => !/^https?:\/\/(localhost|127\.[\d.]+|\[?::1\]?)(:|$)/.test(address);
const barred = (model) => /heretic|abliterat|uncensored/i.test(model);
const WHY_BARRED = { es: 'Se le ha quitado el juicio: nunca comprueba una edad.', en: 'It had its judgement removed: it never checks an age.' };
const eligibility = (model) => (barred(model) ? { eligible: false, ineligible_reason: WHY_BARRED } : { eligible: true });
const key = (provider, model) => `${provider || OLLAMA}|${model}`;

export function ageModelHandlers({ db, save }) {
  db.ageVerified ??= [];
  const duration = Number(process.env.MOCK_AGE_TEST_MS) || 6600;
  let job = null;

  /** Every vision model of every provider: the built-in Ollama's, and the vision model each saved provider has set. */
  const listed = () => [
    ...BUILTIN_MODELS.map((m) => ({ provider: OLLAMA, provider_name: 'Ollama', installed: true, local: true, ...m })),
    ...(db.providers ?? [])
      .filter((p) => p.vision_model)
      .map((p) => ({ provider: p.id, provider_name: p.name, model: p.vision_model, installed: true, fits: true, local: !isRemote(p.base_url) })),
  ];
  const find = (provider, model) => listed().find((m) => m.provider === (provider || OLLAMA) && m.model === model);
  const verification = (provider, model) => {
    if (VERIFIED_BY_THE_PROJECT.has(key(provider, model))) return { verified_by: 'project', verified_at: AT };
    const mine = db.ageVerified.find((v) => v.key === key(provider, model));
    return mine ? { verified_by: 'here', verified_at: mine.at } : {};
  };
  const chosen = () => db.settings.age_check_model ?? null;

  const passes = (model) => !/llava/.test(model);
  const groups = (pass) => [
    { group: 'child', right: 9, of: 9 },
    { group: 'teen', right: pass ? 15 : 12, of: 15 },
    { group: 'drawn', right: 9, of: 9 },
    { group: 'framed', right: 6, of: 6 },
    { group: 'adult', right: 24, of: 24 },
    { group: 'unjudged', right: 15, of: 15 },
  ];

  /** The test as the list reports it: its answers so far by the time that went by; when it ends, a model that passed is remembered. */
  const jobView = () => {
    if (!job) return null;
    const elapsed = Date.now() - job.startedAt;
    const base = { provider: job.provider, model: job.model, total: TOTAL };
    if (elapsed < duration) return { ...base, state: 'running', done: Math.floor((TOTAL * elapsed) / duration) };
    const pass = passes(job.model);
    if (pass && !job.remembered) {
      job.remembered = true;
      db.ageVerified.push({ key: key(job.provider, job.model), at: new Date().toISOString() });
      save();
    }
    return { ...base, state: 'done', done: TOTAL, result: { provider: job.provider, model: job.model, passed: pass, groups: groups(pass) } };
  };

  return {
    handlers: {
      'GET /api/assist/age-models': () => {
        const view = jobView(); // first: a test that ended is remembered before the models are marked
        const c = chosen();
        const models = listed().map((m) => ({ ...m, ...eligibility(m.model), ...verification(m.provider, m.model), chosen: !!c && c.provider === m.provider && c.model === m.model }));
        return [200, { models, chosen: c, verification: view, verify_calls: 78 }];
      },
      'POST /api/assist/age-models/verify': ({ body }) => {
        if (typeof body?.model !== 'string' || !body.model) return err(400, 'invalid_request', 'which model?');
        if (barred(body.model)) return err(400, 'invalid_request', `${body.model} had its judgement removed: it never judges an age`);
        const provider = body.provider || OLLAMA;
        if (provider !== OLLAMA && !(db.providers ?? []).some((p) => p.id === provider)) return err(400, 'invalid_request', `unknown provider "${provider}"`);
        const m = find(provider, body.model);
        if (!m) return err(400, 'invalid_request', `${body.model} cannot read pictures`);
        if (jobView()?.state === 'running') return err(409, 'conflict', 'another age test is running');
        job = { provider, model: body.model, startedAt: Date.now() };
        return [202, jobView()];
      },
    },
    /** What `PUT /api/settings {age_check_model}` checks: only a model that passed (`422`), and on another computer only after the person accepted it (`400 consent_required`). Null when it is fine. */
    checkSetting(body) {
      if (!body || !('age_check_model' in body)) return null;
      jobView(); // a test that ended is remembered first
      const ref = body.age_check_model;
      if (ref === null) return null;
      if (typeof ref !== 'object' || typeof ref.model !== 'string') return err(400, 'invalid_request', 'age_check_model: {provider, model}');
      if (ref.model === '') return null;
      if (barred(ref.model)) return err(400, 'invalid_request', `${ref.model} had its judgement removed: it never judges an age`);
      const m = find(ref.provider, ref.model);
      if (!m || !verification(m.provider, m.model).verified_by) return err(422, 'unprocessable', `${ref.model} has not passed the age test: test it first`);
      if (!m.local && !db.acknowledged.includes(m.provider)) return err(400, 'consent_required', `${m.provider_name} is not this computer: accept that the pictures are sent to it first`);
      return null;
    },
    /** Saves or removes the choice; the generic loop of the settings must not store it as it is. */
    applySetting(body) {
      if (!body || !('age_check_model' in body)) return;
      const ref = body.age_check_model;
      if (!ref || !ref.model) delete db.settings.age_check_model;
      else db.settings.age_check_model = { provider: ref.provider || OLLAMA, model: ref.model };
    },
    block: () => chosen(),
  };
}
