import { TestBed } from '@angular/core/testing';

import { OpenFileButtonComponent } from './open-file-button.component';

describe('OpenFileButtonComponent', () => {
  it('accepts a PNG or an MP4 and says which file was chosen', () => {
    const fixture = TestBed.createComponent(OpenFileButtonComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector('input[type=file]') as HTMLInputElement;
    expect(input.accept).toContain('.png');
    expect(input.accept).toContain('.mp4');
    const chosen: File[] = [];
    fixture.componentInstance.chosen.subscribe((f) => chosen.push(f));
    const file = new File([new Uint8Array([1])], 'clip.mp4', { type: 'video/mp4' });
    Object.defineProperty(input, 'files', { value: [file] });
    input.dispatchEvent(new Event('change'));
    expect(chosen).toEqual([file]);
  });

  it('keeps its label for a screen reader when only the icon shows', () => {
    const fixture = TestBed.createComponent(OpenFileButtonComponent);
    fixture.componentRef.setInput('iconOnly', true);
    fixture.detectChanges();
    const label = (fixture.nativeElement as HTMLElement).querySelector('.open__label--hidden');
    expect(label?.textContent).toContain('Abrir un archivo');
  });
});
