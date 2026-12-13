import { TestBed } from '@angular/core/testing';

import { DetectedLanguage } from './detected-language';
import { DetectedLanguageComponent } from './detected-language.component';

const clear = (level: DetectedLanguage['level']): DetectedLanguage => ({ language: 'es', name: 'Español', level, unclear: false, candidates: [] });
const mount = (detected: DetectedLanguage) => {
  const fixture = TestBed.createComponent(DetectedLanguageComponent);
  fixture.componentRef.setInput('detected', detected);
  const chosen = vi.fn();
  fixture.componentInstance.chosen.subscribe(chosen);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { el, chosen, q: (id: string) => el.querySelector(`[data-testid="${id}"]`) as HTMLElement | null };
};

describe('DetectedLanguageComponent', () => {
  it('says the language with its confidence in words and an icon, as a status', () => {
    const { q } = mount(clear('high'));
    expect(q('detected-sentence')?.textContent).toContain('Idioma detectado: Español (confianza alta)');
    expect(q('detected-sentence')?.getAttribute('role')).toBe('status');
    expect(q('detected-sentence')?.querySelector('mat-icon')).not.toBeNull();
    expect(q('detected-unclear')).toBeNull();
  });

  it('says medium, and says only the language when the server sent no confidence', () => {
    expect(mount(clear('medium')).q('detected-sentence')?.textContent).toContain('(confianza media)');
    const none = mount(clear('unknown')).q('detected-sentence')?.textContent ?? '';
    expect(none).toContain('Idioma detectado: Español');
    expect(none).not.toContain('(');
  });

  it('when it is not clear says so, offers each candidate with its share and says nothing is chosen for the person', () => {
    const { q, chosen } = mount({
      language: 'es', name: 'Español', level: 'medium', unclear: true,
      candidates: [{ language: 'es', name: 'Español', percent: 68 }, { language: 'en', name: 'English', percent: 32 }],
    });
    expect(q('detected-sentence')).toBeNull();
    expect(q('detected-unclear')?.textContent).toContain('No está claro');
    expect(q('detected-candidate-es')?.textContent).toContain('Español, 68 %');
    expect(q('detected-candidate-en')?.textContent).toContain('English, 32 %');
    q('detected-candidate-en')?.click();
    expect(chosen).toHaveBeenCalledExactlyOnceWith('en');
  });

  it('offers the single best guess, with no share, when the detection listed no candidates', () => {
    const { q } = mount({ language: 'es', name: 'Español', level: 'low', unclear: true, candidates: [{ language: 'es', name: 'Español' }] });
    expect(q('detected-candidate-es')?.textContent).toContain('Español');
    expect(q('detected-candidate-es')?.textContent).not.toContain('%');
  });
});
