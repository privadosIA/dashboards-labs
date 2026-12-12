/** The two ways a piece is coloured by default: the dark one (light ink on a dark background) and the light one (the reverse). */
export type PreviewMode = 'dark' | 'light';

/** The colours of the default design of a piece (`dark`, `light` and `accent`), which the drawings of the library paint with. */
export const DARK = '#101018';
export const LIGHT = '#f4f1ea';
export const ACCENT = '#ff5a3c';

/** The colour of each variable a drawing may use, in a mode. */
const palette = (mode: PreviewMode): Readonly<Record<string, string>> => ({
  accent: ACCENT,
  fg: mode === 'dark' ? LIGHT : DARK,
  bg: mode === 'dark' ? DARK : LIGHT,
  dark: DARK,
  light: LIGHT,
});

/** The background a picture is shown on in a mode. */
export const backdropOf = (mode: PreviewMode): string => palette(mode)['bg'];

/**
 * The drawing with the variables of a piece's colours (`var(--accent)`, `--fg`, `--bg`, `--dark`, `--light`) replaced by the colours of the default design: an `<img>`
 * has no page to take them from, so without this a drawing that paints with them is a black silhouette. A variable with a simple fallback (`var(--fg, #fff)`) is replaced too;
 * one the palette does not know is left as it is.
 */
export function paint(svg: string, mode: PreviewMode = 'dark'): string {
  const colours = palette(mode);
  return svg.replace(/var\(\s*--([a-z-]+)\s*(?:,[^()]*)?\)/gi, (whole, name: string) => colours[name.toLowerCase()] ?? whole);
}

const EXPRESSION = /^[a-z0-9_-]+$/i;

/**
 * The drawing showing one expression: the drawings keep every expression in a group (`.expr-<name>`) and hide them all but the default, so a rule that shows the one asked for is put after
 * the drawing's own. A name that is not letters, digits, `_` or `-`, or a text with no closing `</svg>`, leaves the drawing as it was.
 */
export function withExpression(svg: string, name: string): string {
  const end = svg.lastIndexOf('</svg>');
  if (!EXPRESSION.test(name) || end < 0) return svg;
  return `${svg.slice(0, end)}<style>.expr{display:none}.expr-${name}{display:inline}</style>${svg.slice(end)}`;
}
