import { LANG_KEY, initialLang } from './language';

describe('the language the page starts in', () => {
  const setBrowser = (language: string, search = '') => {
    vi.stubGlobal('navigator', { language });
    vi.stubGlobal('location', { search });
  };
  afterEach(() => vi.unstubAllGlobals());

  it('is the one the user chose, whatever the browser says', () => {
    localStorage.setItem(LANG_KEY, 'en');
    setBrowser('es-ES');
    expect(initialLang()).toBe('en');
  });

  it('is the one the address asks for, and it is remembered', () => {
    setBrowser('en-US', '?lang=es');
    expect(initialLang()).toBe('es');
    expect(localStorage.getItem(LANG_KEY)).toBe('es');
  });

  it('follows the browser when nothing was chosen or asked, without remembering it', () => {
    setBrowser('es-MX');
    expect(initialLang()).toBe('es');
    expect(localStorage.getItem(LANG_KEY)).toBeNull();
    setBrowser('fr-FR');
    expect(initialLang()).toBe('en');
  });
});
