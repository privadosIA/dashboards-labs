import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** What takes the place of a video or a picture that cannot be read: a text, never a black box. */
@Component({
  selector: 'lab-media-failed',
  templateUrl: './media-failed.html',
  styleUrl: './media-failed.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaFailed {
  readonly message = input.required<string>();
}
