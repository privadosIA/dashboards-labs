import type { ModelFit, ModelFitReason } from '../../core/api.models';
import { commercialWord, fitIcon, fitRank, fitWord, orderByFit, reasonText, setupLink, unacceptedLicenceId, worksHere } from './model-fit';

const reason = (code: string, over: Partial<ModelFitReason> = {}): ModelFitReason =>
  ({ code, severity: 'blocks', text: { es: `es ${code}`, en: `en ${code}` }, ...over }) as ModelFitReason;
const fit = (status: ModelFit['status'], ...reasons: ModelFitReason[]): ModelFit => ({ status, reasons });

describe('model fit', () => {
  it('says the state with an icon and a word, installed or not', () => {
    expect(fitIcon('ready')).toBe('check_circle');
    expect(fitIcon('unfit')).toBe('block');
    expect(fitWord('ready', true)).toBe('Instalado · listo');
    expect(fitWord('unfit', true)).toContain('Instalado');
    expect(fitWord('ready', false)).not.toContain('Instalado');
    expect(fitWord('unknown', false)).toContain('No sabemos');
  });

  it('names the reason in the label when it is the only one, with the licence apart', () => {
    expect(fitWord('unfit', true, [reason('no_ram')])).toBe('Instalado · le falta RAM');
    expect(fitWord('unfit', true, [reason('missing_program')])).toBe('Instalado · falta su programa');
    expect(fitWord('unfit', true, [reason('no_vram')])).toBe('Instalado · no cabe en la tarjeta');
    expect(fitWord('unfit', true, [reason('incomplete_files')])).toBe('Instalado · incompleto');
    expect(fitWord('tight', true, [reason('ram_advised', { severity: 'warn' })])).toBe('Instalado · puede que le falte RAM');
    expect(fitWord('unfit', true, [reason('no_ram'), reason('licence_unaccepted', { severity: 'warn' })])).toBe('Instalado · le falta RAM');
    expect(fitWord('unfit', false, [reason('no_ram')])).toBe('Le falta RAM en este equipo');
    // several reasons, or one without a word of its own: the state's word, and the reasons go below
    expect(fitWord('unfit', true, [reason('no_ram'), reason('no_vram')])).toBe('Instalado · no funcionará aquí');
    expect(fitWord('unfit', true, [reason('no_age_judge')])).toBe('Instalado · no funcionará aquí');
  });

  it('picks the text of the page language and falls back to the other one', () => {
    const r = reason('no_ram', { text: { es: 'Falta RAM: pide 24 GB, hay 20', en: 'Not enough RAM' } });
    expect(reasonText(r, 'es')).toBe('Falta RAM: pide 24 GB, hay 20');
    expect(reasonText(r, 'en')).toBe('Not enough RAM');
    expect(reasonText({ ...r, text: { es: '', en: 'only english' } }, 'es')).toBe('only english');
  });

  it('links a missing program to the function of the setup that installs it, behind the server address', () => {
    const r = reason('missing_program', { detail: { program: 'sd-ideogram', setup_feature: 'pictures.ideogram' } });
    expect(setupLink(r)).toBe('/setup/#feature=pictures.ideogram');
    expect(setupLink(r, 'http://nas:7777')).toBe('http://nas:7777/setup/#feature=pictures.ideogram');
    expect(setupLink(reason('no_ram'))).toBeNull();
    expect(setupLink(reason('missing_program'))).toBeNull();
  });

  it('finds the licence nobody accepted', () => {
    expect(unacceptedLicenceId(fit('ready', reason('licence_unaccepted', { severity: 'warn', detail: { licence_id: 'h3' } })))).toBe('h3');
    expect(unacceptedLicenceId(fit('ready'))).toBeNull();
    expect(unacceptedLicenceId(undefined)).toBeNull();
  });

  it('orders ready first, then tight, unknown and unfit, keeping the server order inside each', () => {
    const items = [
      { id: 'a', fit: fit('unfit') },
      { id: 'b', fit: fit('ready') },
      { id: 'c', fit: fit('tight') },
      { id: 'd', fit: fit('ready') },
      { id: 'e', fit: fit('unknown') },
      { id: 'f' },
    ];
    expect(orderByFit(items, (i) => i.fit).map((i) => i.id)).toEqual(['b', 'd', 'f', 'c', 'e', 'a']);
    expect(fitRank(undefined)).toBe(0);
  });

  it('keeps what works here (ready and tight, and what has no state), and leaves out the rest', () => {
    expect(worksHere(fit('ready'))).toBe(true);
    expect(worksHere(fit('tight'))).toBe(true);
    expect(worksHere(fit('unfit'))).toBe(false);
    expect(worksHere(fit('unknown'))).toBe(false);
    expect(worksHere(undefined)).toBe(true);
  });

  it('says commercial use with an icon and a word', () => {
    expect(commercialWord({ commercial: 'no' })).toEqual({ icon: 'block', text: 'Uso comercial: no' });
    expect(commercialWord({ commercial: 'conditions' })?.text).toContain('condiciones');
    expect(commercialWord({})).toBeNull();
  });
});
