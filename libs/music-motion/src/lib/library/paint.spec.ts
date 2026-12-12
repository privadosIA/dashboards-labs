import { ACCENT, DARK, LIGHT, backdropOf, paint, withExpression } from './paint';
import { pictureOf } from './library-item';

/** The first lines of the program's robot, as the server gives them: it paints with the piece's colours and hides every expression but one. */
const BOT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"><style>.body{fill:var(--accent);stroke:var(--fg);stroke-width:5}.eye{fill:var(--bg)}.expr{display:none}.expr-happy{display:inline}</style><rect class="body"/><rect x="96" fill="var(--fg)"/><g class="expr expr-happy"/><g class="expr expr-sad"/></svg>';
const decode = (uri: string | null): string => decodeURIComponent((uri ?? '').replace(/^data:image\/svg\+xml;charset=utf-8,/, ''));

describe('paint', () => {
  it('puts the colours of a piece where the drawing asks for its variables, so it is not a silhouette', () => {
    const p = paint(BOT, 'dark');
    expect(p).not.toContain('var(--');
    expect(p).toContain(`fill:${ACCENT}`);
    expect(p).toContain(`stroke:${LIGHT}`);
    expect(p).toContain(`fill:${DARK}`);
    expect(p).toContain(`fill="${LIGHT}"`);
  });

  it('has the ink and the background the other way round in the light mode', () => {
    const p = paint(BOT, 'light');
    expect(p).toContain(`stroke:${DARK}`);
    expect(p).toContain(`.eye{fill:${LIGHT}}`);
    expect(backdropOf('dark')).toBe(DARK);
    expect(backdropOf('light')).toBe(LIGHT);
  });

  it('replaces a variable that has a simple fallback, and leaves one it does not know', () => {
    expect(paint('<svg fill="var(--fg, #fff)" stroke="var(--unknown)" color="var(--display, serif)"/>', 'dark')).toBe(`<svg fill="${LIGHT}" stroke="var(--unknown)" color="var(--display, serif)"/>`);
  });

  it('leaves a drawing that has no variables as it is', () => {
    const own = '<svg><circle fill="#123456"/></svg>';
    expect(paint(own)).toBe(own);
  });
});

describe('withExpression', () => {
  it('puts a rule that shows the expression asked for after the drawing\'s own, whatever its default was', () => {
    const shown = withExpression(BOT, 'sad');
    expect(shown.indexOf('.expr-sad{display:inline}')).toBeGreaterThan(shown.indexOf('.expr-happy{display:inline}'));
    expect(shown.endsWith('</svg>')).toBe(true);
    expect(shown).toContain('.expr{display:none}');
  });

  it('refuses a name that is not letters, digits, _ or -, and a text with no end, leaving them as they were', () => {
    expect(withExpression(BOT, 'x}</style><script>')).toBe(BOT);
    expect(withExpression(BOT, '')).toBe(BOT);
    expect(withExpression('<svg', 'sad')).toBe('<svg');
  });
});

describe('pictureOf painted', () => {
  it('is an image of a data address with the colours and the expression in it, and never markup', () => {
    const uri = pictureOf(BOT, { mode: 'dark', expression: 'surprised' });
    expect(uri).toMatch(/^data:image\/svg\+xml/);
    expect(uri).not.toContain('<');
    const text = decode(uri);
    expect(text).toContain(`fill:${ACCENT}`);
    expect(text).toContain('.expr-surprised{display:inline}');
    expect(pictureOf('hello')).toBeNull();
  });
});
