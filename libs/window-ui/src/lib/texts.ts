export type WindowLang = 'es' | 'en';

/** Every standard word of the window, in each language. Add a key and TypeScript asks for both. */
export interface WindowTexts {
  maximize: string;
  restore: string;
  close: string;
  dragHint: string;
}

const es: WindowTexts = {
  maximize: 'Maximizar la ventana',
  restore: 'Devolver la ventana a su tamaño',
  close: 'Cerrar',
  dragHint: 'Arrastra la barra del título para mover la ventana y su esquina para cambiarle el tamaño; doble clic en la barra para maximizarla.',
};

const en: WindowTexts = {
  maximize: 'Maximize the window',
  restore: 'Restore the size of the window',
  close: 'Close',
  dragHint: 'Drag the title bar to move the window and its corner to resize it; double-click the bar to maximize it.',
};

export const windowTexts = (lang: WindowLang): WindowTexts => (lang === 'es' ? es : en);
