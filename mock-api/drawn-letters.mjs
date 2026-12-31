// What a drawn video says and how its letter looks: the lettering of a look, what a plan with it breaks, the picture of one
// second of a plan that is not saved, and a scene told in the person's words. Used by `drawn-videos.mjs`.
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const asset = (name) => resolve(here, 'assets/drawn', name);
const t = (en, es) => ({ en, es });
const choice = ([name, en, es], extra = {}) => ({ name, title: t(en, es), ...extra });

// -- what things do ------------------------------------------------------------------------------------------------------

/** What every thing can do. */
const ANY_ACTS = [['appears', 'Appears', 'Aparece'], ['grows', 'Grows', 'Crece'], ['spins', 'Spins', 'Gira'], ['jumps', 'Jumps to the beat', 'Salta al compás'], ['floats', 'Floats', 'Flota'], ['falls', 'Falls', 'Cae'], ['leaves', 'Leaves', 'Se va']];
const stops = ['stops', 'Stops', 'Se para'];
const moving = [['crosses', 'Crosses', 'Cruza'], stops];
const lit = [['goes-on', 'Goes on', 'Se enciende'], ['goes-out', 'Goes out', 'Se apaga'], ['flickers', 'Flickers', 'Parpadea']];
const hinged = [['opens', 'Opens', 'Se abre'], ['closes', 'Closes', 'Se cierra']];
const OWN_ACTS = {
  clock: [['runs', 'Runs', 'Anda'], stops, ['runs-back', 'Runs back', 'Va hacia atrás']],
  house: lit,
  lantern: lit,
  streetlamp: lit,
  car: moving,
  train: moving,
  bus: moving,
  boat: moving,
  door: hinged,
  window: hinged,
  heart: [['beats', 'Beats', 'Late'], ['breaks', 'Breaks', 'Se rompe']],
  candle: [['is-lit', 'Is lit', 'Se enciende'], ['goes-out', 'Goes out', 'Se apaga']],
  book: [hinged[0]],
  umbrella: [hinged[0]],
  balloon: [['escapes', 'Escapes', 'Se escapa']],
};
/** The movements of a piece, its own first. The figure has none: what it does is `does`. */
export const actsOf = (piece) => (piece === 'figure' ? [] : [...(OWN_ACTS[piece] ?? []), ...ANY_ACTS].map((a) => choice(a)));

// -- the lettering -------------------------------------------------------------------------------------------------------

const LIGHTS = ['day', 'night', 'dawn', 'rain'];
const SIZES = [['small', 'Small', 'Pequeña'], ['normal', 'Normal', 'Normal'], ['large', 'Large', 'Grande']];
const PLACES = [['below', 'Below', 'Abajo'], ['above', 'Above', 'Arriba'], ['over', 'Over the drawing', 'Sobre el dibujo']];
const ENTERS = [['word', 'Word by word', 'Palabra a palabra'], ['letter', 'Letter by letter', 'Letra a letra'], ['line', 'The whole line', 'La línea entera'], ['typed', 'Typed', 'Tecleada'], ['drawn', 'Drawn by hand', 'Dibujada a mano']];
const BIGS = [['over', 'Over the picture', 'Sobre la imagen'], ['behind', 'Behind the figure', 'Detrás de la figura'], ['none', 'No large word', 'Sin palabra grande']];
const FONTS = [
  { name: 'space-grotesk', title: 'Space Grotesk', weights: [400, 700] },
  { name: 'inter', title: 'Inter', weights: [400, 700] },
  { name: 'fraunces', title: 'Fraunces', weights: [400, 700] },
  { name: 'playfair-display', title: 'Playfair Display', weights: [400, 700] },
  { name: 'bebas-neue', title: 'Bebas Neue', weights: [400] },
  { name: 'jetbrains-mono', title: 'JetBrains Mono', weights: [400, 700] },
  { name: 'caveat', title: 'Caveat', weights: [400, 700] },
  { name: 'pacifico', title: 'Pacifico', weights: [400] },
  { name: 'anton', title: 'Anton', weights: [400] },
  { name: 'fredoka', title: 'Fredoka', weights: [400, 700] },
  { name: 'cinzel', title: 'Cinzel', weights: [400, 700] },
  { name: 'press-start-2p', title: 'Press Start 2P', weights: [400] },
];
const COLOURS = [['cream', 'Cream', 'Crema'], ['mustard', 'Mustard', 'Mostaza'], ['sage', 'Sage', 'Salvia'], ['terracotta', 'Terracotta', 'Terracota'], ['red', 'Red', 'Rojo'], ['indigo', 'Indigo', 'Añil'], ['wood', 'Wood', 'Madera'], ['ink', 'Ink', 'Tinta'], ['accent', 'Accent', 'Acento'], ['soft', 'Grey', 'Gris'], ['glow', 'Amber', 'Ámbar']];

/** What each colour is in each light of a look, only where it is read there. */
const INKS = {
  miniature: Object.fromEntries(Object.entries({ cream: '#f3e9d2', mustard: '#e0a53a', sage: '#8ba07a', terracotta: '#c0603f', red: '#c8382c' }).map(([name, hex]) => [name, Object.fromEntries(LIGHTS.map((l) => [l, hex]))])),
  comic: {
    ...Object.fromEntries(Object.entries({ terracotta: '#c0603f', red: '#c02a14', indigo: '#3d4a78', wood: '#8a5a38', ink: '#0d0a0e', soft: '#6b6470' }).map(([name, hex]) => [name, Object.fromEntries(LIGHTS.map((l) => [l, hex]))])),
    accent: { day: '#d9402a', dawn: '#5e2a78', rain: '#e4523a' },
  },
  diagram: {
    ink: { day: '#1d2433', night: '#ece6d6', dawn: '#3a2438', rain: '#1f2c3c' },
    soft: { day: '#7a8294', night: '#8b95b4', dawn: '#94707c', rain: '#667687' },
    accent: { day: '#d4472a', night: '#ffb23e', dawn: '#d4472a', rain: '#2e6da8' },
    glow: { night: '#ffc75a' },
  },
};
const PAPER = { day: '#f4efe4', night: '#141a30', dawn: '#f8ddc9', rain: '#d6dde3' };
const BAND = '#241820';
const CAPTION = '#fbf2dc';

const OWN = {
  comic: { font: 'fredoka', weight: 700, size: 'normal', color: 'ink', accent: 'red', place: 'below', enter: 'word', big: 'over' },
  miniature: { font: 'space-grotesk', weight: 700, size: 'normal', color: 'cream', accent: 'mustard', place: 'below', enter: 'word', big: 'over' },
  diagram: { font: 'fraunces', weight: 400, size: 'normal', color: 'ink', accent: 'accent', place: 'below', enter: 'word', big: 'over' },
};

export function lettersOf(look) {
  return {
    fonts: FONTS,
    sizes: SIZES.map((c) => choice(c)),
    colors: COLOURS.filter(([name]) => INKS[look][name]).map((c) => choice(c, { lights: INKS[look][c[0]] })),
    places: PLACES.map((c) => choice(c)),
    enters: ENTERS.filter(([name]) => name !== 'drawn' || look === 'diagram').map((c) => choice(c)),
    // a vertical film has not the large word over the picture: it is drawn behind the figure
    bigs: BIGS.map((c) => choice(c, c[0] === 'over' ? { not_in_vertical: true } : {})),
    own: OWN[look],
  };
}

// -- what a plan breaks --------------------------------------------------------------------------------------------------

const sungOf = (scene) => (scene.lines ?? []).flatMap((l) => l.words ?? []);
const plain = (words) => words.map((w) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
/** The words read in a scene: what is sung, unless the person wrote something else. */
export const readOf = (scene) => (typeof scene.text === 'string' ? scene.text.split(/\s+/).filter(Boolean) : sungOf(scene).map((w) => w.text));
export const readWords = (scene) => plain(readOf(scene));

function textProblem(scene) {
  if (typeof scene.text !== 'string') return '';
  const words = readOf(scene);
  if (!words.length) return '';
  const sung = sungOf(scene);
  if (!sung.length) return 'nobody sings in it, so there is no time for a text';
  if ([...scene.text].length > 120) return 'the text is longer than 120 characters';
  if (words.some((w) => [...w].length > 24)) return 'a word of the text is longer than 24 characters';
  const fits = Math.floor((sung.at(-1).end - sung[0].start) / 0.12 + 1e-9);
  if (words.length !== sung.length && words.length > fits) return `${words.length} words do not fit in the time of its line: ${fits} fit`;
  return '';
}

function letteringProblems(look, lettering) {
  if (!lettering) return [];
  const out = [];
  const known = lettersOf(look);
  const among = (what, value, list) => {
    if (value && !list.some((c) => c.name === value)) out.push(`there is no ${what} "${value}"`);
  };
  among('typeface', lettering.font, known.fonts);
  among('size', lettering.size, known.sizes);
  among('place', lettering.place, known.places);
  among('way of coming in', lettering.enter, known.enters);
  among('large word', lettering.big, known.bigs);
  for (const name of [lettering.color, lettering.accent]) if (name && !COLOURS.some(([n]) => n === name)) out.push(`there is no colour "${name}"`);
  return out;
}

const unread = (look, light, lettering) => [lettering.color, lettering.accent].filter((name) => name && !INKS[look][name]?.[light || 'day']).map((name) => `the colour "${name}" is not read in the light "${light || 'day'}" of this look`);

/** What the words, the letter and the movements of a plan break, as the server says it. */
export function letterProblems(plan) {
  const out = letteringProblems(plan.look, plan.lettering).map((why) => `lettering: ${why}`);
  plan.scenes.forEach((s, i) => {
    const say = (why) => out.push(`scene ${i + 1}: ${why}`);
    letteringProblems(plan.look, s.lettering).forEach(say);
    unread(plan.look, s.light, { ...plan.lettering, ...s.lettering }).forEach(say);
    const why = textProblem(s);
    if (why) say(why);
    const acting = Object.entries(s.acts ?? {}).filter(([, act]) => act);
    if (acting.length > 2) say('at most 2 pieces act');
    for (const [piece, act] of acting) {
      if (piece === 'figure') say('what the figure does is said in does');
      else if (!(s.objects ?? []).includes(piece)) say(`it brings no ${piece}`);
      else if (!actsOf(piece).some((a) => a.name === act)) say(`a ${piece} cannot do "${act}": it can do ${actsOf(piece).map((a) => a.name).join(', ')}`);
    }
  });
  return out;
}

/** `scene`, a place there was for a day, is read as `over`. */
export const readPlace = (lettering) => (lettering?.place === 'scene' ? { ...lettering, place: 'over' } : lettering);

/** What a screen may leave behind after a change: spaces of the text, an empty lettering, a large word no longer read. */
export function tidy(next, old) {
  const out = { ...next };
  if (typeof out.text === 'string') out.text = out.text.split(/\s+/).filter(Boolean).join(' ');
  if (out.word && out.word === old.word && !readWords(out).includes(out.word)) delete out.word;
  if (out.lettering) out.lettering = readPlace(out.lettering);
  if (out.lettering && !Object.values(out.lettering).some(Boolean)) delete out.lettering;
  if (out.acts && !Object.values(out.acts).some(Boolean)) delete out.acts;
  return out;
}

// -- one second of a plan that is not saved -----------------------------------------------------------------------------

const esc = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/**
 * The picture of a scene with the plan sent: the sample drawing of its place with the letter over it. The server answers a
 * PNG; the mock an SVG, which a picture shows the same, so that the choice is seen.
 */
export function previewSvg(plan, index, tall = false) {
  const [width, height] = tall ? [180, 320] : [320, 180];
  const scene = plan.scenes[index];
  const look = plan.look;
  const set = ['room', 'field', 'stage', 'street'].includes(scene.set) ? scene.set : 'street';
  const light = scene.light || 'day';
  const style = { ...OWN[look], ...plan.lettering, ...scene.lettering };
  const background = readFileSync(asset(`${look}-bare-${set}.jpg`)).toString('base64');
  const family = FONTS.find((f) => f.name === style.font)?.title ?? 'sans-serif';
  const hex = (name, fallback) => INKS[look][name]?.[light] ?? fallback;
  const words = plan.letter === false ? [] : readOf(scene);
  const scale = { small: 0.8, normal: 1, large: 1.3 }[style.size] ?? 1;
  const size = Math.min(14 * scale, (width * 1.875 * scale) / Math.max(1, words.join(' ').length));
  const y = style.place === 'above' ? 22 : height - 13;
  const behind = look === 'miniature' ? BAND : look === 'comic' ? CAPTION : PAPER[light];
  // the diagram is drawn on the paper of its light: the night turns it over
  const paper = look === 'diagram' && light === 'night' ? `<rect width="${width}" height="${height}" fill="#ffffff" style="mix-blend-mode:difference"/>` : '';
  const shown = style.enter === 'letter' || style.enter === 'typed' ? words.join(' ').slice(0, Math.ceil(words.join(' ').length * 0.7)) : words.join(' ');
  const [first, ...rest] = shown.split(' ');
  // beside the picture the line stands on a band; over the drawing, on a soft veil at its foot
  const band = !words.length
    ? ''
    : style.place === 'over'
      ? `<linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${behind}" stop-opacity="0"/><stop offset="1" stop-color="${behind}" stop-opacity="0.8"/></linearGradient><rect y="${height - 52}" width="${width}" height="52" fill="url(#veil)"/>`
      : `<rect y="${style.place === 'above' ? 8 : height - 28}" width="${width}" height="22" fill="${behind}" opacity="0.85"/>`;
  const line = words.length
    ? `${band}<text x="${width / 2}" y="${y}" text-anchor="middle" font-family="'${esc(family)}', sans-serif" font-size="${size.toFixed(1)}" font-weight="${style.weight ?? 400}" fill="${hex(style.color, '#f3e9d2')}"><tspan fill="${hex(style.accent, '#e0a53a')}">${esc(first)}</tspan> ${esc(rest.join(' '))}</text>`
    : '';
  const behindIt = tall || style.big === 'behind';
  const big = words.length && scene.word && style.big !== 'none' ? `<text x="${behindIt ? width / 2 : 245}" y="${style.place === 'above' ? height - 30 : 40}" text-anchor="middle" font-family="'${esc(family)}', sans-serif" font-size="${28 * scale}" font-weight="700" fill="${hex(style.accent, '#c8382c')}" opacity="${behindIt ? 0.55 : 1}">${esc(scene.word)}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" style="isolation:isolate"><image width="${width}" height="${height}" preserveAspectRatio="xMidYMid slice" href="data:image/jpeg;base64,${background}"/>${paper}${line}${big}</svg>`;
}

// -- a scene told in the person's words ---------------------------------------------------------------------------------

/** What the words of the sentence change: a set, a light, a thing, or what the figure does. */
const SAID = [
  [/trist|sad|llor|cry/i, { light: 'rain' }],
  [/llov|lluvia|rain/i, { light: 'rain' }],
  [/noche|night/i, { light: 'night' }],
  [/amanec|dawn/i, { light: 'dawn' }],
  [/ventana|window/i, { set: 'room', add: 'window' }],
  [/habitaci|cuarto|\broom\b/i, { set: 'room' }],
  [/calle|street/i, { set: 'street' }],
  [/playa|beach/i, { set: 'beach' }],
  [/reloj|clock/i, { set: 'room', add: 'clock' }],
  [/atr[aá]s|backwards|back\b/i, { act: ['clock', 'runs-back'] }],
  [/para el tiempo|time stops|se para/i, { act: ['clock', 'stops'] }],
  [/sentad|\bsit/i, { does: 'sit' }],
];
/** What no look can draw here. */
const MISSING = [/drag[oó]n/i, /coche|\bcar\b/i, /perro|\bdog\b/i];

export function suggestScene(scene, say) {
  let next = { ...scene, objects: [...scene.objects] };
  for (const [re, change] of SAID) {
    if (!re.test(say)) continue;
    if (change.light) next.light = change.light;
    if (change.set) next.set = change.set;
    if (change.add && !next.objects.includes(change.add) && next.objects.length < 6) next.objects.push(change.add);
    if (change.does && next.objects[0] === 'figure') next.does = change.does;
    if (change.act && next.objects.includes(change.act[0])) next.acts = { ...next.acts, [change.act[0]]: change.act[1] };
  }
  if (next.set === 'room' && next.does === 'walk' && /trist|sad|viendo|watch/i.test(say) && next.objects[0] === 'figure') next.does = 'sit';
  // as the server does: each a few words copied from the sentence
  const left_out = MISSING.flatMap((re) => say.match(re)?.[0] ?? []);
  // nothing it knows and no thing asked for ("more romantic"): what comes back is a guess, and says so
  const guessed = !left_out.length && !SAID.some(([re]) => re.test(say));
  if (guessed) next = { ...next, light: scene.light === 'dawn' ? 'rain' : 'dawn' };
  return { scene: next, left_out, guessed };
}
