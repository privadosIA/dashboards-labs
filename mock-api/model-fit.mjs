// What each model does on THIS machine (`fit`), and the licence of a model that was already in the folder, simulated like the server does it:
// `GET /api/assets/catalog` and `GET /api/assets` carry `fit` on every entry (`ready`, `tight`, `unfit`, `unknown`, with the reasons in reading order, each
// in Spanish and English) and `licence` where an acceptance is asked. The memory is the machine's TOTAL (a container's, inside one), never what is free.
// `MOCK_MACHINE_FIT` picks the machine: `6`, `8`, `12`, `16` (the default) are the GB of the one card; `two` has a 8 GB and a 16 GB card; `none` has no card;
// `container` is a container with 20 GB of memory. `MOCK_PROGRAMS=built` says the program Ideogram needs is built.
// Not here: the licence of a model that is not on disk (it is accepted when it is downloaded, see licences.mjs).
import { TERMS, licencesState } from './licences.mjs';

const GB = 1024 ** 3;
const MB = 1024 ** 2;

export const MACHINES = {
  6: { ram_gb: 32, cards: [6] },
  8: { ram_gb: 32, cards: [8] },
  12: { ram_gb: 32, cards: [12] },
  16: { ram_gb: 32, cards: [16] },
  two: { ram_gb: 32, cards: [8, 16] },
  none: { ram_gb: 16, cards: [] },
  container: { ram_gb: 20, cards: [16], container: true },
};
export const machine = () => MACHINES[process.env.MOCK_MACHINE_FIT ?? '16'] ?? MACHINES[16];

/** What the mock knows a model asks for when the entry does not say (the real catalog has it all). */
const NEEDS = {
  'video-minimax-h3-ref2va-q4': { ram_gb: 24 },
  'video-minimax-h3-fl2va-q4': { ram_gb: 24 },
  wan5b: { ram_gb: 24 },
  'krea2-turbo-q4': { ram_gb: 16 },
};
/** The entries that need another program of the server, and the function of `/setup/` that installs it. */
const PROGRAMS = { 'ideogram-4-6-q4': { program: 'sd-ideogram', setup_feature: 'pictures.ideogram' }, 'ideogram-4-6-q8': { program: 'sd-ideogram', setup_feature: 'pictures.ideogram' } };
/** The entries whose result is judged by a local model that checks age. */
const AGE_JUDGE = ['video-control-motion-q4'];
/** The kinds that need no card or memory worth saying: a voice, a LoRA, an adapter. */
const LIGHT = ['voice', 'lora', 'adapter', 'transcription'];

const t = (es, en) => ({ es, en });
const ceil = (n) => Math.ceil(n);
const text = (code, d) => {
  switch (code) {
    case 'missing_program':
      return t(`Falta el programa ${d.program}: se instala con «${d.setup_feature}» en la instalación`, `The program ${d.program} is missing: it is installed with “${d.setup_feature}” in the setup`);
    case 'incomplete_files':
      return t(`Faltan ficheros o están cortados: ${d.files.join(', ')}`, `Some files are missing or cut short: ${d.files.join(', ')}`);
    case 'no_age_judge':
      return t('No hay un modelo local que compruebe la edad: sin él no se puede usar', 'There is no local model to check age: it cannot be used without one');
    case 'no_ram':
      return t(`Falta RAM: pide ${d.needed_gb} GB, hay ${d.have_gb}`, `Not enough RAM: it asks for ${d.needed_gb} GB, there are ${d.have_gb}`);
    case 'no_vram':
      return d.largest_gb
        ? t(`No cabe en la tarjeta: pide ${d.needed_gb} GB y la mayor tiene ${d.largest_gb}`, `It does not fit the card: it asks for ${d.needed_gb} GB and the largest has ${d.largest_gb}`)
        : t(`Pide una tarjeta gráfica de ${d.needed_gb} GB y este equipo no tiene ninguna`, `It asks for a ${d.needed_gb} GB graphics card and this machine has none`);
    case 'tight_vram':
      return t(`Cabe justo en la tarjeta: pide ${d.needed_gb} GB y tiene ${d.largest_gb}`, `It fits the card just: it asks for ${d.needed_gb} GB and it has ${d.largest_gb}`);
    case 'slow':
      return t('Irá lento: usa la memoria del sistema porque la tarjeta es pequeña', 'It will be slow: it uses system memory because the card is small');
    case 'unknown_requirements':
      return t('No sabemos qué pide este modelo: no podemos decir si funciona', 'We do not know what this model asks for: we cannot say whether it works');
    case 'licence_unaccepted':
      return t('Su licencia no se ha aceptado en este servidor', 'Its licence has not been accepted on this server');
    default:
      return t(code, code);
  }
};
const reason = (code, severity, detail) => ({ code, severity, text: text(code, detail ?? {}), ...(detail ? { detail } : {}) });

/** The `fit` of one entry on the machine, from what the entry says it needs. `incomplete` and `licence` are what the files and the acceptances say. */
export function fitOf(entry, { m = machine(), licenceAccepted = true } = {}) {
  const reasons = [];
  const id = entry.id;
  const program = PROGRAMS[id];
  if (program && process.env.MOCK_PROGRAMS !== 'built') reasons.push(reason('missing_program', 'blocks', { ...program }));
  if (entry.incomplete) reasons.push(reason('incomplete_files', 'blocks', { files: entry.missing_files ?? [] }));
  if (AGE_JUDGE.includes(id)) reasons.push(reason('no_age_judge', 'warn'));
  const needs = NEEDS[id] ?? {};
  const ramNeeded = entry.min_ram_gb ?? needs.ram_gb;
  const vramNeeded = entry.vram_mb ? entry.vram_mb / 1024 : needs.vram_gb;
  if (ramNeeded && ramNeeded > m.ram_gb) reasons.push(reason('no_ram', 'blocks', { needed_gb: ramNeeded, have_gb: ceil(m.ram_gb), have_mb: Math.round(m.ram_gb * 1024 - 300) }));
  const largest = Math.max(0, ...m.cards);
  if (vramNeeded) {
    if (vramNeeded > largest) reasons.push(reason('no_vram', 'blocks', { needed_gb: Math.ceil(vramNeeded), largest_gb: largest }));
    else if (vramNeeded > largest * 0.85) reasons.push(reason('tight_vram', 'warn', { needed_gb: Math.ceil(vramNeeded), largest_gb: largest }));
    else if (entry.kind === 'video' && largest < 12) reasons.push(reason('slow', 'warn', { why: 'offload' }));
  } else if (!LIGHT.includes(entry.kind) && !ramNeeded) {
    reasons.push(reason('unknown_requirements', 'info'));
  }
  if (!licenceAccepted) reasons.push(reason('licence_unaccepted', 'warn', { licence_id: entry.licence?.id ?? entry.licence_id, commercial: entry.licence?.commercial ?? 'unknown' }));
  const status = reasons.some((r) => r.severity === 'blocks')
    ? 'unfit'
    : reasons.some((r) => ['tight_vram', 'slow', 'experimental'].includes(r.code))
      ? 'tight'
      : reasons.some((r) => r.code === 'unknown_requirements')
        ? 'unknown'
        : 'ready';
  return { status, reasons };
}

/** A catalog with `fit` on every entry, and an entry that is installed under a licence nobody accepted marked so. */
export function withFit(db, catalog) {
  const accepted = licencesState(db).accepted;
  return {
    ...catalog,
    entries: catalog.entries.map((e) => {
      const licenceId = e.licence?.id ?? e.licence_id;
      const open = !!licenceId && !!TERMS[licenceId] && e.installed && !accepted.includes(licenceId);
      return { ...e, fit: fitOf(e, { licenceAccepted: !open }) };
    }),
  };
}

/** The video files the machine holds (the Environment page lists them); the first two belong to a catalog entry. */
const VIDEO_FILES = [
  { name: 'wan2.2_5b.gguf', size: Math.round(5.2 * GB), catalog_id: 'wan5b' },
  { name: 'umt5_xxl_fp8.safetensors', size: Math.round(6.7 * GB), catalog_id: 'wan5b' },
  { name: 'wan2.2_vae.safetensors', size: 1.4 * GB | 0, catalog_id: 'wan5b' },
  { name: 'my-own-clip-model.gguf', size: 900 * MB },
];

/** The assets with their `catalog_id`, `fit` and `licence`, the video kind, and the note of each kind in both languages. */
export function assetsWithFit(db, assets, catalog) {
  const accepted = licencesState(db).accepted;
  const byFile = new Map();
  for (const e of catalog.entries) for (const f of e.files ?? []) byFile.set(f.name, e);
  const kinds = assets.kinds.map((k) => ({ ...k }));
  if (!kinds.some((k) => k.kind === 'video')) kinds.push({ kind: 'video', dir: 'models/video', extensions: ['.gguf', '.safetensors'], assets: VIDEO_FILES.map(({ name, size, catalog_id }) => ({ name, size, ...(catalog_id ? { catalog_id } : {}) })) });
  // A catalog entry that is installed has its files on disk, wherever the fixtures listed them.
  for (const e of catalog.entries) {
    if (!e.installed || !['model', 'video', 'lora'].includes(e.kind)) continue;
    const kind = kinds.find((k) => k.kind === e.kind);
    if (!kind) continue;
    const missing = (e.files ?? []).filter((f) => !kinds.some((k) => k.assets.some((a) => a.name === f.name)));
    if (missing.length) kind.assets = [...kind.assets, ...missing.map((f) => ({ name: f.name, size: Math.round((e.size_bytes ?? 0) / (e.files.length || 1)), catalog_id: e.id }))];
  }
  return {
    ...assets,
    kinds: kinds.map((k) => ({
      ...k,
      ...(k.kind === 'lora' ? { note: 'LoRAs are stored here but the server does not apply them yet.', note_text: t('Los LoRA se guardan aquí, pero el servidor todavía no los aplica.', 'LoRAs are stored here but the server does not apply them yet.') } : {}),
      ...(k.kind === 'heartmula' ? { note: 'It runs in a container.', note_text: t('Es un servicio .NET que arranca el servidor.', 'It is a .NET service the server starts.') } : {}),
      assets: k.assets.map((a) => {
        const entry = a.catalog_id ? catalog.entries.find((e) => e.id === a.catalog_id) : byFile.get(a.name);
        if (!entry) return { ...a, fit: { status: 'unknown', reasons: [reason('unknown_requirements', 'info')] } };
        const licenceId = entry.licence?.id ?? entry.licence_id;
        const terms = licenceId ? TERMS[licenceId] : undefined;
        const open = !!terms && !accepted.includes(licenceId);
        return { ...a, catalog_id: entry.id, fit: fitOf({ ...entry, installed: true }, { licenceAccepted: !open }), ...(terms ? { licence: { ...terms, accepted: !open } } : {}) };
      }),
    })),
  };
}

/** `GET /api/install` with `found`: the models that were in the folder in use before the install record. `MOCK_FOUND=none|partial|missing` varies it. */
export function foundModels() {
  const mode = process.env.MOCK_FOUND;
  if (mode === 'none') return undefined;
  const note = t('Estos modelos no los instaló Veritmo: desinstalar nunca los borra.', 'Veritmo did not install these models: uninstalling never deletes them.');
  if (mode === 'missing') return { dir: '/mnt/nas/models', items: [], others_count: 0, others_bytes: 0, error: 'not_available', note };
  return {
    dir: '/mnt/nas/models',
    items: [
      { id: 'sd15', name: 'Stable Diffusion 1.5', size_bytes: 4 * GB },
      { id: 'juggernaut', name: 'Juggernaut XL', name_en: 'Juggernaut XL', size_bytes: Math.round(6.6 * GB) },
    ],
    incomplete: [{ id: 'wan5b', name: 'Wan 2.2 5B', size_bytes: 3 * GB, missing: ['umt5_xxl_fp8.safetensors', 'wan2.2_vae.safetensors'] }],
    others_count: 12,
    others_bytes: 31 * GB,
    ...(mode === 'partial' ? { partial: true, error: 'no_answer' } : {}),
    note,
  };
}
