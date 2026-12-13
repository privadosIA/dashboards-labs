import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LanguageService } from '../../../../core/language';
import type { ChopPiece, PieceAudio } from '../../../../port/model';
import { PiecePlayer } from './piece-player';

const piece = (over: Partial<ChopPiece> = {}): ChopPiece => ({ n: 3, start: 6, end: 12, seconds: 6, frames: 150, outro: false, doubtful: false, lines: [], audio: '003.wav', ...over });
const sound: PieceAudio = { url: 'http://server/out/003.wav' };

describe('lab-piece-player', () => {
  let play: ReturnType<typeof vi.spyOn>;
  let pause: ReturnType<typeof vi.spyOn>;
  let load: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  function mount(audio: PieceAudio | null, p = piece()) {
    TestBed.configureTestingModule({ providers: [{ provide: LanguageService, useValue: { lang: 'en' } }] });
    const fixture = TestBed.createComponent(PiecePlayer);
    fixture.componentRef.setInput('piece', p);
    fixture.componentRef.setInput('audio', audio);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const audioEl = () => el.querySelector('audio') as HTMLAudioElement | null;
    const at = (seconds: number) => {
      Object.defineProperty(audioEl()!, 'currentTime', { configurable: true, writable: true, value: seconds });
    };
    const q = (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
    return { fixture, el, audioEl, at, q, player: fixture.componentInstance };
  }

  it('shows the native player on the sound of the piece, labelled, saying where in the song it starts, and plays nothing by itself', () => {
    const { audioEl, q } = mount(sound);
    expect(audioEl()?.getAttribute('src')).toBe('http://server/out/003.wav');
    expect(audioEl()?.getAttribute('aria-label')).toBe('Sound of piece 3');
    expect(audioEl()?.hasAttribute('controls')).toBe(true);
    expect(audioEl()?.getAttribute('preload')).toBe('none');
    expect(q('player-time')?.textContent).toContain('Starts at 6 s of the song.');
    expect(play).not.toHaveBeenCalled();
    expect(q('player-standin')).toBeNull();
    expect(q('player-failed')).toBeNull();
  });

  it('says there is no sound when the piece has none', () => {
    const { audioEl, q } = mount(null);
    expect(audioEl()).toBeNull();
    expect(q('player-none')?.textContent).toContain('no sound to play');
  });

  it('says a tone stands for the sound, and lets the tone through', () => {
    const { audioEl, q } = mount({ url: 'data:audio/wav;base64,UklGRg==', standIn: true });
    expect(q('player-standin')?.textContent).toContain('A tone stands for the sound');
    expect(audioEl()?.getAttribute('src')).toBe('data:audio/wav;base64,UklGRg==');
  });

  it('plays from the start of a line, counted from the start of the piece, and keeps the time of the song as the sound moves', () => {
    const { player, audioEl, at, q, fixture } = mount(sound);
    at(0);
    player.playFrom(9);
    expect(audioEl()!.currentTime).toBe(3);
    expect(play).toHaveBeenCalledTimes(1);
    expect(player.songTime()).toBe(9);
    at(4.2);
    audioEl()!.dispatchEvent(new Event('timeupdate'));
    fixture.detectChanges();
    expect(player.songTime()).toBeCloseTo(10.2, 5);
    expect(q('player-time')?.textContent).toContain('At 10.2 s of the song.');
    player.playFrom(2);
    expect(audioEl()!.currentTime).toBe(0);
  });

  it('says the sound cannot be played when the element fails', () => {
    const { audioEl, q, fixture } = mount(sound);
    audioEl()!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(q('player-failed')?.textContent).toContain('cannot be played');
  });

  it('stops and starts over when the piece, its limits or its address change', () => {
    const { fixture, player, audioEl, at, q } = mount(sound);
    at(2);
    audioEl()!.dispatchEvent(new Event('timeupdate'));
    audioEl()!.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(player.songTime()).toBe(8);
    pause.mockClear();
    load.mockClear();
    fixture.componentRef.setInput('piece', piece({ end: 9, seconds: 3 }));
    fixture.detectChanges();
    expect(pause).toHaveBeenCalled();
    expect(load).toHaveBeenCalled();
    expect(player.songTime()).toBeNull();
    expect(q('player-failed')).toBeNull();
    fixture.componentRef.setInput('audio', { url: 'http://server/out/004.wav' });
    fixture.detectChanges();
    expect(audioEl()?.getAttribute('src')).toBe('http://server/out/004.wav');
  });
});
