// What the calls to the language models add up to (`GET /api/usage` and its siblings): a fixture of calls over the last 14 days, the price table and the person's own
// prices, the report with its filters and groups, the CSV, recalculating and forgetting. The days are counted back from today, so the fixture always has a "last 7 days".
// MOCK_USAGE=local keeps only the calls of this machine (nothing costs, no compression) and MOCK_USAGE=none keeps no call at all.

const err = (status, code, message) => [status, { error: { code, message } }];

const DAY = 86_400_000;
const TASKS = ['assistant', 'describe_image', 'describe_video', 'quality', 'motion_graphics', 'provider_test', 'other'];
const GROUPS = ['day', 'provider', 'model', 'task', 'project'];
const RESULTS = ['shrunk', 'not_shrunk', 'down', 'refused', 'too_large'];
const PROVIDERS = { ollama: 'Ollama', openai: 'OpenAI', anthropic: 'Anthropic' };
const PRICES_AS_OF = '2026-12-01';

/** The table that ships with the program (USD per million tokens). Gemini's `gemini-new` has an introductory price. */
const DEFAULT_PRICES = [
  { provider: 'openai', model: 'gpt-4.1', input: 2, cached_input: 0.5, output: 8, as_of: PRICES_AS_OF, source: 'https://platform.openai.com/docs/pricing' },
  { provider: 'anthropic', model: 'claude-sonnet-5-5', input: 3, cached_input: 0.3, output: 15, as_of: PRICES_AS_OF, source: 'https://www.anthropic.com/pricing' },
  { provider: 'gemini', model: 'gemini-new', input: 0.3, output: 2.5, as_of: PRICES_AS_OF, until: '2026-12-31', then: { input: 1, output: 5 } },
];

const dayOf = (t) => String(t).slice(0, 10);
const money = (n) => Math.round(n * 1e8) / 1e8;

/** The calls of the fixture: `[days ago, task, provider, model, tokens in, cached, out, estimated, ms, result, project, price source]`. */
const CALLS = [
  [0, 'assistant', 'ollama', 'gemma4:26b', 1800, 0, 420, false, 6200, 'ok', 'demo-musica'],
  [0, 'describe_image', 'ollama', 'gemma4:26b', 900, 0, 210, false, 4100, 'ok', 'demo-imagenes'],
  [0, 'assistant', 'openai', 'gpt-4.1', 2400, 1200, 600, false, 3100, 'ok', 'demo-musica'],
  [1, 'assistant', 'openai', 'gpt-4.1', 3100, 0, 780, false, 3900, 'ok', 'demo-musica'],
  [1, 'quality', 'openai', 'gpt-4.1', 1500, 500, 300, false, 2200, 'ok', 'demo-imagenes'],
  [1, 'assistant', 'ollama', 'gemma4:26b', 1200, 0, 300, false, 5200, 'ok', 'demo-musica'],
  [2, 'motion_graphics', 'anthropic', 'claude-sonnet-5-5', 5200, 2000, 1900, false, 11800, 'ok', 'demo-animacion'],
  [2, 'assistant', 'ollama', 'gemma4:26b', 1600, 0, 380, true, 5900, 'ok', 'demo-animacion'],
  [2, 'other', 'openai', 'some-new-model', 800, 0, 200, false, 1800, 'ok', 'demo-musica'],
  [3, 'describe_video', 'ollama', 'gemma4:26b', 4200, 0, 650, false, 22000, 'ok', 'demo-video'],
  [3, 'assistant', 'openai', 'gpt-4.1', 2000, 0, 500, false, 2800, 'error', 'demo-musica'],
  [3, 'provider_test', 'openai', 'gpt-4.1', 20, 0, 5, true, 700, 'ok', null],
  [4, 'quality', 'ollama', 'gemma4:26b', 1300, 0, 280, false, 4800, 'ok', 'demo-imagenes'],
  [4, 'assistant', 'anthropic', 'claude-sonnet-5-5', 2700, 0, 900, false, 6400, 'ok', 'demo-musica'],
  [4, 'other', 'openai', 'some-new-model', 1100, 0, 260, true, 2100, 'ok', 'demo-musica'],
  [5, 'assistant', 'ollama', 'gemma4:26b', 1900, 0, 450, false, 6600, 'ok', 'demo-musica'],
  [5, 'motion_graphics', 'ollama', 'gemma4:26b', 3800, 0, 1500, false, 25000, 'ok', 'demo-animacion'],
  [6, 'describe_image', 'openai', 'gpt-4.1', 1000, 0, 230, false, 2500, 'ok', 'demo-imagenes'],
  [6, 'assistant', 'ollama', 'gemma4:26b', 1400, 0, 350, false, 5400, 'ok', 'demo-video'],
  [7, 'assistant', 'openai', 'gpt-4.1', 2200, 800, 540, false, 3000, 'ok', 'demo-musica'],
  [8, 'quality', 'ollama', 'gemma4:26b', 1100, 0, 240, false, 4300, 'ok', 'demo-imagenes'],
  [8, 'assistant', 'ollama', 'gemma4:26b', 1700, 0, 410, false, 6100, 'error', 'demo-musica'],
  [9, 'describe_video', 'ollama', 'gemma4:26b', 3900, 0, 600, false, 21000, 'ok', 'demo-video'],
  [10, 'assistant', 'anthropic', 'claude-sonnet-5-5', 3000, 1000, 800, false, 6800, 'ok', 'demo-animacion'],
  [10, 'assistant', 'ollama', 'gemma4:26b', 1500, 0, 360, false, 5700, 'ok', 'demo-musica'],
  [11, 'other', 'ollama', 'gemma4:26b', 600, 0, 120, true, 3200, 'ok', null],
  [12, 'assistant', 'openai', 'gpt-4.1', 2600, 0, 640, false, 3300, 'ok', 'demo-imagenes'],
  [13, 'motion_graphics', 'ollama', 'gemma4:26b', 4100, 0, 1700, false, 27000, 'ok', 'demo-animacion'],
  [13, 'assistant', 'ollama', 'gemma4:26b', 1300, 0, 310, false, 5000, 'ok', 'demo-musica'],
];

/** What the text compression service shrank: `[days ago, engine, result, chars in, chars out, ms, model it went to, remote]`. */
const COMPRESSIONS = [
  [0, 'learned', 'shrunk', 12000, 5200, 380, 'gpt-4.1', true],
  [0, 'learned', 'shrunk', 9000, 4100, 310, 'gemma4:26b', false],
  [1, 'extractive', 'shrunk', 8000, 3900, 90, 'gpt-4.1', true],
  [1, 'learned', 'not_shrunk', 6000, 6000, 260, 'gemma4:26b', false],
  [2, 'extractive', 'shrunk', 15000, 6100, 120, 'claude-sonnet-5-5', true],
  [3, 'learned', 'down', 0, 0, 40, 'gemma4:26b', false],
  [4, 'extractive', 'refused', 0, 0, 20, 'gpt-4.1', true],
  [5, 'learned', 'too_large', 0, 0, 15, 'gemma4:26b', false],
  [6, 'extractive', 'shrunk', 7000, 3300, 85, 'some-new-model', true],
  [9, 'learned', 'shrunk', 11000, 4900, 350, 'gpt-4.1', true],
];

/** The sort of a table of groups: by calls, the biggest first; the days in order. */
const byCalls = (a, b) => b.calls - a.calls || (a.key < b.key ? -1 : 1);

export function usageHandlers({ db, save }) {
  const mode = process.env.MOCK_USAGE;
  if (!db.usage) {
    const now = Date.now();
    const day = (n) => new Date(now - n * DAY).toISOString().slice(0, 10);
    const keep = (c) => mode !== 'none' && (mode !== 'local' || c[2] === 'ollama');
    db.usage = {
      overrides: [],
      calls: CALLS.filter(keep).map((c, i) => {
        const [ago, task, provider, model, tokensIn, cached, out, estimated, ms, result, project] = c;
        return {
          time: `${day(ago)}T${String(8 + (i % 10)).padStart(2, '0')}:${String((i * 7) % 60).padStart(2, '0')}:00Z`,
          task, provider, remote: provider !== 'ollama', model, tokens_in: tokensIn, tokens_cached: cached, tokens_out: out,
          estimated, duration_ms: ms, result, project, job: project ? `run-${1000 + i}` : null,
          cost_usd: provider === 'ollama' ? 0 : null,
          cost_source: provider === 'ollama' ? 'local' : null,
        };
      }),
      compressions: mode === 'none' || mode === 'local' ? [] : COMPRESSIONS.map(([ago, engine, result, charsIn, charsOut, ms, model, remote], i) => ({
        time: `${day(ago)}T${String(9 + (i % 8)).padStart(2, '0')}:30:00Z`, engine, result, chars_in: charsIn, chars_out: charsOut, duration_ms: ms, model, remote,
      })),
    };
    // The calls the table priced when they were made keep that price (what `recalculate` can change later).
    for (const c of db.usage.calls) {
      if (!c.remote) continue;
      const cost = costOf(c, effective(db), c.time);
      if (cost !== null) Object.assign(c, { cost_usd: cost, cost_source: 'table' });
    }
    // One call answered with the cost the provider itself reported: never touched by `recalculate`.
    const reported = db.usage.calls.find((c) => c.provider === 'anthropic');
    if (reported) Object.assign(reported, { cost_usd: 0.0421, cost_source: 'provider' });
  }

  /** The calls the filters let through. Throws an array answer for a value the server refuses. */
  function select(query) {
    const get = (k) => (query.get(k) ?? '') || undefined;
    for (const k of ['from', 'to']) {
      const v = get(k);
      if (v !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { refused: err(400, 'invalid_request', `${k}: a day as YYYY-MM-DD`) };
    }
    const remote = get('remote');
    if (remote !== undefined && remote !== 'true' && remote !== 'false') return { refused: err(400, 'invalid_request', 'remote: true or false') };
    const task = get('task');
    if (task !== undefined && !TASKS.includes(task)) return { refused: err(400, 'invalid_request', `task: one of ${TASKS.join(', ')}`) };
    const group = get('group');
    if (group !== undefined && !GROUPS.includes(group)) return { refused: err(400, 'invalid_request', `group: one of ${GROUPS.join(', ')}`) };
    const f = { from: get('from'), to: get('to'), project: get('project'), provider: get('provider'), model: get('model'), task, remote, group };
    const inDays = (t) => (!f.from || dayOf(t) >= f.from) && (!f.to || dayOf(t) <= f.to);
    const price = effective(db);
    const calls = db.usage.calls
      .filter((c) => inDays(c.time) && (!f.project || c.project === f.project) && (!f.provider || c.provider === f.provider) && (!f.model || c.model === f.model) && (!f.task || c.task === f.task) && (f.remote === undefined || c.remote === (f.remote === 'true')))
      // a call with no cost yet is priced by the table as it is now, so that setting a price shows on the next report
      .map((c) => (c.cost_usd === null && c.remote ? { ...c, cost_usd: costOf(c, price, c.time) } : c));
    const compressions = db.usage.compressions.filter((z) => inDays(z.time) && (f.remote === undefined || z.remote === (f.remote === 'true')) && (!f.model || z.model === f.model));
    return { f, calls, compressions, price };
  }

  const totalsOf = (calls) => {
    const priced = calls.filter((c) => c.cost_usd !== null);
    return {
      calls: calls.length,
      tokens_in: sum(calls, 'tokens_in'), tokens_cached: sum(calls, 'tokens_cached'), tokens_out: sum(calls, 'tokens_out'), duration_ms: sum(calls, 'duration_ms'),
      errors: calls.filter((c) => c.result !== 'ok').length,
      cost_usd: priced.length ? money(priced.reduce((n, c) => n + c.cost_usd, 0)) : null,
      estimated_calls: calls.filter((c) => c.estimated).length,
      remote_calls: calls.filter((c) => c.remote).length,
      local_calls: calls.filter((c) => !c.remote).length,
    };
  };

  const compressionOf = (list, price) => {
    const shrunk = list.filter((z) => z.result === 'shrunk');
    const tokens = (chars) => Math.round(chars / 4);
    const charsIn = sum(shrunk, 'chars_in');
    const charsOut = sum(shrunk, 'chars_out');
    const saved = tokens(charsIn - charsOut);
    const dollars = shrunk.map((z) => (z.remote ? inputPrice(price, z.model) : 0)).map((p, i) => (p === null ? null : (tokens(shrunk[i].chars_in - shrunk[i].chars_out) * p) / 1e6));
    const known = dollars.filter((d) => d !== null);
    return {
      count: list.length, chars_in: charsIn, chars_out: charsOut, tokens_in: tokens(charsIn), tokens_out: tokens(charsOut), tokens_saved: saved,
      saved_pct: charsIn ? Math.round(((charsIn - charsOut) / charsIn) * 1000) / 10 : 0,
      saved_usd: shrunk.length && !known.length ? null : money(known.reduce((n, d) => n + d, 0)),
      duration_ms: sum(list, 'duration_ms'),
    };
  };

  const keyOf = { day: (c) => dayOf(c.time), provider: (c) => c.provider, model: (c) => c.model, task: (c) => c.task, project: (c) => c.project ?? '' };

  return {
    'GET /api/usage': ({ query }) => {
      const { refused, f, calls, compressions, price } = select(query);
      if (refused) return refused;
      const buckets = new Map();
      if (f.group) for (const c of calls) buckets.set(keyOf[f.group](c), [...(buckets.get(keyOf[f.group](c)) ?? []), c]);
      const groups = [...buckets].map(([key, list]) => ({ key, ...(f.group === 'provider' ? { label: PROVIDERS[key] ?? key } : {}), ...totalsOf(list) }));
      groups.sort(f.group === 'day' ? (a, b) => (a.key < b.key ? -1 : 1) : byCalls);
      const missing = new Map();
      for (const c of calls) if (c.remote && c.cost_usd === null) missing.set(`${c.provider}/${c.model}`, { model: c.model, provider_id: c.provider, calls: (missing.get(`${c.provider}/${c.model}`)?.calls ?? 0) + 1 });
      const by = (key) => [...groupBy(compressions, key)].map(([k, list]) => ({ key: k, ...compressionOf(list, price) })).sort(byCalls2);
      const compression = { ...compressionOf(compressions, price), ...(compressions.length ? { service_stats: 'http://localhost:8787/stats', by_engine: by('engine'), by_result: byResultOrder(by('result')) } : {}) };
      return [200, {
        ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}), ...(f.group ? { group: f.group } : {}),
        totals: totalsOf(calls), groups, without_price: [...missing.values()].sort((a, b) => b.calls - a.calls), compression,
        all_local: !calls.some((c) => c.remote), prices_as_of: PRICES_AS_OF,
      }];
    },

    'GET /api/usage/export.csv': ({ query }) => {
      const { refused, calls } = select(query);
      if (refused) return refused;
      const head = ['time', 'task', 'provider', 'provider_name', 'remote', 'model', 'tokens_in', 'tokens_cached', 'tokens_out', 'estimated', 'duration_ms', 'result', 'cost_usd', 'cost_source', 'project', 'job', 'device', 'calls'];
      const rows = calls.map((c) => [c.time, c.task, c.provider, PROVIDERS[c.provider] ?? c.provider, c.remote, c.model, c.tokens_in, c.tokens_cached, c.tokens_out, c.estimated, c.duration_ms, c.result, c.cost_usd ?? '', c.cost_source ?? '', c.project ?? '', c.job ?? '', 'mock', 1]);
      const cell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
      return [200, [head, ...rows].map((r) => r.map(cell).join(',')).join('\n') + '\n', 'text/csv'];
    },

    'DELETE /api/usage': ({ query }) => {
      const before = query.get('before');
      if (!before || !/^\d{4}-\d{2}-\d{2}$/.test(before)) return err(400, 'invalid_request', 'before: a day as YYYY-MM-DD');
      const had = db.usage.calls.length;
      db.usage.calls = db.usage.calls.filter((c) => dayOf(c.time) >= before);
      db.usage.compressions = db.usage.compressions.filter((z) => dayOf(z.time) >= before);
      save();
      return [200, { deleted: had - db.usage.calls.length }];
    },

    'GET /api/usage/prices': () => [200, pricesBody(db)],

    'PUT /api/usage/prices': ({ body }) => {
      const list = body?.prices;
      if (!Array.isArray(list)) return err(400, 'invalid_request', 'prices: a list');
      const seen = new Set();
      for (const [i, p] of list.entries()) {
        if (!p || typeof p.model !== 'string' || !p.model.trim()) return err(400, 'invalid_request', `prices[${i}].model: the name of a model`);
        for (const k of ['input', 'cached_input', 'output']) {
          if (p[k] === undefined && k !== 'input' && k !== 'output') continue;
          if (typeof p[k] !== 'number' || !Number.isFinite(p[k]) || p[k] < 0 || p[k] > 10000) return err(400, 'invalid_request', `prices[${i}].${k}: a number from 0 to 10000 (USD per million tokens)`);
        }
        const id = `${p.provider ?? ''}/${p.model}`;
        if (seen.has(id)) return err(400, 'invalid_request', `prices[${i}]: "${p.model}" is twice`);
        seen.add(id);
      }
      db.usage.overrides = list.map((p) => ({ ...p, as_of: new Date().toISOString().slice(0, 10), custom: true }));
      save();
      return [200, pricesBody(db)];
    },

    'POST /api/usage/recalculate': () => {
      const price = effective(db);
      let changed = 0;
      for (const c of db.usage.calls) {
        if (!c.remote || c.cost_source === 'provider') continue;
        const cost = costOf(c, price, c.time);
        if (cost === c.cost_usd) continue;
        Object.assign(c, { cost_usd: cost, cost_source: cost === null ? null : 'table' });
        changed++;
      }
      save();
      return [200, { recalculated: changed }];
    },
  };
}

const sum = (list, key) => list.reduce((n, x) => n + x[key], 0);
const groupBy = (list, key) => list.reduce((m, x) => m.set(x[key], [...(m.get(x[key]) ?? []), x]), new Map());
const byCalls2 = (a, b) => b.count - a.count || (a.key < b.key ? -1 : 1);
/** The results in the order the contract names them, those that happened. */
const byResultOrder = (rows) => [...rows].sort((a, b) => RESULTS.indexOf(a.key) - RESULTS.indexOf(b.key));

/** The price of a model today: the person's own over the shipped one, an introductory price switching to `then` the day after `until`. */
function effective(db) {
  const own = db.usage.overrides;
  return [...own, ...DEFAULT_PRICES.filter((d) => !own.some((o) => o.model === d.model && (o.provider ?? '') === (d.provider ?? '')))];
}
function priceOf(list, model, at) {
  const p = list.find((x) => x.model === model);
  if (!p) return null;
  if (p.until && dayOf(at) > p.until && p.then) return { input: p.then.input ?? p.input, cached_input: p.then.cached_input ?? p.cached_input ?? p.then.input ?? p.input, output: p.then.output ?? p.output };
  return { input: p.input, cached_input: p.cached_input || p.input, output: p.output };
}
const inputPrice = (list, model) => priceOf(list, model, new Date().toISOString())?.input ?? null;
function costOf(call, list, at) {
  const p = priceOf(list, call.model, at);
  if (!p) return null;
  return money(((call.tokens_in - call.tokens_cached) * p.input + call.tokens_cached * p.cached_input + call.tokens_out * p.output) / 1e6);
}
function pricesBody(db) {
  return {
    as_of: PRICES_AS_OF,
    note: 'Check these prices against the provider\'s page: they change.',
    defaults: DEFAULT_PRICES,
    overrides: db.usage.overrides,
    effective: effective(db).map((p) => ({ ...p, ...(db.usage.overrides.includes(p) ? { custom: true } : {}) })),
  };
}
