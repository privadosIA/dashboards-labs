// The part of the music-motion API that the screens read outside the pieces: the catalog of animated parts a scene can name,
// the typefaces and modes of a design, and the installed models of the assistant. The pieces themselves are the drawn videos' (drawn-videos.mjs).

export const LEVELS = ['simple', 'medium', 'advanced'];
export const STYLES = ['typographic', 'illustrated'];
export const FRAME_RATES = [24, 30, 60];
export const FONTS = ['Inter', 'Space Grotesk', 'Playfair Display', 'DM Serif Display', 'JetBrains Mono', 'Bebas Neue'];
export const MODES = ['dark', 'light'];

export const param = (name, type, def, extra = {}) => ({ name, type, default: def, ...extra });

const BUILTIN_PARTS = [
  { name: 'toggle', description: 'A switch that flips on the beat', levels: LEVELS, cost_ms: 55, source: 'builtin', params: [param('label', 'string', 'allow', { max_length: 20 }), param('on', 'bool', 'true')] },
  { name: 'counter', description: 'A number that counts up with the loudness', levels: LEVELS, cost_ms: 55, source: 'builtin', params: [param('to', 'int', '100', { min: 1, max: 999 }), param('speed', 'number', '1.5', { min: 0.5, max: 4 })] },
  { name: 'glass-card', description: 'A frosted card with the verse on it', levels: LEVELS, cost_ms: 55, source: 'builtin', params: [param('title', 'string', '', { max_length: 30 })] },
  { name: 'parallax-cards', description: 'Cards that slide at different depths', levels: ['medium', 'advanced'], cost_ms: 85, source: 'builtin', params: [param('count', 'int', '3', { min: 1, max: 6 }), param('align', 'enum', 'left', { options: ['left', 'center', 'right'] })] },
  { name: 'wire-sphere', description: 'A 3D wireframe sphere that pulses', levels: ['advanced'], cost_ms: 85, source: 'builtin', params: [param('detail', 'int', '12', { min: 4, max: 32 })] },
  { name: 'stamp', description: 'A word stamped onto the page on the beat', levels: LEVELS, cost_ms: 52, source: 'builtin', params: [param('word', 'string', 'APPROVED', { max_length: 20 })] },
  { name: 'terminal', description: 'A terminal that types a command and prints its answer', levels: LEVELS, cost_ms: 55, source: 'builtin', params: [param('command', 'string', 'play song', { max_length: 40 })] },
  { name: 'flat-slabs', description: 'Flat slabs that slide in and out of the frame', levels: LEVELS, cost_ms: 52, source: 'builtin', params: [param('count', 'int', '4', { min: 2, max: 8 })] },
  { name: 'depth-stack', description: 'A stack of layers seen in depth', levels: ['medium', 'advanced'], cost_ms: 70, source: 'builtin', params: [param('layers', 'int', '5', { min: 2, max: 9 })] },
  { name: 'glitch-text', description: 'A word that glitches on the loud beats', levels: ['advanced'], cost_ms: 85, source: 'builtin', params: [param('word', 'string', 'SIGNAL', { max_length: 20 })] },
  { name: 'particles', description: 'Particles that burst on the beat', levels: ['advanced'], cost_ms: 85, source: 'builtin', params: [param('amount', 'int', '120', { min: 20, max: 400 })] },
  { name: 'search-box', description: 'A phrase typed letter by letter with one more suggestion on every beat', levels: LEVELS, cost_ms: 55, source: 'builtin', params: [param('phrase', 'string', 'quiet town', { max_length: 40 }), param('suggestions', 'string', 'quiet town map|quiet town hotel|quiet town news', { max_length: 120 })] },
  { name: 'click-button', description: 'A cursor that comes and presses the button on a beat', levels: LEVELS, cost_ms: 52, source: 'builtin', params: [param('label', 'string', 'Play', { max_length: 20 }), param('pressed', 'string', 'Playing', { max_length: 20 })] },
  { name: 'roll-counter', description: 'Digits that roll from one number to another, with an optional glitch at zero', levels: LEVELS, cost_ms: 58, source: 'builtin', params: [param('from', 'int', '0', { min: 0, max: 999999 }), param('to', 'int', '1000', { min: 0, max: 999999 }), param('glitch', 'bool', 'false')] },
  { name: 'achievement-toast', description: 'A notice with a progress bar that drops in and leaves', levels: LEVELS, cost_ms: 54, source: 'builtin', params: [param('title', 'string', 'Achievement unlocked', { max_length: 30 }), param('text', 'string', 'Heard the whole song', { max_length: 60 })] },
  { name: 'data-table', description: 'A table whose rows come in on the beat', levels: ['medium', 'advanced'], cost_ms: 65, source: 'builtin', params: [param('header', 'string', 'name|value', { max_length: 60 }), param('rows', 'string', 'bpm|96;key|C;length|48', { max_length: 200 })] },
  { name: 'dependency-tree', description: 'A tree of packages that grows a branch on every beat', levels: ['medium', 'advanced'], cost_ms: 62, source: 'builtin', params: [param('root', 'string', 'app', { max_length: 20 }), param('depth', 'int', '3', { min: 1, max: 5 })] },
  { name: 'password-field', description: 'A dot per beat and a strength bar', levels: LEVELS, cost_ms: 52, source: 'builtin', params: [param('label', 'string', 'Password', { max_length: 20 }), param('length', 'int', '12', { min: 4, max: 24 })] },
  { name: 'sunburst', description: 'A pop background of rays that turn with the music', levels: ['medium', 'advanced'], cost_ms: 90, source: 'builtin', params: [param('rays', 'int', '16', { min: 6, max: 48 }), param('spin', 'enum', 'slow', { options: ['slow', 'fast'] })] },
  { name: 'timeline-strip', description: 'A strip of years or labels that follows the whole song', levels: LEVELS, cost_ms: 77, manual: true, source: 'builtin', params: [param('labels', 'string', '1990|2000|2010|2020', { max_length: 120 }), param('progress', 'number', '-1', { min: -1, max: 1 })] },
  { name: 'phosphor-terminal', description: 'A green phosphor terminal with lines that glow and fade', levels: ['medium', 'advanced'], cost_ms: 82, source: 'builtin', params: [param('text', 'string', 'boot sequence', { max_length: 60 })] },
  { name: 'oscilloscope', description: 'A waveform that follows the loudness', levels: ['medium', 'advanced'], cost_ms: 88, source: 'builtin', params: [param('lines', 'int', '2', { min: 1, max: 4 })] },
  { name: 'synth-sun', description: 'A striped retro sun over a grid', levels: ['medium', 'advanced'], cost_ms: 95, source: 'builtin', params: [param('stripes', 'int', '8', { min: 3, max: 16 })] },
  { name: 'warp-grid', description: 'A grid that bends with each beat', levels: ['advanced'], cost_ms: 99, source: 'builtin', params: [param('cells', 'int', '12', { min: 4, max: 32 }), param('bend', 'number', '1', { min: 0, max: 3 })] },
  { name: 'nebula', description: 'A cloud of colour that drifts', levels: ['advanced'], cost_ms: 97, source: 'builtin', params: [param('layers', 'int', '3', { min: 1, max: 6 })] },
  { name: 'word-cloud', description: 'Words that gather and grow with the loudness', levels: ['medium', 'advanced'], cost_ms: 84, source: 'builtin', params: [param('words', 'string', 'sound|light|time', { max_length: 120 })] },
  { name: 'network-diagram', description: 'Nodes and links that light up on the beat', levels: ['medium', 'advanced'], cost_ms: 90, source: 'builtin', params: [param('nodes', 'int', '8', { min: 3, max: 20 })] },
  { name: 'blank', description: 'Draws nothing of its own: the piece is its stage', levels: LEVELS, cost_ms: 40, manual: true, source: 'builtin', params: [] },
];

/** The parts that paint the whole frame; the rest say `over_video`. */
const FILLS_FRAME = new Set(['sunburst', 'nebula']);
export const PARTS = BUILTIN_PARTS.map((p) => ({ ...p, over_video: !FILLS_FRAME.has(p.name) }));

export const VERSE_STYLES = ['plain', 'highlight', 'karaoke', 'glow'];
export const HIT_STYLES = ['plain', 'metal', 'glow'];
const HEX = /^#[0-9a-fA-F]{6}$/;
export const stackOf = (name) => `"${name}", ${/Playfair|Serif/.test(name) ? 'Georgia, serif' : /Mono/.test(name) ? 'monospace' : 'sans-serif'}`;

/** The fonts the mock says its pages carry (the free pack that its list has). */
export const FONT_FILES = Object.fromEntries(['Inter', 'Space Grotesk', 'Playfair Display', 'JetBrains Mono', 'Bebas Neue'].map((family) => [family, { family, weights: [400, 700], licence: 'OFL-1.1' }]));

const luminance = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** The reason the design of a project's scenes is refused, or ''. The accent is checked against the background of every mode in use. */
export function designProblem(d) {
  if (!d || typeof d !== 'object') return 'the design is missing';
  for (const k of ['dark', 'light', 'accent']) if (typeof d[k] !== 'string' || !HEX.test(d[k])) return `${k} is not a hexadecimal colour like #aabbcc`;
  for (const k of ['display', 'body']) if (!FONTS.includes(d[k])) return `${k} "${d[k]}" is not one of the typefaces: ${FONTS.join(', ')}`;
  if (!MODES.includes(d.default_mode)) return `default_mode "${d.default_mode}" is neither dark nor light`;
  for (const [tag, mode] of Object.entries(d.modes ?? {})) if (!MODES.includes(mode)) return `the mode of ${tag} is neither dark nor light`;
  if (d.verse_style !== undefined && !VERSE_STYLES.includes(d.verse_style)) return `verse_style "${d.verse_style}" is not one of ${VERSE_STYLES.join(', ')}`;
  if (d.hit_style !== undefined && !HIT_STYLES.includes(d.hit_style)) return `hit_style "${d.hit_style}" is not one of ${HIT_STYLES.join(', ')}`;
  if (typeof d.concept !== 'string') return 'concept is missing';
  if (d.concept.length > 200) return 'concept is longer than 200 characters';
  const used = new Set([d.default_mode, ...Object.values(d.modes ?? {})]);
  for (const mode of used) {
    const background = mode === 'dark' ? d.dark : d.light;
    if (contrast(d.accent, background) < 3) return `accent ${d.accent} has less than 3:1 contrast with the background of mode ${mode} (${background})`;
  }
  return '';
}

export const MOCK_MODELS = { default: 'qwen3:8b', models: [{ name: 'qwen3:8b', size_bytes: 5_200_000_000, fits: true }, { name: 'gemma4:26b', size_bytes: 17_000_000_000, fits: false }] };
/** The catalog as this module answers it: the drawn videos add their looks to it. */
export const catalog = () => ({ parts: PARTS, characters: [], backgrounds: [], levels: LEVELS, styles: STYLES, frame_rates: FRAME_RATES, actions: [], fonts: FONTS, font_stacks: Object.fromEntries(FONTS.map((n) => [n, stackOf(n)])), modes: MODES, font_files: FONT_FILES, features: [], looks: [], experimental: [] });

export function motionCatalogHandlers() {
  return {
    'GET /api/music-motion/catalog': () => [200, catalog()],
    // a piece is made in a look: the drawn videos answer for them, and there is no other kind to list
    'GET /api/music-motion/pieces': ({ page }) => page([]),
    'GET /api/assist/models': () => [200, MOCK_MODELS],
  };
}
