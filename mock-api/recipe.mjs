// The recipe in every PNG and MP4, simulated like the server does (veritmo `embed-generation-recipe`): `POST /api/import/file` opens a file and says how it was made
// (creates nothing), `metadata` is a setting with four levels, and `?strip=true` serves a copy of a picture or a video without the recipe.
// The mock cannot write a real recipe into a file: the case a file answers is the marker `VERITMO-MOCK:<case>` somewhere in its bytes. The pictures and videos the
// mock serves from a project carry `picture` and `clip`; a test or the owner makes the other cases by putting the marker in a PNG or an MP4 of their own.
//   picture   Veritmo, a picture, one model installed
//   states    Veritmo, a picture whose four models are in the four states (present, missing, unknown, licence)
//   licence   Veritmo, a picture made with MiniMax H3: `again` is refused until its licence is accepted (a download with accept_licence)
//   clip      Veritmo, a clip with the picture it started from missing from the file (`inputs`)
//   video     Veritmo, a final video
//   comfyui   ComfyUI, a picture: a report of what differs and a picture the person has to give
//   lowlevel  Veritmo, a picture with the prompt only (no recipe), as a file made with `metadata: basic`
// As the server does, a model the catalog knows carries `catalog_id` and `name` in every state but `unknown`, and a licence nobody accepted wins over `present`
// (a model already on disk, as with MOCK_LICENCES=pending, is still `licence`).
//   song      Veritmo, a song (MP3/WAV/FLAC/Ogg)        model3d   Veritmo, a GLB                  graphic   Veritmo, a graphic (a WebP picture)
//   piece     a piece chopped from a song: `again` is refused, chop the song again
//   install, installfull, installbad, installok, named   a picture whose answer carries a plan to get what it needs (see `import-install.mjs`)
// A ComfyUI workflow saved as `.json` is read by its content (see `workflowCase`): the API format (or `{"prompt": graph}`) answers like `comfyui`; the editor format (nodes and
// links, subgraphs too) cannot be made again but, when it names models with an address (`properties.models`), answers `kind: workflow` with `refused`, `models` and the plan
// to download them (see `workflowPlan` in `import-install.mjs`) and is 422 when it names none; any other JSON is 415, a graph over 4 MiB is 422.
// Anything else that is one of the kinds the server reads has no recipe (422); another kind of file is 415; over 512 MB is 413.
import { H3_LICENCE_ID, licencesState } from './licences.mjs';

export const MAX_FILE_BYTES = 512 * 1024 * 1024;
export const MAX_WORKFLOW_BYTES = 4 * 1024 * 1024;
export const LEVELS = ['full', 'dataset', 'basic', 'none'];
const MARKER = /VERITMO-MOCK:([a-z0-9]+)/;

const err = (status, code, message) => [status, { error: { code, message } }];

const isPng = (b) => b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const isMp4 = (b) => b.length >= 12 && b.subarray(4, 8).toString('latin1') === 'ftyp';
const at = (b, from, text) => b.length >= from + text.length && b.subarray(from, from + text.length).toString('latin1') === text;
/** What the server reads, by the content of the file and not by its name: a picture (PNG, WebP), a video (MP4/MOV, WebM/MKV), a song (MP3, WAV, FLAC, Ogg/Opus) or a GLB. */
export const isOpenable = (b) =>
  isPng(b) || isMp4(b) || (at(b, 0, 'RIFF') && (at(b, 8, 'WEBP') || at(b, 8, 'WAVE'))) || (b.length >= 4 && b.readUInt32BE(0) === 0x1a45dfa3) ||
  at(b, 0, 'ID3') || (b.length >= 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || at(b, 0, 'fLaC') || at(b, 0, 'OggS') || at(b, 0, 'glTF');

const isNode = (v) => v !== null && typeof v === 'object' && !Array.isArray(v) && typeof v.class_type === 'string' && v.inputs !== null && typeof v.inputs === 'object';
/** A graph in ComfyUI's API format: an object whose keys are node ids, each with a `class_type` and its `inputs`. */
const isApiGraph = (g) => g !== null && typeof g === 'object' && !Array.isArray(g) && Object.keys(g).length > 0 && Object.values(g).every(isNode);

/** The models an editor-format workflow names with an address (`properties.models` of each node, also inside its subgraphs): `{name, url, directory}`, each once. */
export function namedModels(doc) {
  const found = new Map();
  const walk = (nodes) => {
    for (const node of Array.isArray(nodes) ? nodes : []) {
      for (const m of Array.isArray(node?.properties?.models) ? node.properties.models : []) {
        if (m && typeof m.name === 'string' && typeof m.url === 'string' && m.url) found.set(m.name, { name: m.name, url: m.url, directory: typeof m.directory === 'string' ? m.directory : '' });
      }
    }
  };
  walk(doc.nodes);
  for (const sub of Array.isArray(doc.definitions?.subgraphs) ? doc.definitions.subgraphs : []) walk(sub?.nodes);
  return [...found.values()];
}

/**
 * A ComfyUI workflow in `.json`, read by its content like the server does. Null when the bytes do not start like a JSON document (a binary file the mock does not read);
 * otherwise `{ kase: 'comfyui' }` for a graph in the API format (also wrapped as `{"prompt": graph}`), `{ kase: 'workflow', models }` for an editor-format one that names models, or the answer to give instead (an error).
 */
export function workflowCase(data) {
  const first = data.subarray(0, 64).toString('latin1').trimStart()[0];
  if (first !== '{' && first !== '[') return null;
  if (data.length > MAX_WORKFLOW_BYTES) return { error: err(422, 'validation_failed', 'this ComfyUI workflow is larger than 4 MiB, which is more than Veritmo reads') };
  let doc;
  try {
    doc = JSON.parse(data.toString('utf8'));
  } catch {
    doc = undefined;
  }
  if (doc && typeof doc === 'object' && !Array.isArray(doc)) {
    if (isApiGraph(doc.prompt) || isApiGraph(doc)) return { kase: 'comfyui' };
    if (Array.isArray(doc.nodes) && 'links' in doc) {
      const models = namedModels(doc);
      if (models.length) return { kase: 'workflow', models };
      return { error: err(422, 'validation_failed', 'this is a ComfyUI workflow in the editor format (nodes and links), which Veritmo cannot read: save it again in ComfyUI with «Save (API format)» and open that file') };
    }
  }
  return { error: err(415, 'invalid_request', 'this JSON file is not a ComfyUI workflow: Veritmo opens a workflow saved with «Save (API format)» (an object of nodes, each with its class_type and inputs)') };
}

/** The bytes of the `file` part of a multipart form, or null when there is none. */
function filePart(buffer, type) {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(type);
  if (!boundary) return null;
  const delimiter = Buffer.from(`--${boundary[1] ?? boundary[2]}`);
  let at = buffer.indexOf(delimiter);
  while (at >= 0) {
    const next = buffer.indexOf(delimiter, at + delimiter.length);
    if (next < 0) break;
    const part = buffer.subarray(at + delimiter.length, next);
    const split = part.indexOf('\r\n\r\n');
    if (split >= 0 && /name="file"/.test(part.subarray(0, split).toString('latin1'))) return part.subarray(split + 4, part.length - 2);
    at = next;
  }
  return null;
}

const WORKFLOW_REFUSED = 'a ComfyUI workflow in the editor format cannot be made again as a project (its settings are saved by position, not by name): save it with «Save (API format)» for that; the models it names can be downloaded';
/** What a model is for in a workflow, from the folder ComfyUI keeps it in. */
export const roleOf = (directory) => ({ loras: 'lora', vae: 'vae', text_encoders: 'text_encoder', clip: 'text_encoder', diffusion_models: 'diffusion_model', unet: 'diffusion_model', checkpoints: 'checkpoint' })[directory] ?? directory ?? '';

const PARAMETERS = 'a grey cat asleep on a windowsill, soft morning light\nNegative prompt: blurry, text\nSteps: 28, CFG scale: 6, Seed: 12345, Size: 768x512, Model: v1-5-pruned-emaonly';
const RECIPE = (kind, model) => ({ v: 1, kind, mode: 'images', project: 'gato', engine: 'comfy-sd', model, settings: { seed: 12345, steps: 28, cfg: 6, width: 768, height: 512 } });
const PRESENT = { file: 'v1-5-pruned-emaonly.safetensors', role: 'checkpoint', state: 'present', catalog_id: 'sd15', name: 'Stable Diffusion 1.5' };

/** The recipe of each case, before `again` and `dataset` are made. */
function plan(kase, state) {
  const h3Accepted = licencesState(state.db).accepted.includes(H3_LICENCE_ID);
  switch (kase) {
    case 'picture':
      return { source: 'veritmo', kind: 'picture', recipe: RECIPE('picture', 'v1-5-pruned-emaonly'), parameters: PARAMETERS, models: [PRESENT], differs: false };
    case 'states':
      return {
        source: 'veritmo', kind: 'picture', recipe: RECIPE('picture', 'v1-5-pruned-emaonly'), parameters: PARAMETERS, differs: false,
        models: [
          PRESENT,
          { file: 'wan2.2_5b.gguf', role: 'model', state: 'missing', catalog_id: 'wan5b', name: 'Wan 2.2 5B' },
          { file: 'private-style.safetensors', role: 'lora', state: 'unknown' },
          h3Accepted
            ? { file: 'h3-ref2va-q4.gguf', role: 'model', state: 'present', catalog_id: 'video-minimax-h3-ref2va-q4', name: 'MiniMax H3 (references)' }
            : { file: 'h3-ref2va-q4.gguf', role: 'model', state: 'licence', licence: H3_LICENCE_ID, catalog_id: 'video-minimax-h3-ref2va-q4', name: 'MiniMax H3 (references)' },
        ],
      };
    case 'licence':
      return {
        source: 'veritmo', kind: 'clip', recipe: RECIPE('clip', 'h3-ref2va-q4'), parameters: PARAMETERS, differs: false,
        models: [h3Accepted ? { file: 'h3-ref2va-q4.gguf', role: 'model', state: 'present', catalog_id: 'video-minimax-h3-ref2va-q4', name: 'MiniMax H3 (references)' } : { file: 'h3-ref2va-q4.gguf', role: 'model', state: 'licence', licence: H3_LICENCE_ID, catalog_id: 'video-minimax-h3-ref2va-q4', name: 'MiniMax H3 (references)' }],
        refusedUnless: h3Accepted ? null : `the model h3-ref2va-q4.gguf needs the licence ${H3_LICENCE_ID}, which nobody accepted on this server`,
      };
    case 'clip':
      return { source: 'veritmo', kind: 'clip', recipe: RECIPE('clip', 'wan2.2_5b'), parameters: PARAMETERS, models: [PRESENT], inputs: [{ role: 'first_frame', name: 'first.png', sha256: 'ab'.repeat(32) }], differs: true };
    case 'video':
      return { source: 'veritmo', kind: 'video', recipe: { ...RECIPE('video', 'v1-5-pruned-emaonly'), parts: [] }, parameters: PARAMETERS, models: [PRESENT], differs: false };
    case 'comfyui':
      return {
        source: 'comfyui', kind: 'picture', parameters: PARAMETERS, models: [PRESENT, { file: 'refiner.safetensors', role: 'checkpoint', state: 'unknown' }], differs: true,
        report: ['ControlNet is not translated: the picture is made without it', 'The scheduler "karras" is not a setting of Veritmo: the default one is used', 'The upscale pass is left out'],
        inputs: [{ role: 'init_image', name: 'cat-reference.png' }],
      };
    case 'ownsong':
      // A video made on a song the person brought: the song is not in the file and cannot be downloaded, so the one who opens it has to bring it
      return {
        source: 'veritmo', kind: 'video', recipe: { ...RECIPE('video', 'v1-5-pruned-emaonly'), own_song: { title: 'Mi canción', sha256: 'cd'.repeat(32), seconds: 31.5 } }, parameters: PARAMETERS, models: [PRESENT], differs: false,
        sources: [{ kind: 'song', title: 'Mi canción', sha256: 'cd'.repeat(32), seconds: 31.5, state: 'bring' }],
        report: ['The song "Mi canción" (31.5 s) is not in the file and nobody can download it: bring the same one to make the video again'],
      };
    case 'song':
      return { source: 'veritmo', kind: 'song', recipe: { v: 1, kind: 'song', mode: 'music', project: 'cancion', engine: 'heartmula', settings: { seed: 7, duration: 60 } }, parameters: 'a calm piano piece, 60 bpm\nSeed: 7', models: [{ file: 'heartmula-3b.safetensors', role: 'model', state: 'present', catalog_id: 'heartmula', name: 'HeartMuLa 3B' }], differs: false };
    case 'model3d':
      return { source: 'veritmo', kind: 'model3d', recipe: { v: 1, kind: 'model3d', mode: 'models3d', project: 'jarron', engine: 'triposr', settings: { seed: 3 } }, parameters: 'a small clay jar\nSeed: 3', models: [{ file: 'triposr.ckpt', role: 'model', state: 'present', catalog_id: 'triposr', name: 'TripoSR' }], differs: false };
    case 'graphic':
      return { source: 'veritmo', kind: 'graphic', recipe: { v: 1, kind: 'graphic', mode: 'motion', project: 'rotulo', engine: 'motion', settings: { seed: 1 } }, parameters: 'an animated title card', models: [], differs: false };
    case 'piece':
      return { source: 'veritmo', kind: 'piece', recipe: { v: 1, kind: 'piece', mode: 'music', project: 'cancion', engine: 'chop', settings: {} }, parameters: 'a piece chopped from a song', models: [], differs: false, refusedUnless: 'a piece chopped from a song cannot be made again: chop the song again' };
    case 'install':
    case 'installfull':
    case 'installbad':
    case 'installok':
      return { source: 'veritmo', kind: 'picture', recipe: RECIPE('picture', 'wan2.2_5b'), parameters: PARAMETERS, models: [{ ...PRESENT }, { file: 'wan2.2_5b.gguf', role: 'model', state: 'missing', catalog_id: 'wan5b', name: 'Wan 2.2 5B' }], differs: false };
    case 'named':
      // an API-format ComfyUI workflow: its models are named by file only, so the plan can only ask for an address or the file
      return {
        source: 'comfyui', kind: 'picture', parameters: PARAMETERS, differs: false,
        models: [{ file: 'ltx-2.3-22b-distilled-fp8.safetensors', role: 'checkpoint', state: 'unknown' }, { file: 'ltx-2.3-22b-distilled-lora-384-1.1.safetensors', role: 'lora', state: 'unknown' }],
        notes: ['the files of the LTX 2.3 engine that the graph never carries were taken from the installed entry (LTX 2.3 22B (Q4))'],
      };
    case 'lowlevel':
      return { source: 'veritmo', kind: 'picture', parameters: PARAMETERS, models: [], differs: false, noRecipe: true };
    default:
      return null;
  }
}

/** The dataset entry of a case, the `content` of `POST /api/import/preview`. */
const entry = (kind) => JSON.stringify([['gato', 'Gato dormido', '', `${PARAMETERS.split('\n')[0]}\nSeed: 12345\n${kind === 'picture' || kind === 'song' ? '' : 'Motion: slow pan\n'}`.trimEnd()]]);

export function recipeHandlers({ db, readDataset, installPlan = () => null }) {
  const open = ({ body, headers }) => {
    const type = String(headers?.['content-type'] ?? '');
    let data;
    if (type.startsWith('application/octet-stream') && body?.buffer) data = body.buffer;
    else if (type.startsWith('multipart/form-data') && body?.buffer) data = filePart(body.buffer, type);
    if (!data) return err(400, 'invalid_request', 'send the file as the body with Content-Type: application/octet-stream, or as the "file" part of a multipart form');
    if (data.length > MAX_FILE_BYTES) return err(413, 'payload_too_large', 'the file is larger than 512 MB');
    const workflow = isOpenable(data) ? null : workflowCase(data);
    if (workflow?.error) return workflow.error;
    if (!workflow && !isOpenable(data)) return err(415, 'unsupported_media_type', 'only a picture (PNG, WebP), a video (MP4, MOV, WebM, MKV), a song (MP3, WAV, FLAC, Ogg), a 3D model (GLB) or a graphic Veritmo makes is opened');
    if (workflow?.kase === 'workflow') {
      const install = installPlan('workflow', { ...workflow, roleOf });
      const left = new Map((install?.install.install ?? []).map((i) => [i.name, i]));
      const models = workflow.models.map((m) => {
        const item = left.get(m.name);
        return !item ? { file: m.name, role: roleOf(m.directory), state: 'present' } : { file: m.name, role: roleOf(m.directory), state: item.licence ? 'licence' : 'missing', ...(item.licence ? { licence: item.licence } : {}) };
      });
      return [200, { source: 'comfyui', kind: 'workflow', parameters: '', models, differs: false, again: '', refused: WORKFLOW_REFUSED, ...(install ?? {}) }];
    }
    const kase = workflow?.kase ?? MARKER.exec(data.toString('latin1'))?.[1];
    const found = plan(kase, { db });
    if (!found) return err(422, 'validation_failed', 'the file carries no recipe: it was not made by Veritmo or ComfyUI, or its owner chose not to write it');
    const { refusedUnless, noRecipe, ...answer } = found;
    const dataset = noRecipe ? '' : entry(found.kind);
    if (noRecipe) return [200, { ...answer, again: '', refused: 'the file carries no recipe, only its prompt: it cannot be made again exactly' }];
    const base = refusedUnless ? '' : (readDataset(dataset, found.kind === 'song' ? 'music' : 'video')?.yaml ?? '');
    // an API-format workflow names its models by file: the server gives each the path of the folder it goes to, and the mock says so in a comment (its yaml does not name the models)
    const again = base && kase === 'named' ? `${base.trimEnd()}\n${(found.models ?? []).map((m) => `# ${m.file}: /mock/models/${m.role === 'lora' ? 'loras' : 'checkpoints'}/${m.file}`).join('\n')}\n` : base;
    return [200, { ...answer, dataset, again, ...(again ? {} : { refused: refusedUnless ?? 'this kind of file cannot be made again yet' }), ...(installPlan(kase, { again }) ?? {}) }];
  };
  return { 'POST /api/import/file': open };
}

/** `PUT /api/settings {metadata}`: a level, or empty to remove it; another value is a 400. Null when it is fine. */
export function checkMetadata(body) {
  if (!body || !('metadata' in body)) return null;
  const level = body.metadata;
  return level === '' || level === null || LEVELS.includes(level) ? null : err(400, 'invalid_request', `metadata: "${level}" is not a level: full, dataset, basic or none`);
}

/** The block of the settings. */
export const metadataBlock = (saved) => (saved ? { level: saved, source: 'setting' } : { level: 'full', source: 'default' });

/** The bytes of a picture or a video the mock serves, with its recipe marker (`strip` leaves the file as the placeholder is). */
export function withRecipe(file, data, strip) {
  if (strip || (file !== 'png' && file !== 'mp4')) return data;
  const marker = Buffer.from(`VERITMO-MOCK:${file === 'png' ? 'picture' : 'clip'}`);
  if (file === 'png') return Buffer.concat([data, marker]);
  // a `free` box: a player skips it
  const box = Buffer.alloc(8);
  box.writeUInt32BE(8 + marker.length, 0);
  box.write('free', 4, 'latin1');
  return Buffer.concat([data, box, marker]);
}

/** `strip` of an artifact: `true` or `all` for a picture or a video, nothing otherwise; any other value is a 400 (null when fine). */
export const checkStrip = (value) => (value === null || value === 'true' || value === 'all' ? null : err(400, 'invalid_request', `strip: "${value}" is not a value: true or all`));
