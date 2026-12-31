import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { LabWindowRef } from '@lab/window-ui';

import { AGE_MODEL_LINK, SERVER_CONNECTION_LANG } from '../provide-server-connection';
import type { ConnectionLang } from '../texts';
import { AgeRefusal } from './age-refusal';
import { ageRefusedBy, type AgeRefused } from './model';

function draw(refused: AgeRefused, { lang = 'en' as ConnectionLang, link = true, deleted = false, close = vi.fn(), windowed = false } = {}) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: SERVER_CONNECTION_LANG, useValue: lang },
      ...(link ? [{ provide: AGE_MODEL_LINK, useValue: { path: '/settings/assistant', fragment: 'age-model' } }] : []),
      ...(windowed ? [{ provide: LabWindowRef, useValue: { close } }] : []),
    ],
  });
  const fixture = TestBed.createComponent(AgeRefusal);
  fixture.componentRef.setInput('refused', refused);
  fixture.componentRef.setInput('deleted', deleted);
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, close };
}

describe('ageRefusedBy', () => {
  it('reads the codes of a job and of a description, with the file when the server names it', () => {
    expect(ageRefusedBy('age_unconfirmed', { file: 'ana.png' })).toEqual({ reason: 'unconfirmed', file: 'ana.png' });
    expect(ageRefusedBy('describe_minor')).toEqual({ reason: 'unconfirmed' });
    expect(ageRefusedBy('age_model')).toEqual({ reason: 'no-model' });
    expect(ageRefusedBy('age_model_unavailable')).toEqual({ reason: 'no-model' });
  });

  it('never shows the name the server keeps an upload under, and knows a video by it', () => {
    for (const file of ['referencia.jpg', 'inicio.png', 'final.webp', 'ref-imagen-2.jpg', 'picture.png']) expect(ageRefusedBy('age_unconfirmed', { file })).toEqual({ reason: 'unconfirmed' });
    for (const file of ['origen.mp4', 'ref-video-1.mov']) expect(ageRefusedBy('age_unconfirmed', { file })).toEqual({ reason: 'unconfirmed', kind: 'video' });
    expect(ageRefusedBy('age_unconfirmed', { file: 'baile.MP4' })).toEqual({ reason: 'unconfirmed', file: 'baile.MP4', kind: 'video' });
  });

  it('takes the name the screen has before the one of the server, even one the server also uses', () => {
    expect(ageRefusedBy('age_unconfirmed', { file: 'referencia.jpg' }, 'ana.png')).toEqual({ reason: 'unconfirmed', file: 'ana.png' });
    expect(ageRefusedBy('describe_minor', undefined, 'picture.png')).toEqual({ reason: 'unconfirmed', file: 'picture.png' });
  });

  it('notes that the people detector did not look, only where the model is missing', () => {
    expect(ageRefusedBy('age_model', { file: 'ana.png', detector: 'missing' })).toEqual({ reason: 'no-model', file: 'ana.png', detector: 'missing' });
    expect(ageRefusedBy('age_unconfirmed', { file: 'ana.png', detector: 'missing' })).toEqual({ reason: 'unconfirmed', file: 'ana.png' });
  });

  it('says to install the detector and the model, and nothing of a person nobody looked for', async () => {
    const fixture = TestBed.createComponent(AgeRefusal);
    fixture.componentRef.setInput('refused', { reason: 'no-model', file: 'playa.jpg', detector: 'missing' });
    fixture.componentRef.setInput('lang', 'es');
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('No se ha generado nada a partir de «playa.jpg»: ahora mismo no se puede comprobar si sale alguien.');
    expect(text).toContain('Comprobar la edad de lo que subes: detector de personas');
    expect(text).toContain('instala también el modelo de edad');
    expect(text).not.toContain('adulta');
  });

  it('is nothing for another code, or with none', () => {
    for (const code of ['memory', 'file_unreadable', 'toString', undefined]) expect(ageRefusedBy(code)).toBeNull();
  });
});

describe('AgeRefusal', () => {
  it('names the file, says it cannot be confirmed and asks for another', () => {
    const { el } = draw({ reason: 'unconfirmed', file: 'ana.png' });
    expect(el.textContent).toContain('Nothing was made from "ana.png": it cannot be confirmed that the person in it is an adult.');
    expect(el.textContent).toContain('Use another photo.');
    expect(el.querySelector('a')).toBeNull();
  });

  it('asks for another video when a video was refused, and for either when it cannot be told', async () => {
    const said = async (refused: AgeRefused) => {
      const fixture = TestBed.createComponent(AgeRefusal);
      fixture.componentRef.setInput('refused', refused);
      fixture.componentRef.setInput('lang', 'es');
      await fixture.whenStable();
      return (fixture.nativeElement as HTMLElement).textContent ?? '';
    };
    const video = await said({ reason: 'unconfirmed', kind: 'video' });
    expect(video).toContain('a partir del vídeo que mandaste');
    expect(video).toContain('Usa otro vídeo.');
    const either = await said({ reason: 'unconfirmed', kind: 'either' });
    expect(either).toContain('de la foto o del vídeo que mandaste');
    expect(either).toContain('Usa otra foto u otro vídeo.');
  });

  it('asks to install the model, with a link to its card', () => {
    const { el, close } = draw({ reason: 'no-model' }, { lang: 'es', windowed: true });
    expect(el.textContent).toContain('No se ha generado nada a partir de la foto que mandaste');
    expect(el.textContent).toContain('Falta el modelo que comprueba la edad');
    const link = el.querySelector('a')!;
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    expect(link.getAttribute('href')).toBe('/settings/assistant#age-model');
    link.click();
    expect(close).toHaveBeenCalled();
  });

  it('has no link where the dashboard has no card to go to', () => {
    expect(draw({ reason: 'no-model' }, { link: false }).el.querySelector('a')).toBeNull();
  });

  it('says when the file was taken away', () => {
    expect(draw({ reason: 'unconfirmed' }, { deleted: true }).el.textContent).toContain('The file has been deleted.');
  });
});
