import { TestBed } from '@angular/core/testing';

import { Track } from '../../../core/api.models';
import { OwnTrackComponent } from './own-track.component';

function mount(track: Partial<Track>) {
  const fixture = TestBed.createComponent(OwnTrackComponent);
  fixture.componentRef.setInput('track', { id: 'mi-cancion', own_song: 'mi-cancion.mp3', rights_confirmed: true, ...track });
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('OwnTrackComponent', () => {
  it('names the file and says nothing is generated, with the lyrics a click away', () => {
    const el = mount({ lyrics: '[Verse]\nHola' });
    expect(el.querySelector('[data-testid="own-track-file"]')!.textContent).toContain('mi-cancion.mp3');
    expect(el.textContent).toContain('tal cual');
    expect(el.querySelector('[data-testid="own-track-lyrics"]')!.textContent).toContain('Hola');
  });

  it('says an instrumental has no lyrics and shows no box for them', () => {
    const el = mount({ instrumental: true, lyrics: 'ignored' });
    expect(el.textContent).toContain('Instrumental');
    expect(el.querySelector('[data-testid="own-track-lyrics"]')).toBeNull();
  });
});
