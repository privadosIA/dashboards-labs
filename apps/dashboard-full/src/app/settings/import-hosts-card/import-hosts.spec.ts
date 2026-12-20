import { FIXED_HOSTS, isHostName, normalizeHost, withHost, withoutHost } from './import-hosts';

describe('the hosts a file may download from', () => {
  it('always allows the three the server allows', () => {
    expect(FIXED_HOSTS).toEqual(['huggingface.co', 'hf.co', 'civitai.com', 'github.com']);
  });

  it('accepts a host name, in any case and with spaces around', () => {
    for (const ok of ['models.example.org', ' CDN.Example.NET ', 'localhost', 'a-b.example.com', '192.168.1.20']) expect(isHostName(ok)).toBe(true);
  });

  it('refuses what is not a host name', () => {
    for (const bad of ['', '   ', 'https://models.example.org', 'models.example.org/x', 'models.example.org:8080', 'a b', 'user@host.com', '-start.com', 'end-.com', 'a..b']) expect(isHostName(bad)).toBe(false);
  });

  it('adds a host in lowercase once, and removes it', () => {
    expect(normalizeHost(' Models.Example.ORG ')).toBe('models.example.org');
    expect(withHost(['a.com'], 'B.com')).toEqual(['a.com', 'b.com']);
    expect(withHost(['a.com'], 'A.com')).toEqual(['a.com']);
    expect(withoutHost(['a.com', 'b.com'], 'a.com')).toEqual(['b.com']);
  });
});
