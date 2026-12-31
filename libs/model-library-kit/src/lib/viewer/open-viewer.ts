import { Injectable, inject } from '@angular/core';
import { LabWindowRef, LabWindowService } from '@lab/window-ui';

import { ModelViewerDialog, type ViewerData } from './model-viewer/model-viewer';

/** Opens the viewer on a model, in the shared window: it fills the screen on a phone and is large elsewhere. The focus goes back to where it was opened from when it closes. */
@Injectable({ providedIn: 'root' })
export class ModelViewer {
  private readonly windows = inject(LabWindowService);

  open(target: ViewerData): LabWindowRef {
    return this.windows.open(ModelViewerDialog, { data: target, size: 'large', testid: 'viewer' });
  }
}
