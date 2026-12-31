import { linkify } from './linkify';

describe('linkify', () => {
  it('keeps a sentence without an address as one plain part', () => {
    expect(linkify('Ask MiniMax for a licence.')).toEqual([{ text: 'Ask MiniMax for a licence.' }]);
  });

  it('turns an address into a link and leaves the closing dot outside it', () => {
    expect(linkify('Ask for one at https://platform.minimax.io/h3-license.')).toEqual([
      { text: 'Ask for one at ' },
      { text: 'https://platform.minimax.io/h3-license', href: 'https://platform.minimax.io/h3-license' },
      { text: '.' },
    ]);
  });

  it('finds an address in the middle and several of them', () => {
    expect(linkify('See http://a.example/x, or https://b.example/y now')).toEqual([
      { text: 'See ' },
      { text: 'http://a.example/x', href: 'http://a.example/x' },
      { text: ', or ' },
      { text: 'https://b.example/y', href: 'https://b.example/y' },
      { text: ' now' },
    ]);
  });

  it('does not link another scheme', () => {
    expect(linkify('javascript:alert(1) and ftp://x.example')).toEqual([{ text: 'javascript:alert(1) and ftp://x.example' }]);
  });

  it('answers nothing for an empty sentence', () => {
    expect(linkify('')).toEqual([]);
  });
});
