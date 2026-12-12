import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { LanguageService } from '../../core/language';
import { VIDEO_STUDIO_OPTIONS } from '../../core/options';
import { textsFor } from '../../core/texts';

/** The way to the screen where a model is downloaded, when the dashboard that hosts the studio has one (`modelsLink`); nothing otherwise. */
@Component({
  selector: 'app-models-link',
  templateUrl: './models-link.html',
  styleUrl: './models-link.scss',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ModelsLink {
  protected readonly link = inject(VIDEO_STUDIO_OPTIONS, { optional: true })?.modelsLink;
  protected readonly t = textsFor(inject(LanguageService).lang);
}
